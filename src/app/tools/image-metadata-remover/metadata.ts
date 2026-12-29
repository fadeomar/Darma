// Metadata readers and container transforms adapted from Delphi Tools (0BSD).

export type ImageContainer = 'jpeg' | 'png' | 'webp' | 'gif';

export interface MetadataEntry {
	label: string;
	detail: string;
}

export interface GpsFix {
	lat: number;
	lon: number;
	alt?: number;
}

export interface MetadataReport {
	format: ImageContainer | null;
	orientation?: number;
	entries: MetadataEntry[];
	gps: GpsFix | null;
	// c2pa manifest found
	c2pa: boolean;
}

export interface StripResult {
	format: ImageContainer;
	data: Uint8Array<ArrayBuffer>;
	removed: string[];
}

export interface StripOptions {
	// defaults to true
	keepColourProfile?: boolean;
}

const XMP_HEADER = 'http://ns.adobe.com/xap/1.0/';

function concat(parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
	const total = parts.reduce((sum, p) => sum + p.length, 0);
	const out = new Uint8Array(total);
	let offset = 0;
	for (const part of parts) {
		out.set(part, offset);
		offset += part.length;
	}
	return out;
}

function ascii(bytes: Uint8Array): string {
	return String.fromCharCode(...bytes);
}

function bytesIndexOf(data: Uint8Array, needle: string): number {
	const last = data.length - needle.length;
	const first = needle.charCodeAt(0);
	// native indexOf skips ahead
	outer: for (
		let i = data.indexOf(first);
		i !== -1 && i <= last;
		i = data.indexOf(first, i + 1)
	) {
		for (let j = 1; j < needle.length; j++)
			if (data[i + j] !== needle.charCodeAt(j))
				continue outer;
		return i;
	}
	return -1;
}

function latin1(view: DataView, start: number, length: number): string {
	let out = '';
	for (let i = 0; i < length; i++)
		out += String.fromCharCode(view.getUint8(start + i));
	return out;
}

function detectFormat(data: Uint8Array): ImageContainer | null {
	if (data.length < 12) return null;
	if (data[0] === 0xff && data[1] === 0xd8) return 'jpeg';
	if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => data[index] === byte))
		return 'png';
	if (
		ascii(data.subarray(0, 4)) === 'RIFF' &&
		ascii(data.subarray(8, 12)) === 'WEBP'
	)
		return 'webp';
	if (/^GIF8[79]a$/.test(ascii(data.subarray(0, 6)))) return 'gif';
	return null;
}

export const TIFF_TYPE_SIZE: Record<number, number> = {
	1: 1,
	2: 1,
	3: 2,
	4: 4,
	5: 8,
	7: 1,
	9: 4,
	10: 8,
};

interface TiffFields {
	values: Map<number, string | number | number[]>;
	exifOffset?: number;
	gpsOffset?: number;
	nextIfdOffset?: number;
}

function readTiffValue(
	view: DataView,
	base: number,
	little: boolean,
	type: number,
	count: number,
	entryValueOffset: number,
): string | number | number[] | undefined {
	const unit = TIFF_TYPE_SIZE[type];
	if (!unit || count > 1024) return undefined;
	const byteLength = unit * count;
	// values <=4 bytes inline
	const at =
		byteLength <= 4
			? entryValueOffset
			: base + view.getUint32(entryValueOffset, little);
	if (at + byteLength > view.byteLength) return undefined;

	if (type === 2) {
		let end = at;
		while (end < at + Math.min(byteLength, 512) && view.getUint8(end) !== 0) end++;
		return latin1(view, at, end - at);
	}
	if (type === 1 || type === 3 || type === 4 || type === 9) {
		const values: number[] = [];
		for (let i = 0; i < count; i++) {
			const o = at + i * unit;
			values.push(
				type === 1
					? view.getUint8(o)
					: type === 3
						? view.getUint16(o, little)
						: type === 4
							? view.getUint32(
									o,
									little,
								)
							: view.getInt32(
									o,
									little,
								),
			);
		}
		return count === 1 ? values[0]! : values;
	}
	if (type === 5 || type === 10) {
		const values: number[] = [];
		for (let i = 0; i < count; i++) {
			const o = at + i * 8;
			const num =
				type === 5
					? view.getUint32(o, little)
					: view.getInt32(o, little);
			const den =
				type === 5
					? view.getUint32(o + 4, little)
					: view.getInt32(o + 4, little);
			values.push(den === 0 ? 0 : num / den);
		}
		return count === 1 ? values[0]! : values;
	}
	if (type === 7 && count <= 64) {
		return latin1(view, at, count);
	}
	return undefined;
}

