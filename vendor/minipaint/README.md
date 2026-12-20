# miniPaint integration

Original miniPaint 4.14.2 by Vilius L. — https://github.com/viliusle/miniPaint — MIT. The uploaded source archive is the reference; its SHA-256 is `f9db97ed0c36a9cb9a6f302dd504bf02fdf971c23765302a3258e952c8c47ecb`. Original UI HTML structure, CSS, toolbar and icons are preserved. This is a separate editor, not a replacement for Darma Paint & Annotate.

## Local run

In two terminals at the Darma root:

```sh
npm run dev:minipaint
npm run dev
```

Open `http://localhost:3000/tools/mini-paint`. Darma uses the separate editor origin `http://127.0.0.1:4174/index.html` in development. The editor stays in its original document with browser-local storage. No new root runtime dependencies or DB access.

## Before production

Deploy **only** `vendor/minipaint/app` on a distinct trusted HTTPS origin, never under Darma's authenticated/public app origin. A separate static Vercel project from the same repository is one option. Configure the Darma server environment `MINIPAINT_APP_URL` to the editor document URL. The parent rejects same-origin embedding; if absent it displays an explicit configuration message. Adjust `frame-ancestors` in the static host's CSP for any approved preview/custom Darma host. A production release needs runtime QA including storage, image imports, fonts, camera, download and GIF export on the actual host.

`app/runtime-config.js` contains empty optional keys. Only configure origin-restricted keys authorized for client-side publication; never use secret server-only keys. With no keys the original stock-image and online-font search dialogs report that their service is unavailable; local file import and built-in fonts remain available. No upstream keys were carried into the vendored sources.

## Source and build

`source/` contains original sources and pinned lockfile. Three credential-related code paths were changed to consume the optional browser configuration and show unavailable-service messages. A stray quotation mark in uploaded `src/js/modules/file/open.js` was removed to make the original source rebuildable. Dialog event handlers are bound with JavaScript listeners rather than inline attributes so the isolated app can use a restrictive script CSP. No styling/layout changes. `app/index.html` adds a runtime config script and noindex metadata only. The optional upstream documentation preview GIF is not needed to run the app. Preserve the source/third-party notices in app/LICENSE files and app/licenses.

From within source (no changes to Darma's dependencies):

```sh
npm ci
npm run build
cp dist/bundle.js dist/bundle.js.LICENSE.txt ../app/dist/
```

The pinned Hermite dependency may require normal HTTPS Git configuration if Git SSH is unavailable. Do not bypass certificate validation. Source and app are versioned separately from the main app runtime. Do not enable the dormant upstream service worker.
