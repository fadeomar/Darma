// Inspection rules adapted from Delphi Tools (0BSD).
export const codeLabel = (code: number) => `U+${code.toString(16).toUpperCase().padStart(4, '0')}`;

export type FlagKind =
	| 'invisible'
	| 'bidi'
	| 'space'
	| 'control'
	| 'confusable'
	| 'mixed'
	| 'nfc';

export const FLAG_KINDS: FlagKind[] = [
	'invisible',
	'bidi',
	'space',
	'control',
	'confusable',
	'mixed',
	'nfc',
];

export const FLAG_LABELS: Record<FlagKind, string> = {
	invisible: 'Hidden characters',
	bidi: 'Text direction controls',
	space: 'Unusual spaces',
	control: 'Control characters',
	confusable: 'Letters that look like Latin',
	mixed: 'Words that mix alphabets',
	nfc: 'Not in standard (NFC) form',
};

/** A flagged stretch of the text, in UTF-16 offsets. */
export interface Mark {
	start: number;
	end: number;
	kind: FlagKind;
}

const NAMES: Record<number, string> = {
	0x0009: 'CHARACTER TABULATION',
	0x000a: 'LINE FEED',
	0x000d: 'CARRIAGE RETURN',
	0x0020: 'SPACE',
	0x00a0: 'NO-BREAK SPACE',
	0x00ad: 'SOFT HYPHEN',
	0x034f: 'COMBINING GRAPHEME JOINER',
	0x061c: 'ARABIC LETTER MARK',
	0x115f: 'HANGUL CHOSEONG FILLER',
	0x1160: 'HANGUL JUNGSEONG FILLER',
	0x1680: 'OGHAM SPACE MARK',
	0x180e: 'MONGOLIAN VOWEL SEPARATOR',
	0x2000: 'EN QUAD',
	0x2001: 'EM QUAD',
	0x2002: 'EN SPACE',
	0x2003: 'EM SPACE',
	0x2004: 'THREE-PER-EM SPACE',
	0x2005: 'FOUR-PER-EM SPACE',
	0x2006: 'SIX-PER-EM SPACE',
	0x2007: 'FIGURE SPACE',
	0x2008: 'PUNCTUATION SPACE',
	0x2009: 'THIN SPACE',
	0x200a: 'HAIR SPACE',
	0x200b: 'ZERO WIDTH SPACE',
	0x200c: 'ZERO WIDTH NON-JOINER',
	0x200d: 'ZERO WIDTH JOINER',
	0x200e: 'LEFT-TO-RIGHT MARK',
	0x200f: 'RIGHT-TO-LEFT MARK',
	0x2028: 'LINE SEPARATOR',
	0x2029: 'PARAGRAPH SEPARATOR',
	0x202a: 'LEFT-TO-RIGHT EMBEDDING',
	0x202b: 'RIGHT-TO-LEFT EMBEDDING',
	0x202c: 'POP DIRECTIONAL FORMATTING',
	0x202d: 'LEFT-TO-RIGHT OVERRIDE',
	0x202e: 'RIGHT-TO-LEFT OVERRIDE',
	0x202f: 'NARROW NO-BREAK SPACE',
	0x205f: 'MEDIUM MATHEMATICAL SPACE',
	0x2060: 'WORD JOINER',
	0x2061: 'FUNCTION APPLICATION',
	0x2062: 'INVISIBLE TIMES',
	0x2063: 'INVISIBLE SEPARATOR',
	0x2064: 'INVISIBLE PLUS',
	0x2066: 'LEFT-TO-RIGHT ISOLATE',
	0x2067: 'RIGHT-TO-LEFT ISOLATE',
	0x2068: 'FIRST STRONG ISOLATE',
	0x2069: 'POP DIRECTIONAL ISOLATE',
	0x3000: 'IDEOGRAPHIC SPACE',
	0x3164: 'HANGUL FILLER',
	0xfe0e: 'VARIATION SELECTOR-15',
	0xfe0f: 'VARIATION SELECTOR-16',
	0xfeff: 'ZERO WIDTH NO-BREAK SPACE',
	0xffa0: 'HALFWIDTH HANGUL FILLER',
};