function readIfd(
	view: DataView,
	base: number,
	offset: number,
	little: boolean,
): TiffFields | null {
	if (offset <= 0 || base + offset + 2 > view.byteLength) return null;
	const fields: TiffFields = { values: new Map() };
	const count = view.getUint16(base + offset, little);
	if (count > 512) return null;
	for (let i = 0; i < count; i++) {
		const entry = base + offset + 2 + i * 12;
		if (entry + 12 > view.byteLength) break;
		const tag = view.getUint16(entry, little);
		const type = view.getUint16(entry + 2, little);
		const num = view.getUint32(entry + 4, little);
		const value = readTiffValue(
			view,
			base,
			little,
			type,
			num,
			entry + 8,
		);
		if (value !== undefined) fields.values.set(tag, value);
		if (tag === 0x8769 && typeof value === 'number')
			fields.exifOffset = value;
		if (tag === 0x8825 && typeof value === 'number')
			fields.gpsOffset = value;
	}
	const nextAt = base + offset + 2 + count * 12;
	if (nextAt + 4 <= view.byteLength) {
		fields.nextIfdOffset = view.getUint32(nextAt, little);
	}
	return fields;
}

interface ParsedExif {
	fields: Partial<Record<string, string>>;
	gps: GpsFix | null;
	gpsTimestamp?: string;
	hasMakerNote: boolean;
	hasThumbnail: boolean;
}

function orientationOf(data: Uint8Array, start: number, end: number): number | undefined {
  if (end - start < 14) return undefined;
  const view = new DataView(data.buffer, data.byteOffset + start, end - start);
  const order = view.getUint16(0);
  const little = order === 0x4949;
  if (!little && order !== 0x4d4d || view.getUint16(2, little) !== 42) return undefined;
  const directory = view.getUint32(4, little);
  if (directory + 2 > view.byteLength) return undefined;
  const count = view.getUint16(directory, little);
  if (directory + 2 + 12 * count > view.byteLength) return undefined;
  for (let i = 0; i < count; i++) {
    const at = directory + 2 + 12 * i;
    if (view.getUint16(at, little) !== 0x0112 || view.getUint16(at + 2, little) !== 3 || view.getUint32(at + 4, little) !== 1) continue;
    const orientation = view.getUint16(at + 8, little);
    if (orientation >= 1 && orientation <= 8) return orientation;
  }
  return undefined;
}

function orientationTiff(orientation: number) {
  return Uint8Array.of(73, 73, 42, 0, 8, 0, 0, 0, 1, 0, 18, 1, 3, 0, 1, 0, 0, 0, orientation, 0, 0, 0, 0, 0, 0, 0);
}

function pngOrientation(orientation: number) {
  const tiff = orientationTiff(orientation);
  const chunk = new Uint8Array(tiff.length + 12);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, tiff.length);
  chunk.set([101, 88, 73, 102], 4);
  chunk.set(tiff, 8);
  let crc = 0xffffffff;
  for (const byte of chunk.subarray(4, -4)) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  view.setUint32(chunk.length - 4, (crc ^ 0xffffffff) >>> 0);
  return chunk;
}

function exifStart(data: Uint8Array, start: number, end: number) {
  return end - start >= 6 && ascii(data.subarray(start, start + 6)) === "Exif\0\0" ? start + 6 : start;
}

function tiffIn(data: Uint8Array, start: number, end: number) {
  return parseTiff(new DataView(data.buffer, data.byteOffset + start, end - start), 0);
}

