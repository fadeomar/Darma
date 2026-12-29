# QR Code Generator

The website flow is selected on entry. The builder keeps all ten formats, generates a static QR in the browser, and offers PNG and SVG next to the preview. Quick starts use examples. Appearance, payload inspection, and production files are expandable.

- `qr.ts` builds and validates payloads. Calendar times are local wall-clock times without a fixed time zone. SMS uses the `SMSTO` scanner format.
- `render.ts` generates a square PNG and a standalone SVG from one module matrix. Low pixel resolution can prevent PNG export while leaving the SVG available.
- `studio.ts` handles project JSON v1, production checks, and handoff documents. ZIP generation loads on demand.

Generation and JSON import run locally. A QR code, project JSON, and audit report can disclose the encoded content once shared. Changing the destination requires replacing a static code. Export warnings help users review artwork, and the final placement should still be scan-tested.

## Verification

```bash
npm test -- src/app/tools/qr-code
npm run typecheck
npm run lint
npm run build
npm run check:tools
npm run seo:pages
QA_ORIGIN=http://127.0.0.1:3100 node scripts/qa/qr-code.mjs
```

The browser check uses Playwright and axe. Set `QA_CHROMIUM` to use an installed Chromium executable. For independent PNG and SVG decoding, install `zxing-cpp` and `Pillow` in your Python QA environment and set `QA_QR_DECODE=1`. These are QA dependencies only. `QA_BROWSERS` can select installed engines.