/** Non-Latin letters that pass for Latin ones: code point, the Latin letter, its name. */
const CONFUSABLES: [number, string, string][] = [
	[0x0430, 'a', 'CYRILLIC SMALL LETTER A'],
	[0x0435, 'e', 'CYRILLIC SMALL LETTER IE'],
	[0x043e, 'o', 'CYRILLIC SMALL LETTER O'],
	[0x0440, 'p', 'CYRILLIC SMALL LETTER ER'],
	[0x0441, 'c', 'CYRILLIC SMALL LETTER ES'],
	[0x0443, 'y', 'CYRILLIC SMALL LETTER U'],
	[0x0445, 'x', 'CYRILLIC SMALL LETTER HA'],
	[0x0455, 's', 'CYRILLIC SMALL LETTER DZE'],
	[0x0456, 'i', 'CYRILLIC SMALL LETTER BYELORUSSIAN-UKRAINIAN I'],
	[0x0458, 'j', 'CYRILLIC SMALL LETTER JE'],
	[0x04bb, 'h', 'CYRILLIC SMALL LETTER SHHA'],
	[0x04cf, 'l', 'CYRILLIC SMALL LETTER PALOCHKA'],
	[0x0501, 'd', 'CYRILLIC SMALL LETTER KOMI DE'],
	[0x051b, 'q', 'CYRILLIC SMALL LETTER QA'],
	[0x051d, 'w', 'CYRILLIC SMALL LETTER WE'],
	[0x0410, 'A', 'CYRILLIC CAPITAL LETTER A'],
	[0x0412, 'B', 'CYRILLIC CAPITAL LETTER VE'],
	[0x0415, 'E', 'CYRILLIC CAPITAL LETTER IE'],
	[0x041a, 'K', 'CYRILLIC CAPITAL LETTER KA'],
	[0x041c, 'M', 'CYRILLIC CAPITAL LETTER EM'],
	[0x041d, 'H', 'CYRILLIC CAPITAL LETTER EN'],
	[0x041e, 'O', 'CYRILLIC CAPITAL LETTER O'],
	[0x0420, 'P', 'CYRILLIC CAPITAL LETTER ER'],
	[0x0421, 'C', 'CYRILLIC CAPITAL LETTER ES'],
	[0x0422, 'T', 'CYRILLIC CAPITAL LETTER TE'],
	[0x0425, 'X', 'CYRILLIC CAPITAL LETTER HA'],
	[0x0405, 'S', 'CYRILLIC CAPITAL LETTER DZE'],
	[0x0406, 'I', 'CYRILLIC CAPITAL LETTER BYELORUSSIAN-UKRAINIAN I'],
	[0x0408, 'J', 'CYRILLIC CAPITAL LETTER JE'],
	[0x03bf, 'o', 'GREEK SMALL LETTER OMICRON'],
	[0x03bd, 'v', 'GREEK SMALL LETTER NU'],
	[0x03b9, 'i', 'GREEK SMALL LETTER IOTA'],
	[0x0391, 'A', 'GREEK CAPITAL LETTER ALPHA'],
	[0x0392, 'B', 'GREEK CAPITAL LETTER BETA'],
	[0x0395, 'E', 'GREEK CAPITAL LETTER EPSILON'],
	[0x0396, 'Z', 'GREEK CAPITAL LETTER ZETA'],
	[0x0397, 'H', 'GREEK CAPITAL LETTER ETA'],
	[0x0399, 'I', 'GREEK CAPITAL LETTER IOTA'],
	[0x039a, 'K', 'GREEK CAPITAL LETTER KAPPA'],
	[0x039c, 'M', 'GREEK CAPITAL LETTER MU'],
	[0x039d, 'N', 'GREEK CAPITAL LETTER NU'],
	[0x039f, 'O', 'GREEK CAPITAL LETTER OMICRON'],
	[0x03a1, 'P', 'GREEK CAPITAL LETTER RHO'],
	[0x03a4, 'T', 'GREEK CAPITAL LETTER TAU'],
	[0x03a5, 'Y', 'GREEK CAPITAL LETTER UPSILON'],
	[0x03a7, 'X', 'GREEK CAPITAL LETTER CHI'],
];

const lookalike = new Map(CONFUSABLES.map(([code, latin]) => [code, latin]));
for (const [code, , name] of CONFUSABLES) NAMES[code] = name;

const BIDI = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/u;
const INVISIBLE =
	/\p{Cf}|\u034F|[\u115F\u1160\u3164\uFFA0]|[\uFE00-\uFE0F]|[\u{E0100}-\u{E01EF}]/u;
// emoji sequences need these, so they only count outside one
const EMOJI_GLUE = /\u200D|[\uFE0E\uFE0F]|[\u{E0020}-\u{E007F}]/u;
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
const SPACE = /[\p{Zs}\u2028\u2029]/u;
const CONTROL = /\p{Cc}/u;
const LETTER = /\p{L}/u;
const LATIN = /\p{Script=Latin}/u;
const WORD = /[\p{L}\p{M}\p{N}]+/gu;