function parseTiff(view: DataView, base: number): ParsedExif | null {
	if (base + 8 > view.byteLength) return null;
	const order = latin1(view, base, 2);
	const little = order === 'II';
	if (!little && order !== 'MM') return null;
	if (view.getUint16(base + 2, little) !== 42) return null;

	const out: ParsedExif = {
		fields: {},
		gps: null,
		hasMakerNote: false,
		hasThumbnail: false,
	};

	const str = (
		v: string | number | number[] | undefined,
	): string | undefined => (typeof v === 'string' ? v : undefined);

	const ifd0 = readIfd(
		view,
		base,
		view.getUint32(base + 4, little),
		little,
	);
	if (!ifd0) return null;
	out.fields.make = str(ifd0.values.get(0x010f));
	out.fields.model = str(ifd0.values.get(0x0110));
	out.fields.software = str(ifd0.values.get(0x0131));
	out.fields.modified = str(ifd0.values.get(0x0132));
	out.fields.artist = str(ifd0.values.get(0x013b));
	out.fields.description = str(ifd0.values.get(0x010e));
	out.fields.copyright = str(ifd0.values.get(0x8298));
	out.hasThumbnail = (ifd0.nextIfdOffset ?? 0) > 0;

	if (ifd0.exifOffset) {
		const exif = readIfd(view, base, ifd0.exifOffset, little);
		if (exif) {
			out.fields.taken = str(exif.values.get(0x9003));
			out.fields.digitised = str(exif.values.get(0x9004));
			out.fields.lens = str(exif.values.get(0xa434));
			out.fields.bodySerial = str(exif.values.get(0xa431));
			out.fields.lensSerial = str(exif.values.get(0xa435));
			out.fields.owner = str(exif.values.get(0xa430));
			out.hasMakerNote = exif.values.has(0x927c);
			const comment = exif.values.get(0x9286);
			if (typeof comment === 'string') {
				// usercomment has charset prefix
				const trimmed = comment
					.replace(/^ASCII\0{3}/, '')
					.replace(/\0+$/, '');
				if (trimmed) out.fields.userComment = trimmed;
			}
		}
	}

	if (ifd0.gpsOffset) {
		const gps = readIfd(view, base, ifd0.gpsOffset, little);
		if (gps) {
			const ref = (tag: number) =>
				str(gps.values.get(tag)) ?? '';
			const dms = (tag: number): number[] | undefined => {
				const v = gps.values.get(tag);
				return Array.isArray(v) ? v : undefined;
			};
			const toDecimal = (
				parts: number[] | undefined,
				sign: string,
			) => {
				if (!parts || parts.length < 3) return null;
				const dec =
					parts[0]! +
					parts[1]! / 60 +
					parts[2]! / 3600;
				return sign === 'S' || sign === 'W'
					? -dec
					: dec;
			};
			const latRef = ref(1);
      const lonRef = ref(3);
      const lat = /^[NS]$/.test(latRef) ? toDecimal(dms(2), latRef) : null;
      const lon = /^[EW]$/.test(lonRef) ? toDecimal(dms(4), lonRef) : null;
			if (lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
				out.gps = { lat, lon };
				const alt = gps.values.get(6);
				if (typeof alt === 'number') {
					const belowSea =
						gps.values.get(5) === 1;
					out.gps.alt = belowSea ? -alt : alt;
				}
			}
			const date = str(gps.values.get(29));
			const time = gps.values.get(7);
			if (date) {
				const hms = Array.isArray(time)
					? ` ${String(time[0]).padStart(2, '0')}:${String(time[1]).padStart(2, '0')}:${String(Math.floor(time[2] ?? 0)).padStart(2, '0')} UTC`
					: '';
				out.gpsTimestamp = date + hms;
			}
		}
	}

	return out;
}

function formatCoord(decimal: number, pos: string, neg: string): string {
	const hemi = decimal < 0 ? neg : pos;
	return `${Math.abs(decimal).toFixed(6)}° ${hemi}`;
}

function gpsDetail(gps: GpsFix): string {
	let out = `${formatCoord(gps.lat, 'N', 'S')}, ${formatCoord(gps.lon, 'E', 'W')}`;
	if (gps.alt !== undefined) out += ` · alt ${Math.round(gps.alt)} m`;
	return out;
}

