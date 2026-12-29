# Delphi Tools source provenance

Upstream [1612elphi/delphitools](https://github.com/1612elphi/delphitools/tree/0fc5306271c05a269089e791372a382c40da5549) at `0fc5306271c05a269089e791372a382c40da5549`. The table identifies the source and adaptation for each tool.

| Darma implementation | Upstream source | Changes |
| --- | --- | --- |
| Image Splitter | [image-splitter/split.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/components/tools/image-splitter/split.ts) | Reused row-major cell enumeration and labels. Boundary math distributes remainders across the output instead of cropping source pixels. |
| Transparent Image Trimmer | [image-clipper/engine.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/components/tools/image-clipper/engine.ts) | Adapted the alpha bounding-box scan to Darma's rectangle type. |
| Subtitle Converter | [app/lib/subtitles.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/lib/subtitles.ts) | Adapted timestamp arithmetic, serialization and timing transforms in `src/app/tools/subtitle-converter/subtitles.ts`. Added strict validation, cue settings/ID handling on VTT export, and messages for clipped or dropped cues. |
| Timecode Calculator | [timecode-calc/smpte.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/components/tools/timecode-calc/smpte.ts) | Adapted rate definitions and drop-frame arithmetic in `src/app/tools/timecode-calculator/timecode.ts`. The Darma parser reports skipped labels and preserves signed duration semantics. |
| Image Stitcher | [image-stitcher/stitch.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/components/tools/image-stitcher/stitch.ts) | Reused the scale-to-fit export calculation and added a simple strip that preserves each source’s dimensions before export. |
| Image Diff | [image-diff/diff.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/components/tools/image-diff/diff.ts) and [diff-worker.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/components/tools/image-diff/diff-worker.ts) | Reused shared-frame and threshold logic with a worker adapter. RGB values hidden by zero alpha are ignored. |
| Cron Expression Builder | [app/lib/cron.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/lib/cron.ts) | Reused the five-field parser and plain-language descriptions, with a separate IANA-zone preview and explicit day-field matching rules. |
| Barcode Generator | [code-genny/barcode.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/components/tools/code-genny/barcode.ts) | Reused the retail check-digit and validation rules for four linear formats. Rendering uses the pinned browser package described below. |
| SVG Optimizer | [svg-optimiser.gts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/components/tools/svg-optimiser.gts) | Adapted the browser SVGO integration and byte-size comparison. Darma validates static SVG before preview and export. |
| Image Metadata Remover | [app/lib/metadata.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/lib/metadata.ts) | Adapted the metadata inspectors and byte-level transforms for JPEG, PNG, WebP and GIF. Added structural checks and minimal orientation preservation. |
| Text Diff | [text-diff/diff.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/components/tools/text-diff/diff.ts) | Reused the line and word comparison. Added Windows line endings, a view of only the changes and a notice when a comparison is too large to match by line. |
| Unicode Inspector | [unicode-inspector/inspect.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/components/tools/unicode-inspector/inspect.ts), [names.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/components/tools/unicode-inspector/names.ts) and [unicode-names.txt](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/public/data/unicode-names.txt) | Reused the inspection rules and names data. Joiners needed for spelling in Persian, Urdu and Indic scripts are not flagged or removed. |
| Number Base Converter | [base-converter/base-number.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/components/tools/base-converter/base-number.ts) | Adapted the prefix and separator rules. The conversion covers bases 2 to 36, negative numbers and 256 digits. Bitwise operations are left out. |
| HTTP Status Codes | [app/lib/http-status.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/lib/http-status.ts) | Reused codes, names, references and default caching. The explanations and advice were written for Darma. |
| Morse Code Translator | [app/lib/morse.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/lib/morse.ts) and [player.ts](https://github.com/1612elphi/delphitools/blob/0fc5306271c05a269089e791372a382c40da5549/app/components/tools/morse-code/player.ts) | Adapted the code table, reading rules, timing and tone. Characters without a code are reported instead of dropped silently. |

NATO Phonetic Alphabet was written for Darma, using the official ICAO words.

Image Splitter and Transparent Image Trimmer share the adapted geometry in `src/app/tools/_shared/raster-tools/geometry.ts`.

`public/data/unicode-names.txt` is the only data file copied from Delphi. Image Splitter, Barcode Generator and Image Metadata Remover use Darma's existing JSZip dependency for ZIP export.

## Zero-Clause BSD (0BSD)

Copyright (C) 2025-2026 Ruby Morgan Voigt

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY
SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR
IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.


## Barcode renderer (MIT)

`@bwip-js/browser@4.11.4` is loaded on demand by Barcode Generator.
Its browser bundle includes work with the following notices.

- Copyright (c) 2011-2026 Mark Warren (bwip-js)
- Copyright (c) 2004-2024 Terry Burton (Barcode Writer in Pure PostScript)
- Copyright (c) 2017 Sean Barrett (stb_truetype)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.


## SVG optimizer (MIT)

`svgo@4.1.0` is loaded only by the SVG Optimizer when processing artwork.

MIT License

Copyright (c) Kir Belevich

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Unicode Character Database (Unicode License V3)

`public/data/unicode-names.txt` holds character and block names from version 17.0.0 of the Unicode Character Database.
It is loaded only by the Unicode Inspector. This is the [Unicode licence](https://www.unicode.org/license.txt).

UNICODE LICENSE V3

COPYRIGHT AND PERMISSION NOTICE

Copyright © 1991-2026 Unicode, Inc.

NOTICE TO USER: Carefully read the following legal agreement. BY
DOWNLOADING, INSTALLING, COPYING OR OTHERWISE USING DATA FILES, AND/OR
SOFTWARE, YOU UNEQUIVOCALLY ACCEPT, AND AGREE TO BE BOUND BY, ALL OF THE
TERMS AND CONDITIONS OF THIS AGREEMENT. IF YOU DO NOT AGREE, DO NOT
DOWNLOAD, INSTALL, COPY, DISTRIBUTE OR USE THE DATA FILES OR SOFTWARE.

Permission is hereby granted, free of charge, to any person obtaining a
copy of data files and any associated documentation (the "Data Files") or
software and any associated documentation (the "Software") to deal in the
Data Files or Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, and/or sell
copies of the Data Files or Software, and to permit persons to whom the
Data Files or Software are furnished to do so, provided that either (a)
this copyright and permission notice appear with all copies of the Data
Files or Software, or (b) this copyright and permission notice appear in
associated Documentation.

THE DATA FILES AND SOFTWARE ARE PROVIDED "AS IS", WITHOUT WARRANTY OF ANY
KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT OF
THIRD PARTY RIGHTS.

IN NO EVENT SHALL THE COPYRIGHT HOLDER OR HOLDERS INCLUDED IN THIS NOTICE
BE LIABLE FOR ANY CLAIM, OR ANY SPECIAL INDIRECT OR CONSEQUENTIAL DAMAGES,
OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS,
WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION,
ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THE DATA
FILES OR SOFTWARE.

Except as contained in this notice, the name of a copyright holder shall
not be used in advertising or otherwise to promote the sale, use or other
dealings in these Data Files or Software without prior written
authorization of the copyright holder.
