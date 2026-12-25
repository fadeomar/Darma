# Explore Project Manager

How to add and look after Explore projects from the admin area, without editing the repository.

> **Before first use,** the migration under [Release](#release) must be run on production. Until then, projects cannot be saved.

Sign in, then open **Explore Projects**. The menu also has **Add Project**, **Drafts** and **Published Projects**.

## Two kinds of project

| | Made here | Bundled |
| --- | --- | --- |
| Stored in | Postgres | `content/explorer`, in the repository |
| Edit in admin | Yes | No. Choose **Duplicate to edit** |
| Goes live | When you publish | When the code is deployed |

Both kinds appear together on Explore, in search and in the sitemap. If an address clashes, the bundled project keeps it. A duplicate is a new draft with its own address. The original does not change.

## Create a project

1. Choose **Add Project**.
2. Write or paste into the HTML, CSS and JavaScript tabs. The preview updates as you type.
3. Open **Details**. Add a title, a short description and at least one category.
4. If any of it is someone else's work, fill in **Credits**.
5. Choose **Save draft**. You can also press Ctrl+S or Cmd+S.
6. Check the desktop, tablet and mobile previews.
7. Choose **Publish** and read the checks in the dialog.

If you leave the address blank it is made from the title. A title with no Latin letters gets an address like `project-1a2b3c4d`, so you may want to write one. The address cannot change after the first publish.

### Worked example

Paste each part into its tab.

HTML:

```html
<main>
  <h1>Tea timer</h1>
  <p id="time" role="timer">3:00</p>
  <button id="start" type="button">Start</button>
</main>
```

CSS:

```css
body { font-family: system-ui, sans-serif; padding: 2rem; color: #1f2937; background: #fff; }
#time { font-size: 3rem; margin: 1rem 0; }
button { min-height: 44px; padding: 0 1.25rem; font: inherit; }
```

JavaScript:

```js
let left = 180;
let timer;
const time = document.getElementById("time");
document.getElementById("start").addEventListener("click", () => {
  clearInterval(timer);
  left = 180;
  timer = setInterval(() => {
    left -= 1;
    time.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    if (left === 0) clearInterval(timer);
  }, 1000);
});
```

Then in Details use the title "Tea timer", the description "A three minute timer for a cup of tea." and the category Apps.

## Import a ZIP file

Choose **ZIP file**. The archive is unpacked in your browser and nothing in it is run. Before anything is saved you see which files will upload, which are left out and why. If there are several HTML pages, choose the one that starts the project.

- One linked stylesheet and one linked script move into the code tabs. If there are several, they stay as files so their order is kept.
- A project that needs building (React, Vite, TypeScript and so on) is refused. Build it first, then import the `dist` or `build` folder.
- Limits: 15 MB archive, 25 MB unpacked, 400 items.

## Import from CodePen

CodePen does not let other sites read a Pen from its link, so Darma does not try. Paste the link to fill in the credits. Then use CodePen's **Export .zip** and add that file, or copy the three panels by hand. Check the licence: a private or unlicensed Pen is not yours to republish.

## Import from GitHub

Paste a link to a public repository, or to one folder in it. Your browser downloads the files from GitHub. Private repositories do not work. GitHub limits how many requests one network can make each hour. If you reach the limit, download the repository as a ZIP and import that.

## Images, fonts, sound and other files

Save the project once, then open **Files**. Refer to a file by the path shown, for example `images/logo.png`.

- Types: PNG, JPG, GIF, WebP, AVIF, ICO, SVG, WOFF, WOFF2, TTF, OTF, MP3, WAV, OGG, M4A, MP4, WebM, CSS, JS, MJS, JSON, CSV, TXT.
- Limits: 3 MB a file, 12 MB and 60 files a project. The code tabs can hold 1 MB together.
- File changes save straight away. Visitors see them after you publish.

## Drafts, publishing and versions

- **Draft**: only administrators can see it.
- **Published**: visitors see a fixed copy. Later edits stay private until you choose **Publish changes**.
- **Unpublish**: the page stops working and leaves Explore, search and the sitemap. The project becomes a draft again.
- **Archive**: hidden and read-only until you restore it.
- **Delete permanently**: removes the code, files and versions. It cannot be undone. Unpublish or archive first.

The **Status** tab lists up to 20 published versions. **Copy into draft** brings one back for you to check and publish.

If someone else saved the project after you opened it, Darma stops and asks which version to keep. If a save fails, your work stays on screen and this browser keeps a recovery copy. Trying again never makes a second project.

Each piece of unsaved work has its own recovery copy, with its title and time. Bringing one back keeps what was in the editor as another copy. Imported files are not included, so keep the tab open until they have uploaded.

## Licensing and credit

Public code is not always free to reuse. For third-party work, publishing needs a link to the original, the author and the licence. If the licence is unknown you must confirm that you have permission. Credits and any copyright notice appear on the public page.

## What project code can and cannot do

Project code runs in a sandboxed frame with its own strict security policy. It never shares Darma's origin, so it cannot read sign-in cookies, storage or pages.

| Works | Does not work |
| --- | --- |
| HTML, CSS, JavaScript, Canvas, WebGL, audio, video | Dialogs (`alert`, `confirm`, `prompt`), pop-ups, downloads |
| Scripts and styles from cdnjs, jsDelivr, unpkg, esm.sh, jQuery, Google Hosted Libraries and the Tailwind CDN | Scripts from any other site |
| Google Fonts, images and media over https | Calls to other APIs, embedded pages such as YouTube |
| `localStorage`, while the page is open | Keeping `localStorage` after a reload |
| Form events handled in JavaScript | Sending a form to a server |

### Known limits

- Project code can navigate its own frame to another site. It cannot move the Darma page around it.
- Images can load from any https site, so a project could tell another site that someone viewed it. Review third-party code before you publish.
- An endless loop can freeze the browser tab. Turn off **Auto-run** before editing risky loops, and use **Stop**.
- The preview loads draft files through a private link that lasts 4 hours. Anyone given that link can open those files, but not the draft's code. Reload the editor if images stop loading.
- Unpublishing is immediate on the site that handled it. Another deployment sharing the database can take up to 5 minutes, and a browser may keep its copy for 2 minutes.
- Browsers without the Navigation API cannot hold the Back button when there are unsaved changes. The recovery copy covers this.
- Bundled projects run sandboxed too, but may also use dialogs, downloads and pop-ups. The few that use `localStorage` no longer remember it after a reload.

## Troubleshooting

| Problem | Try |
| --- | --- |
| "Project storage has not been set up" | Trying again will not help. Copy your work somewhere safe and ask a developer to follow Release below |
| "Reference: 1a2b3c4d" in a message | Search the Vercel logs for that reference to find the cause |
| Publish is unavailable in the dialog | Fix each item marked as an error. Items marked "Check" are advice |
| "Blocked by the security policy" | Upload the file under Files, or use an approved library host |
| `import` does not work | Tick **Module** under the JavaScript tab |
| An image is missing | Match the path exactly, including capital letters |
| "That address is already in use" | Choose another. Bundled and old addresses are reserved |
| Published projects are missing everywhere | Check that the migration below has run and the database is reachable |

## For developers

- Code: `src/features/explore-projects`. The combined catalogue is `src/server/repositories/catalogElement.repository.ts`. Every public read goes through it.
- Tables: `ExploreProject`, `ExploreProjectRevision`, `ExploreAssetBlob`, `ExploreProjectAsset`.
- Security policy: `src/features/explore-projects/preview/policy.ts`. Never add `allow-same-origin`.
- Service tests need a migrated **local** database: set `EXPLORE_TEST_DATABASE_URL`. Without it they are skipped, and any other host is refused.

### Release

Projects are stored in four Postgres tables. [Why](storage-decision.md). Vercel builds do not run migrations, so run this once against each database:

```bash
npx prisma migrate deploy
```

On Neon, use the direct connection string (without `-pooler` in the host). Check first with `npx prisma migrate status`: only `20261224120000_explore_project_manager` should be pending.

It only adds tables. Until they exist, the public site shows bundled projects, and the admin area explains that storage is not set up.

### Roll back

Revert the code and deploy. The new tables can stay, because nothing else uses them. Published managed projects go offline until the feature returns. To remove the tables as well, export anything you need first, because dropping them deletes those projects.

### Left for later

Bulk actions, starter templates, generated thumbnail images and a "featured" flag.