function exifEntries(exif: ParsedExif, gps: GpsFix | null): MetadataEntry[] {
	const entries: MetadataEntry[] = [];
	const f = exif.fields;
	if (gps)
		entries.push({
			label: 'GPS coordinates',
			detail: gpsDetail(gps),
		});
	if (exif.gpsTimestamp)
		entries.push({
			label: 'GPS timestamp',
			detail: exif.gpsTimestamp,
		});
	const camera = [f.make, f.model].filter(Boolean).join(' ');
	if (camera) entries.push({ label: 'Camera', detail: camera });
	if (f.lens) entries.push({ label: 'Lens', detail: f.lens });
	if (f.bodySerial)
		entries.push({ label: 'Camera serial', detail: f.bodySerial });
	if (f.lensSerial)
		entries.push({ label: 'Lens serial', detail: f.lensSerial });
	if (f.owner) entries.push({ label: 'Owner name', detail: f.owner });
	if (f.taken) entries.push({ label: 'Taken', detail: f.taken });
	if (f.digitised)
		entries.push({ label: 'Digitised', detail: f.digitised });
	if (f.modified) entries.push({ label: 'Modified', detail: f.modified });
	if (f.software) entries.push({ label: 'Software', detail: f.software });
	if (f.artist) entries.push({ label: 'Artist', detail: f.artist });
	if (f.copyright)
		entries.push({ label: 'Copyright', detail: f.copyright });
	if (f.description)
		entries.push({ label: 'Description', detail: f.description });
	if (f.userComment)
		entries.push({ label: 'Comment', detail: f.userComment });
	if (exif.hasMakerNote)
		entries.push({
			label: 'MakerNote',
			detail: 'vendor data present',
		});
	if (exif.hasThumbnail)
		entries.push({
			label: 'Thumbnail',
			detail: 'embedded preview',
		});
	return entries;
}

interface JpegSegment {
	marker: number;
	start: number;
	end: number;
	payloadStart: number;
}

export function jpegSegments(data: Uint8Array): JpegSegment[] {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const segments: JpegSegment[] = [];
  let cursor = 2;
  let inScan = false;
  let scanned = false;
  while (cursor + 1 < data.length) {
    const start = inScan ? data.indexOf(0xff, cursor) : cursor;
    if (start < 0 || data[start] !== 0xff) break;
    cursor = start + 1;
    while (data[cursor] === 0xff) cursor++;
    const marker = data[cursor++];
    if (inScan && (marker === 0 || marker >= 0xd0 && marker <= 0xd7)) continue;
    if (marker === 0xd9 && scanned) {
      segments.push({ marker, start, end: cursor, payloadStart: -1 });
      return segments;
    }
    if (marker === 1) {
      segments.push({ marker, start, end: cursor, payloadStart: -1 });
      continue;
    }
    inScan = false;
    if (marker < 0xc0 || marker === 0xd8 || marker === 0xd9 || cursor + 2 > data.length) break;
    const length = view.getUint16(cursor);
    const end = cursor + length;
    if (length < 2 || end > data.length) break;
    segments.push({ marker, start, end, payloadStart: cursor + 2 });
    cursor = end;
    if (marker === 0xda) inScan = scanned = true;
    if (segments.length > 16_000) throw new Error("This JPEG has too many segments.");
  }
  throw new Error("The JPEG is incomplete or malformed.");
}

function isXmpSegment(data: Uint8Array, seg: JpegSegment): boolean {
	if (seg.payloadStart < 0) return false;
	const head = ascii(
		data.subarray(
			seg.payloadStart,
			seg.payloadStart + XMP_HEADER.length,
		),
	);
	return head === XMP_HEADER;
}

function isExifSegment(data: Uint8Array, seg: JpegSegment): boolean {
	return (
		seg.payloadStart >= 0 &&
		ascii(data.subarray(seg.payloadStart, seg.payloadStart + 6)) ===
			'Exif\0\0'
	);
}

function parseJpeg(data: Uint8Array, report: MetadataReport): void {
	let icc = false;
	for (const seg of jpegSegments(data)) {
		const app =
			seg.marker >= 0xe0 && seg.marker <= 0xef
				? seg.marker - 0xe0
				: -1;
		if (app === 1 && isExifSegment(data, seg)) {
      const start = seg.payloadStart + 6;
      report.orientation ??= orientationOf(data, start, seg.end);
      const exif = tiffIn(data, start, seg.end);
      report.entries.push({ label: "EXIF", detail: "present" });
			if (exif) {
				report.entries.push(
					...exifEntries(exif, exif.gps),
				);
				if (exif.gps) report.gps = exif.gps;
			}
		} else if (app === 1 && isXmpSegment(data, seg)) {
			report.entries.push({
				label: 'XMP packet',
				detail: `${seg.end - seg.payloadStart} bytes`,
			});
		} else if (app === 13) {
			report.entries.push({
				label: 'IPTC',
				detail: 'Photoshop resource block',
			});
		} else if (app === 2 && ascii(data.subarray(seg.payloadStart, Math.min(seg.end, seg.payloadStart + 12))) === "ICC_PROFILE\0") {
      icc = true;
		} else if (seg.marker === 0xfe && seg.payloadStart >= 0) {
			const view = new DataView(
				data.buffer,
				data.byteOffset,
				data.byteLength,
			);
			const text = latin1(
				view,
				seg.payloadStart,
				seg.end - seg.payloadStart,
			);
			report.entries.push({
				label: 'Comment',
				detail: text || 'present',
			});
		}
	}
	if (icc)
		report.entries.push({
			label: 'Colour profile',
			detail: 'ICC profile present',
		});
}