// Han, kana and Hangul mix within one word by design
const SCRIPTS: [RegExp, string][] = [
	[/\p{Script=Latin}/u, 'Latin'],
	[/\p{Script=Cyrillic}/u, 'Cyrillic'],
	[/\p{Script=Greek}/u, 'Greek'],
	[/\p{Script=Armenian}/u, 'Armenian'],
	[/\p{Script=Hebrew}/u, 'Hebrew'],
	[/\p{Script=Arabic}/u, 'Arabic'],
	[/\p{Script=Georgian}/u, 'Georgian'],
	[/\p{Script=Cherokee}/u, 'Cherokee'],
	[/\p{Script=Devanagari}/u, 'Devanagari'],
	[/\p{Script=Thai}/u, 'Thai'],
	[
		/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u,
		'CJK',
	],
];

export function scriptOf(char: string): string | undefined {
	return SCRIPTS.find(([test]) => test.test(char))?.[1];
}

/** Characters as people see them. Older browsers without Intl.Segmenter fall back to code points. */
function graphemesOf(text: string): { segment: string; index: number }[] {
	if (typeof Intl.Segmenter === 'function')
		return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)];
	let index = 0;
	return [...text].map((segment) => {
		const at = index;
		index += segment.length;
		return { segment, index: at };
	});
}

const JOINER = /[\u200C\u200D]/;
const PLAIN_SCRIPT = /[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Common}]/u;

/** Persian, Urdu and many Indic languages need joiners for correct spelling, so those are not flagged. */
function neededJoiner(char: string, before: string) {
	return JOINER.test(char) && /[\p{L}\p{M}]/u.test(before) && !PLAIN_SCRIPT.test(before);
}

/** The kind of a single code point, ignoring its neighbours. */
export function charKind(char: string): FlagKind | undefined {
	if (BIDI.test(char)) return 'bidi';
	if (INVISIBLE.test(char)) return 'invisible';
	if (char === ' ') return undefined;
	if (SPACE.test(char)) return 'space';
	if (char === '\n' || char === '\t' || char === '\r') return undefined;
	if (CONTROL.test(char)) return 'control';
	return undefined;
}

export function inspect(text: string): Mark[] {
	const marks: Mark[] = [];
	const hasLatin = LATIN.test(text);
	let previous = '';
	for (const { segment, index } of graphemesOf(text)) {
		const emoji = EMOJI.test(segment);
		let at = index;
		let before = previous;
		for (const char of segment) {
			const kind =
				(emoji && EMOJI_GLUE.test(char)) || neededJoiner(char, before)
					? undefined
					: charKind(char);
			if (kind)
				marks.push({
					start: at,
					end: at + char.length,
					kind,
				});
			at += char.length;
			before = char;
		}
		previous = before;
		if (segment.normalize('NFC') !== segment)
			marks.push({
				start: index,
				end: index + segment.length,
				kind: 'nfc',
			});
	}
	for (const match of text.matchAll(WORD)) {
		const word = match[0];
		const scripts = new Set<string>();
		let latin = false;
		let allLookalike = true;
		for (const char of word) {
			if (!LETTER.test(char)) continue;
			const script = scriptOf(char);
			if (script) scripts.add(script);
			if (script === 'Latin') latin = true;
			if (!lookalike.has(char.codePointAt(0)!))
				allLookalike = false;
		}
		const start = match.index;
		if (scripts.size > 1)
			marks.push({
				start,
				end: start + word.length,
				kind: 'mixed',
			});
		// a word spelt only in lookalikes is a spoof once Latin is around
		if (!latin && !(allLookalike && hasLatin)) continue;
		let at = start;
		for (const char of word) {
			if (lookalike.has(char.codePointAt(0)!))
				marks.push({
					start: at,
					end: at + char.length,
					kind: 'confusable',
				});
			at += char.length;
		}
	}
	return marks.sort((a, b) => a.start - b.start || b.end - a.end);
}

export function countFlags(marks: Mark[]): Record<FlagKind, number> {
	const counts = Object.fromEntries(
		FLAG_KINDS.map((kind) => [kind, 0]),
	) as Record<FlagKind, number>;
	for (const mark of marks) counts[mark.kind] += 1;
	return counts;
}

export interface Counts {
	codePoints: number;
	utf16: number;
	utf8: number;
	graphemes: number;
}

export function countText(text: string): Counts {
	let codePoints = 0;
	let utf8 = 0;
	for (const char of text) {
		const code = char.codePointAt(0)!;
		codePoints += 1;
		utf8 +=
			code < 0x80
				? 1
				: code < 0x800
					? 2
					: code < 0x10000
						? 3
						: 4;
	}
	return {
		codePoints,
		utf16: text.length,
		utf8,
		graphemes: graphemesOf(text).length,
	};
}

