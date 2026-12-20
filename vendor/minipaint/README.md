# miniPaint 4.14.2

Original editor: https://github.com/viliusle/miniPaint (MIT). Source and pinned dependencies remain in source/. Runtime files and notices are in public/minipaint/. Run Darma normally with npm run dev or npm run build. No separate hosting or environment variable is required.

The editor runs in a same-origin iframe with scoped CSP, not a security sandbox. Review same-origin trust before merge. Optional online service keys remain disabled. Do not enable the upstream service worker. Rebuild source with npm ci and npm run build, then copy the bundle and notices to public/minipaint/dist/.

Hosted browser QA remains pending.

Production builds regenerate and syntax-check the bundle from pinned source before Next.js builds. Hosted QA is required.