function stripJpeg(data: Uint8Array, keepColour: boolean): StripResult {
  const parts: Uint8Array[] = [data.subarray(0, 2)];
  const removed = new Set<string>();
  let copiedThrough = 2;
  let keptOrientation = false;
  for (const seg of jpegSegments(data)) {
    if (seg.start > copiedThrough) parts.push(data.subarray(copiedThrough, seg.start));
    const app = seg.marker >= 0xe0 && seg.marker <= 0xef ? seg.marker - 0xe0 : -1;
    const header = seg.payloadStart >= 0 ? ascii(data.subarray(seg.payloadStart, Math.min(seg.end, seg.payloadStart + 12))) : "";
    if (app === 2 && header.startsWith("MPF\0")) throw new Error("This JPEG holds more than one picture, which is common in phone portrait and HDR photos. Multi-picture files are not supported yet, so nothing was removed.");
    let drop: string | null = null;
    if (app === 1) {
      drop = isXmpSegment(data, seg) ? "XMP (APP1)" : "EXIF (APP1)";
      if (!keptOrientation && isExifSegment(data, seg)) {
        const orientation = orientationOf(data, seg.payloadStart + 6, seg.end);
        if (orientation) keptOrientation = true;
        if (orientation && orientation !== 1) {
          const tiff = orientationTiff(orientation);
          parts.push(Uint8Array.of(255, 225, 0, 8 + tiff.length, 69, 120, 105, 102, 0, 0), tiff);
        }
      }
    } else if (app === 2 && header !== "ICC_PROFILE\0") drop = "Application data (APP2)";
    else if (app === 2 && !keepColour) drop = "ICC profile (APP2)";
    else if (app === 13) drop = "IPTC (APP13)";
    else if (seg.marker === 0xfe) drop = "Comment (COM)";
    else if (app >= 3 && app !== 14) drop = `Application data (APP${app})`;
    if (drop) removed.add(drop);
    else parts.push(data.subarray(seg.start, seg.end));
    copiedThrough = seg.end;
  }
  if (copiedThrough < data.length) removed.add("Trailing bytes");
  return { format: "jpeg", data: concat(parts), removed: [...removed] };
}

const PNG_METADATA_CHUNKS: Record<string, string> = {
	tEXt: 'Text (tEXt)',
	zTXt: 'Compressed text (zTXt)',
	iTXt: 'International text (iTXt)',
	eXIf: 'EXIF (eXIf)',
	tIME: 'Timestamp (tIME)',
	caBX: 'Content Credentials (C2PA)',
};

interface PngChunk {
	type: string;
	start: number;
	end: number;
	dataStart: number;
	dataLength: number;
}

export function pngChunks(data: Uint8Array): PngChunk[] {
	const view = new DataView(
		data.buffer,
		data.byteOffset,
		data.byteLength,
	);
	const chunks: PngChunk[] = [];
	let i = 8;
	while (i + 12 <= data.length) {
		const length = view.getUint32(i);
		const type = latin1(view, i + 4, 4);
		const end = i + 12 + length;
		if (end > data.length) break;
		chunks.push({
			type,
			start: i,
			end,
			dataStart: i + 8,
			dataLength: length,
		});
		i = end;
		if (chunks.length > 16_000) throw new Error("This PNG has too many chunks.");
    if (type === 'IEND' && length === 0 && chunks[0]?.type === "IHDR" && chunks[0].dataLength === 13 && chunks.some((chunk) => chunk.type === "IDAT")) return chunks;
  }
  throw new Error("The PNG is incomplete or malformed.");
}

