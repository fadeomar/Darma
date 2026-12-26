# HTML Viewer

Paste, open or edit one piece of HTML and see the page it makes. For projects with separate HTML, CSS and JavaScript, use Code Preview.

## How the preview is isolated

`previewDocument.ts` builds two nested frames. The outer frame carries a content security policy, and the inner frame holds the person's HTML unchanged and inherits that policy. Both are sandboxed without `allow-same-origin`, so the page has no access to Darma's cookies, storage or DOM.

| Setting | Off (default) | On |
| --- | --- | --- |
| Run JavaScript | No scripts, no form handlers | Scripts in the page run. Edits wait for Run |
| Load files from the web | No outside requests | Images, styles, fonts and media from https. Scripts too, if JavaScript is on |

Always blocked: fetch and other connections, embedded sites, sending forms, pop-ups and moving the preview to another address. Both settings turn off when another page is opened, loaded from a sample, or pasted over the whole editor.

Known limits:

- Chrome may open a bare connection to a blocked address (for example after a link is clicked) without sending a request. That can show the site an IP address, but no page content.
- With web files on, a script could put data in an image address. The settings text asks people to allow this only for code they trust.
- Whether an endless loop freezes only the preview or the whole tab depends on the browser. The source is saved in session storage before scripts run, and a reload brings it back with scripts off.

## Data

The source is kept in `sessionStorage` (`darma:html-viewer:draft`) and goes when the tab closes. Nothing is sent to a server or to analytics.

## Checks

`npx vitest run src/app/tools/html-viewer` and `npm run qa:html-viewer` (see `scripts/qa/README.md`).