const CATEGORIES = [
	'Lu',
	'Ll',
	'Lt',
	'Lm',
	'Lo',
	'Mn',
	'Mc',
	'Me',
	'Nd',
	'Nl',
	'No',
	'Pc',
	'Pd',
	'Ps',
	'Pe',
	'Pi',
	'Pf',
	'Po',
	'Sm',
	'Sc',
	'Sk',
	'So',
	'Zs',
	'Zl',
	'Zp',
	'Cc',
	'Cf',
	'Cs',
	'Co',
	'Cn',
].map((gc) => [gc, new RegExp(`^\\p{gc=${gc}}$`, 'u')] as const);

export const CATEGORY_NAMES: Record<string, string> = {
	Lu: 'Uppercase Letter',
	Ll: 'Lowercase Letter',
	Lt: 'Titlecase Letter',
	Lm: 'Modifier Letter',
	Lo: 'Other Letter',
	Mn: 'Nonspacing Mark',
	Mc: 'Spacing Mark',
	Me: 'Enclosing Mark',
	Nd: 'Decimal Number',
	Nl: 'Letter Number',
	No: 'Other Number',
	Pc: 'Connector Punctuation',
	Pd: 'Dash Punctuation',
	Ps: 'Open Punctuation',
	Pe: 'Close Punctuation',
	Pi: 'Initial Punctuation',
	Pf: 'Final Punctuation',
	Po: 'Other Punctuation',
	Sm: 'Math Symbol',
	Sc: 'Currency Symbol',
	Sk: 'Modifier Symbol',
	So: 'Other Symbol',
	Zs: 'Space Separator',
	Zl: 'Line Separator',
	Zp: 'Paragraph Separator',
	Cc: 'Control',
	Cf: 'Format',
	Cs: 'Surrogate',
	Co: 'Private Use',
	Cn: 'Unassigned',
};

export function generalCategory(char: string): string {
	return CATEGORIES.find(([, test]) => test.test(char))?.[0] ?? 'Cn';
}

/** The Unicode name where this tool carries it; undefined otherwise. */
export function nameOf(code: number): string | undefined {
	const known = NAMES[code];
	if (known) return known;
	if (code >= 0x21 && code <= 0x7e) {
		const char = String.fromCodePoint(code);
		if (/[A-Z]/.test(char)) return `LATIN CAPITAL LETTER ${char}`;
		if (/[a-z]/.test(char))
			return `LATIN SMALL LETTER ${char.toUpperCase()}`;
		if (/[0-9]/.test(char)) return `DIGIT ${DIGITS[Number(char)]}`;
	}
	if (code >= 0xfe00 && code <= 0xfe0f)
		return `VARIATION SELECTOR-${code - 0xfe00 + 1}`;
	if (code >= 0xe0100 && code <= 0xe01ef)
		return `VARIATION SELECTOR-${code - 0xe0100 + 17}`;
	return undefined;
}

const DIGITS = [
	'ZERO',
	'ONE',
	'TWO',
	'THREE',
	'FOUR',
	'FIVE',
	'SIX',
	'SEVEN',
	'EIGHT',
	'NINE',
];

export interface CodePointRow {
	char: string;
	code: string;
	name?: string;
	category: string;
	kind?: FlagKind;
	/** What to show for the character when it draws nothing. */
	shown: string;
}

/** Rows for the code points of text[start, end), each with the flag the text gives it. */
export function codePointRows(
	text: string,
	start: number,
	end: number,
	marks: Mark[],
	limit: number,
): CodePointRow[] {
	const rows: CodePointRow[] = [];
	let at = start;
	for (const char of text.slice(start, end)) {
		if (rows.length === limit) break;
		const code = char.codePointAt(0)!;
		const category = generalCategory(char);
		const kind = marks.find(
			(m) =>
				m.start <= at &&
				m.end > at &&
				m.kind !== 'mixed' &&
				m.kind !== 'nfc',
		)?.kind;
		const blank = /^[ZCM]/.test(category);
		rows.push({
			char,
			code: codeLabel(code),
			name: nameOf(code),
			category,
			kind,
			shown: blank
				? category.startsWith('M')
					? `◌${char}`
					: '·'
				: char,
		});
		at += char.length;
	}
	return rows;
}

export function stripInvisibles(text: string): string {
	let out = '';
	let from = 0;
	for (const mark of inspect(text)) {
		if (mark.kind !== 'invisible' && mark.kind !== 'bidi') continue;
		out += text.slice(from, mark.start);
		from = mark.end;
	}
	return out + text.slice(from);
}