function parsePng(data: Uint8Array, report: MetadataReport): void {
	const view = new DataView(
		data.buffer,
		data.byteOffset,
		data.byteLength,
	);
	let icc = false;
	for (const chunk of pngChunks(data)) {
		if (chunk.type === 'eXIf') {
			const end = chunk.dataStart + chunk.dataLength;
      report.orientation ??= orientationOf(data, chunk.dataStart, end);
      const exif = tiffIn(data, chunk.dataStart, end);
      report.entries.push({ label: "EXIF", detail: "present" });
			if (exif) {
				report.entries.push(
					...exifEntries(exif, exif.gps),
				);
				if (exif.gps) report.gps = exif.gps;
			}
		} else if (chunk.type === 'tEXt') {
			const raw = latin1(
				view,
				chunk.dataStart,
				Math.min(chunk.dataLength, 1024),
			);
			const nul = raw.indexOf('\0');
			const keyword = nul < 0 ? raw : raw.slice(0, nul);
			const text = nul < 0 ? '' : raw.slice(nul + 1);
			report.entries.push({
				label: keyword ? `Text: ${keyword}` : 'Text',
				detail: text || 'present',
			});
		} else if (chunk.type === 'zTXt' || chunk.type === 'iTXt') {
			const raw = latin1(
				view,
				chunk.dataStart,
				Math.min(chunk.dataLength, 80),
			);
			const keyword = raw.split('\0')[0];
			report.entries.push({
				label: keyword ? `Text: ${keyword}` : 'Text',
				detail: 'compressed',
			});
		} else if (chunk.type === 'tIME') {
			report.entries.push({
				label: 'Modification time',
				detail: 'present',
			});
		} else if (chunk.type === 'iCCP') {
			icc = true;
		}
	}
	if (icc)
		report.entries.push({
			label: 'Colour profile',
			detail: 'ICC profile present',
		});
}

function stripPng(data: Uint8Array, keepColour: boolean): StripResult {
  const parts: Uint8Array[] = [data.subarray(0, 8)];
  const removed = new Set<string>();
  const chunks = pngChunks(data);
  let keptOrientation = false;
  for (const chunk of chunks) {
    const drop = chunk.type === "iCCP" && !keepColour ? "Colour profile (iCCP)" : PNG_METADATA_CHUNKS[chunk.type];
    if (drop) {
      removed.add(drop);
      if (chunk.type === "eXIf" && !keptOrientation) {
        const orientation = orientationOf(data, chunk.dataStart, chunk.dataStart + chunk.dataLength);
        if (orientation) keptOrientation = true;
        if (orientation && orientation !== 1) parts.push(pngOrientation(orientation));
      }
    } else parts.push(data.subarray(chunk.start, chunk.end));
  }
  if (chunks.at(-1)!.end < data.length) removed.add("Trailing bytes");
  return { format: "png", data: concat(parts), removed: [...removed] };
}

interface RiffChunk {
	fourcc: string;
	start: number;
	// riff chunks include padding
	end: number;
	dataStart: number;
	dataLength: number;
}

export function riffChunks(data: Uint8Array): RiffChunk[] {
	const view = new DataView(
		data.buffer,
		data.byteOffset,
		data.byteLength,
	);
	const limit = view.getUint32(4, true) + 8;
  if (limit < 20 || limit > data.length) throw new Error("The WebP container length is invalid.");
  const chunks: RiffChunk[] = [];
	let i = 12;
	while (i + 8 <= limit) {
		const fourcc = latin1(view, i, 4);
		const length = view.getUint32(i + 4, true);
		const end = i + 8 + length + (length % 2);
		if (end > limit) throw new Error("The WebP chunk length is invalid.");
		chunks.push({
			fourcc,
			start: i,
			end,
			dataStart: i + 8,
			dataLength: length,
		});
		i = end;
    if (chunks.length > 16_000) throw new Error("This WebP has too many chunks.");
	}
  if (i !== limit || !chunks.some((chunk) => ["VP8 ", "VP8L", "ANMF"].includes(chunk.fourcc))) {
    throw new Error("The WebP is incomplete or malformed.");
  }
  return chunks;
}

function parseWebp(data: Uint8Array, report: MetadataReport): void {
  let icc = false;
  for (const chunk of riffChunks(data)) {
    if (chunk.fourcc === "EXIF") {
      const end = chunk.dataStart + chunk.dataLength;
      const start = exifStart(data, chunk.dataStart, end);
      report.orientation ??= orientationOf(data, start, end);
      const exif = tiffIn(data, start, end);
      report.entries.push({ label: "EXIF", detail: "present" });
			if (exif) {
				report.entries.push(
					...exifEntries(exif, exif.gps),
				);
				if (exif.gps) report.gps = exif.gps;
			}
		} else if (chunk.fourcc === 'XMP ') {
			report.entries.push({
				label: 'XMP packet',
				detail: `${chunk.dataLength} bytes`,
			});
		} else if (chunk.fourcc === 'ICCP') {
			icc = true;
		}
	}
	if (icc)
		report.entries.push({
			label: 'Colour profile',
			detail: 'ICC profile present',
		});
}

function stripWebp(data: Uint8Array, keepColour: boolean): StripResult {
  const parts: Uint8Array[] = [];
  const removed = new Set<string>();
  const chunks = riffChunks(data);
  const featured = chunks.find((chunk) => chunk.fourcc === "VP8X");
  if (featured && featured.dataLength !== 10) throw new Error("The extended WebP header is malformed.");
  let orientationChunk: Uint8Array | undefined;
  for (const chunk of chunks.filter((entry) => entry.fourcc === "EXIF")) {
    const end = chunk.dataStart + chunk.dataLength;
    const start = exifStart(data, chunk.dataStart, end);
    const orientation = orientationOf(data, start, end);
    if (!orientation) continue;
    if (orientation !== 1) {
      if (!featured) throw new Error("Cannot preserve this WebP orientation without its extended header.");
      const tiff = orientationTiff(orientation);
      const prefix = data.subarray(chunk.dataStart, start);
      const size = prefix.length + tiff.length;
      const header = Uint8Array.of(69, 88, 73, 70, 0, 0, 0, 0);
      new DataView(header.buffer).setUint32(4, size, true);
      orientationChunk = concat([header, prefix, tiff]);
    }
    break;
  }
  for (const chunk of chunks) {
    if (chunk.fourcc === "EXIF") removed.add("EXIF");
    else if (chunk.fourcc === "XMP ") removed.add("XMP");
    else if (chunk.fourcc === "C2PA") removed.add("Content Credentials (C2PA)");
    else if (chunk.fourcc === "ICCP" && !keepColour) removed.add("Colour profile (ICCP)");
    else if (chunk.fourcc === "VP8X") {
      const fixed = Uint8Array.from(data.subarray(chunk.start, chunk.end));
      fixed[8] &= ~0x04; // XMP
      if (orientationChunk) fixed[8] |= 0x08;
      else fixed[8] &= ~0x08;
      if (!keepColour) fixed[8] &= ~0x20;
      parts.push(fixed);
    } else parts.push(data.subarray(chunk.start, chunk.end));
  }
  if (orientationChunk) parts.push(orientationChunk);
  if (chunks.at(-1)!.end < data.length) removed.add("Trailing bytes");
  const header = Uint8Array.from(data.subarray(0, 12));
  new DataView(header.buffer).setUint32(4, parts.reduce((length, part) => length + part.length, 4), true);
  return { format: "webp", data: concat([header, ...parts]), removed: [...removed] };
}

// gif length-prefixed blocks
function subBlocksEnd(data: Uint8Array, at: number): number {
	let i = at;
	while (i < data.length) {
		const size = data[i]!;
    i += 1 + size;
    if (size === 0) return i;
  }
  throw new Error("The GIF contains an incomplete data block.");
}

function parseGif(data: Uint8Array, report: MetadataReport): void {
	forGifBlocks(data, (kind, start, end) => {
		if (kind === 'comment') {
			// skip block size bytes
			let text = '';
			let j = start;
			while (j < end && text.length < 1024) {
				const size = data[j]!;
				if (size === 0) break;
				for (let k = 0; k < size; k++)
					text += String.fromCharCode(
						data[j + 1 + k]!,
					);
				j += 1 + size;
			}
			report.entries.push({
				label: 'Comment',
				detail: text.trim() || 'present',
			});
		} else if (kind === 'xmp') {
			report.entries.push({
				label: 'XMP packet',
				detail: 'present',
			});
		}
	});
}

function forGifBlocks(
	data: Uint8Array,
	visit: (kind: 'comment' | 'xmp', start: number, end: number) => void,
): void {
	if (data.length < 13) return;
	const view = new DataView(
		data.buffer,
		data.byteOffset,
		data.byteLength,
	);
	const gctFlag = data[10]! & 0x80;
	const gctSize = gctFlag ? 3 * 2 ** ((data[10]! & 0x07) + 1) : 0;
	let i = 13 + gctSize;
  let blockCount = 0;
	while (i < data.length) {
    if (++blockCount > 16_000) throw new Error("This GIF has too many blocks.");
		const introducer = data[i]!;
		if (introducer === 0x3b) break;
		if (introducer === 0x21) {
			const label = data[i + 1]!;
			if (label === 0xfe) {
				const end = subBlocksEnd(data, i + 2);
				visit('comment', i + 2, end);
				i = end;
			} else if (label === 0xff) {
				const blockSize = data[i + 2]!;
				const id =
					blockSize === 11
						? latin1(view, i + 3, 8)
						: '';
				const end = subBlocksEnd(
					data,
					i + 3 + blockSize,
				);
				if (id === 'XMP Data') visit('xmp', i, end);
				i = end;
			} else {
				i = subBlocksEnd(data, i + 2);
			}
		} else if (introducer === 0x2c) {
			// skip image data blocks
			const lctFlag = data[i + 9]! & 0x80;
			const lctSize = lctFlag
				? 3 * 2 ** ((data[i + 9]! & 0x07) + 1)
				: 0;
			i = subBlocksEnd(data, i + 10 + lctSize + 1);
		} else {
			break;
		}
	}
}

function stripGif(data: Uint8Array): StripResult {
	if (data.length < 14) throw new Error("The GIF is incomplete.");
	const view = new DataView(
		data.buffer,
		data.byteOffset,
		data.byteLength,
	);
	const gctFlag = data[10]! & 0x80;
	const gctSize = gctFlag ? 3 * 2 ** ((data[10]! & 0x07) + 1) : 0;
	const parts: Uint8Array[] = [data.slice(0, 13 + gctSize)];
	const removed = new Set<string>();
	let i = 13 + gctSize;
  let frameCount = 0;
  let blockCount = 0;
	while (i < data.length) {
    if (++blockCount > 16_000) throw new Error("This GIF has too many blocks.");
		const introducer = data[i]!;
		if (introducer === 0x3b) {
			if (!frameCount) throw new Error("The GIF contains no image frames.");
      parts.push(data.subarray(i, i + 1));
      if (i + 1 < data.length) removed.add("Trailing bytes");
      return { format: "gif", data: concat(parts), removed: [...removed] };
		}
		if (introducer === 0x21 && data[i + 1] === 0xfe) {
			removed.add('Comment');
			i = subBlocksEnd(data, i + 2);
			continue;
		}
		if (introducer === 0x21 && data[i + 1] === 0xff) {
			const blockSize = data[i + 2]!;
			const id =
				blockSize === 11 ? latin1(view, i + 3, 8) : '';
			const end = subBlocksEnd(data, i + 3 + blockSize);
			if (id === 'XMP Data') {
				removed.add('XMP');
				i = end;
				continue;
			}
			if (id === 'C2PA_GIF') {
				removed.add('Content Credentials (C2PA)');
				i = end;
				continue;
			}
			parts.push(data.slice(i, end));
			i = end;
			continue;
		}
		if (introducer === 0x21) {
			const end = subBlocksEnd(data, i + 2);
			parts.push(data.slice(i, end));
			i = end;
			continue;
		}
		if (introducer === 0x2c) {
      frameCount++;
			const lctFlag = data[i + 9]! & 0x80;
			const lctSize = lctFlag
				? 3 * 2 ** ((data[i + 9]! & 0x07) + 1)
				: 0;
			const end = subBlocksEnd(data, i + 10 + lctSize + 1);
			parts.push(data.slice(i, end));
			i = end;
			continue;
		}
		break;
	}
	throw new Error("The GIF is incomplete or malformed.");
}

export function parseMetadata(data: Uint8Array): MetadataReport {
	const format = detectFormat(data);
	// c2pa manifest markers
	const c2pa =
		bytesIndexOf(data, 'jumb') !== -1 &&
		bytesIndexOf(data, 'c2pa') !== -1;
	const report: MetadataReport = { format, entries: [], gps: null, c2pa };
	if (format === 'jpeg') parseJpeg(data, report);
	else if (format === 'png') parsePng(data, report);
	else if (format === 'webp') parseWebp(data, report);
	else if (format === 'gif') parseGif(data, report);
	return report;
}

// null for unknown containers
export function stripMetadata(
	data: Uint8Array,
	options: StripOptions = {},
): StripResult | null {
	const keepColour = options.keepColourProfile ?? true;
	switch (detectFormat(data)) {
		case 'jpeg':
			return stripJpeg(data, keepColour);
		case 'png':
			return stripPng(data, keepColour);
		case 'webp':
			return stripWebp(data, keepColour);
		case 'gif':
			return stripGif(data);
		default:
			return null;
	}
}
