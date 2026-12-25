import { reviewedOn, type Technology } from "../schema";

export const FRONTEND_BACKEND: Technology[] = [
  {
    slug: "react",
    name: "React",
    category: "frontend",
    kind: "User interface library",
    summary: "React is a JavaScript library for building interfaces from components. You describe the screen for a given state, and React updates the page to match.",
    overview: [
      "In React, a component is a function that takes data and returns a description of some interface. When the data changes, React calls the function again and changes only the parts of the page that differ.",
      "React covers rendering and state, and leaves routing, data loading and project structure to you or to a framework. That freedom suits experienced teams and can slow down new ones.",
    ],
    problem: "Updating a page by hand means finding each element that depends on a value and changing it in the right order. Miss one and the screen disagrees with the data. React removes that bookkeeping: you change the state, and the screen follows from it.",
    howItWorks: {
      intro: "Every update follows the same loop, whether it comes from a click, a timer or a network response.",
      steps: [
        { title: "Something sets state", text: "An event handler calls a state setter. Nothing on screen has changed yet." },
        { title: "React renders", text: "It calls your component functions to work out what the interface should be. This step must have no side effects." },
        { title: "React compares", text: "The new description is compared with the previous one, using element types and keys to match items." },
        { title: "React commits", text: "Only the differences are applied to the page. Effects that talk to outside systems run after this." },
      ],
    },
    useCases: [
      "Applications with a lot of changing state, such as dashboards and editors",
      "Design systems shared by several products",
      "Interactive parts inside a mostly static site",
      "Mobile apps, through React Native",
    ],
    strengths: [
      "One mental model covers small widgets and large applications",
      "A very large ecosystem of libraries, examples and experienced developers",
      "Components are plain functions, so they are easy to combine and test",
    ],
    limitations: [
      "You must choose routing, data loading and form handling yourself or adopt a framework",
      "Effects are easy to misuse and cause bugs that are hard to trace",
      "It sends JavaScript to the browser that a mostly static page may not need",
    ],
    useWhen: [
      "The interface has many states that affect each other",
      "Your team knows React or can hire people who do",
      "You want to share ideas and some code with a React Native app",
    ],
    avoidWhen: [
      "The site is mainly content with a menu and a contact form. HTML with a little JavaScript is lighter",
      "Nobody will be available to keep dependencies up to date",
    ],
    gettingStarted: [
      { title: "Learn the ideas first", text: "Work through the Quick Start in the official documentation. It teaches components, props and state in the browser." },
      { title: "Create a small project", text: "Vite gives you a development server and a production build with little configuration.", command: "npm create vite@latest my-app -- --template react-ts" },
      { title: "Build one screen with real states", text: "Include loading, empty, error and success. Most of the work in a real interface is in those four." },
    ],
    examples: [
      {
        id: "react-derived-state",
        title: "Calculate values while rendering instead of storing them",
        explanation: "The filtered list depends entirely on `query`, so it is worked out during rendering. Keeping it in its own state would create two sources of truth that can drift apart. The label and live region let screen reader users follow the change.",
        language: "tsx",
        code: String.raw`import { useState } from "react";

const TOPICS = ["Accessibility", "Databases", "Deployment", "Testing"];

export function TopicFilter() {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const matches = TOPICS.filter((topic) => topic.toLowerCase().includes(needle));

  return (
    <section>
      <label htmlFor="topic">Filter topics</label>
      <input id="topic" value={query} onChange={(event) => setQuery(event.target.value)} />
      <p role="status">{matches.length} topics found</p>
      <ul>
        {matches.map((topic) => <li key={topic}>{topic}</li>)}
      </ul>
    </section>
  );
}`,
        check: { status: "ran", note: "Rendered to HTML with React 19.3. The typing interaction was not automated." },
      },
    ],
    mistakes: [
      { mistake: "Copying props or other state into state with an effect", fix: "If a value can be calculated from what you already have, calculate it while rendering. Use effects only to connect to something outside React." },
      { mistake: "Using the array index as a key in a list that changes", fix: "Give each item a stable id. With an index, React can attach the wrong input text or focus to an item after a reorder." },
      { mistake: "Building buttons from `div` elements", fix: "Use a real `button`. It brings keyboard support, focus and the correct role, which a click handler on a `div` does not." },
    ],
    alternatives: [
      { name: "Vue", when: "You prefer templates and want routing and state libraries maintained by the same project." },
      { name: "Angular", when: "A large team wants one framework that decides structure, forms and routing for everyone." },
      { name: "HTML with a little JavaScript", when: "The page is mostly content and only a few parts respond to the user." },
    ],
    worksWith: ["typescript", "nextjs", "tailwind-css", "graphql", "playwright"],
    checklist: [
      "Explain the difference between props and state",
      "Build a form that shows a validation message next to the right field",
      "Remove one effect by calculating the value instead",
      "Handle loading, empty, error and success on one screen",
      "Complete every task on your page using only the keyboard",
    ],
    faqs: [
      { question: "Is React a framework or a library?", answer: "React calls itself a library. It handles rendering and state. Frameworks such as Next.js add routing, data loading and a build, which is why the two words are often mixed up." },
      { question: "Do I need a state management library?", answer: "Not at the start. Local state, state moved up to a shared parent and context cover a lot. Add a library when you can name the problem it solves, such as caching data from a server." },
      { question: "What are server components?", answer: "Components that run ahead of time or on the server and send their result, not their code, to the browser. They need a framework that supports them, and they cannot hold state or respond to clicks." },
    ],
    version: {
      checked: "React 19.3",
      text: "React Compiler has been stable since October 2025 and can remove much hand-written memoisation. Since February 2026 React has been hosted by the React Foundation, under the Linux Foundation.",
      sourceUrl: "https://react.dev/blog",
    },
    references: [
      { name: "React: Quick Start", url: "https://react.dev/learn", type: "official" },
      { name: "React: You might not need an effect", url: "https://react.dev/learn/you-might-not-need-an-effect", type: "official" },
      { name: "React: Server Components", url: "https://react.dev/reference/rsc/server-components", type: "official" },
      { name: "React blog", url: "https://react.dev/blog", type: "official" },
    ],
    related: {
      tools: [
        { slug: "json-to-typescript", why: "Create prop and response types from a sample API response" },
        { slug: "contrast-checker", why: "Check the colours in a component before it spreads through a design system" },
      ],
      paths: ["frontend-javascript", "react-native-mobile"],
      careers: ["frontend-developer", "full-stack-developer", "mobile-developer"],
      terms: ["design-system", "accessibility", "hydration"],
      editorial: ["fix-out-of-order-search-results", "react-vs-vue-vs-angular", "ssr-vs-csr-vs-ssg", "frontend-developer-roadmap"],
    },
    seo: { title: "React explained: how it works and when to use it", keywords: ["what is React", "how React rendering works", "when to use React", "React derived state"] },
    ...reviewedOn("2026-12-24", "2027-06-24", "P0"),
    featured: true,
  },
  {
    slug: "nextjs",
    name: "Next.js",
    category: "frontend",
    kind: "React framework",
    summary: "Next.js is a framework for React that adds routing, server rendering, data loading and a production build, so one project can serve pages and handle requests.",
    overview: [
      "Next.js decides the things React leaves open. Folders become routes, components run on the server unless you say otherwise, and each page can be prepared at build time or rendered when someone asks for it.",
      "It is most useful when a site needs both content that search engines and slow devices can read straight away, and areas that behave like an application.",
    ],
    problem: "A React application that renders only in the browser sends an almost empty page and asks the visitor to wait for JavaScript. Fixing that by hand means building a server, a router, code splitting and a caching plan. Next.js supplies those pieces and the rules that connect them.",
    howItWorks: {
      intro: "In the App Router, each request passes through layers that decide how much work must happen now and how much was already done.",
      steps: [
        { title: "The URL matches a folder", text: "Files such as page, layout, loading and error inside the app folder define what is shown for a route." },
        { title: "Server components run", text: "They can read a database or a file directly. Their code never reaches the browser." },
        { title: "HTML is sent, often in parts", text: "Finished sections go first. Slow sections arrive later, behind a loading state you design." },
        { title: "Client components become interactive", text: "Only files marked `use client`, and what they import, send JavaScript to the browser." },
      ],
    },
    useCases: [
      "Content sites that also have accounts, search or a dashboard",
      "Shops and catalogues, where many pages change occasionally",
      "Small products that want the interface and server code in one repository",
    ],
    strengths: [
      "Static, server and client rendering can be mixed within one site",
      "Metadata, sitemaps, images and fonts have built-in support",
      "Less JavaScript reaches the browser when most components stay on the server",
    ],
    limitations: [
      "The line between server and client code takes time to learn",
      "Caching rules have changed between major versions, so older tutorials mislead",
      "Some features are simpler on particular hosts. Test your own host before you commit",
    ],
    useWhen: [
      "You have chosen React and need pages that load with their content",
      "A small team wants one codebase for interface and server",
      "Search visibility matters for a large part of the site",
    ],
    avoidWhen: [
      "The product is an internal tool behind a login. A client-side React app is simpler to host",
      "The site is only content and needs almost no interactivity. A static site generator does less and costs less to maintain",
    ],
    gettingStarted: [
      { title: "Create a project", text: "Accept the defaults, including TypeScript and the App Router.", command: "npx create-next-app@latest" },
      { title: "Build a page that reads data", text: "Fetch inside an async server component before reaching for an effect or an API route." },
      { title: "Check what is static", text: "The build output marks each route as static or dynamic. Look at it before every release.", command: "npm run build" },
    ],
    examples: [
      {
        id: "nextjs-dynamic-route",
        title: "A dynamic page with prepared routes and its own metadata",
        explanation: "`generateStaticParams` lists the pages to prepare at build time. `params` is a promise in current versions, so it is awaited. An unknown slug returns a real 404 instead of an empty page.",
        language: "tsx",
        code: String.raw`// app/guides/[slug]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getGuide, getGuides } from "@/lib/guides";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getGuides().map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = getGuide((await params).slug);
  if (!guide) return {};
  return {
    title: guide.title,
    description: guide.summary,
    alternates: { canonical: "/guides/" + guide.slug },
  };
}

export default async function GuidePage({ params }: Props) {
  const guide = getGuide((await params).slug);
  if (!guide) notFound();
  return <h1>{guide.title}</h1>;
}`,
        check: { status: "not-run", note: "Not run on its own: `@/lib/guides` stands in for your data. Darma's own guide pages use this pattern on Next.js 16." },
      },
    ],
    mistakes: [
      { mistake: "Adding `use client` at the top of a page", fix: "Everything that file imports then goes to the browser. Move the interactive part into its own small component and leave the page on the server." },
      { mistake: "Following caching advice written for an older version", fix: "Check the version at the top of the documentation page. The defaults have changed more than once." },
      { mistake: "Checking permissions only in the interface", fix: "Server functions and route handlers can be called directly. Check who is asking inside each one." },
    ],
    alternatives: [
      { name: "React with Vite", slug: "react", when: "The application sits behind a login and does not need pages rendered on a server." },
      { name: "Astro", when: "The site is mainly content with a few interactive parts." },
      { name: "React Router", when: "You want server rendering for React with an approach closer to web standards for forms and requests." },
    ],
    worksWith: ["react", "typescript", "nodejs", "postgresql", "tailwind-css"],
    checklist: [
      "Explain which components in a page run on the server",
      "Add a loading state and an error state to a route",
      "Give every indexable page its own title and description",
      "Read the build output and explain why each route is static or dynamic",
      "Check permissions inside a server function",
    ],
    faqs: [
      { question: "Do I need to know React before Next.js?", answer: "Yes. Learn components, props and state first. Otherwise it is hard to tell whether a problem comes from React or from the framework around it." },
      { question: "Can I host Next.js without Vercel?", answer: "Yes. It can run as a Node.js server or in a container, and a site with no server features can be exported as static files. Check the features you rely on against your host." },
      { question: "Is Next.js good for SEO?", answer: "It makes the technical parts easier: complete HTML, metadata and sitemaps. It does not make thin content useful, and no framework can promise rankings." },
    ],
    version: {
      checked: "Next.js 16.5",
      text: "Next.js 16 uses Turbopack by default for development and builds, renames the `middleware` file convention to `proxy`, and needs Node.js 20.9 or later. Its newer caching model, Cache Components, is a setting you turn on.",
      sourceUrl: "https://nextjs.org/docs/app/guides/upgrading/version-16",
    },
    references: [
      { name: "Next.js App Router documentation", url: "https://nextjs.org/docs/app", type: "official" },
      { name: "Next.js: caching", url: "https://nextjs.org/docs/app/getting-started/caching", type: "official" },
      { name: "Next.js: upgrading to version 16", url: "https://nextjs.org/docs/app/guides/upgrading/version-16", type: "official" },
    ],
    related: {
      tools: [
        { slug: "meta-tag-generator", why: "Draft titles, descriptions and social tags for a page" },
        { slug: "sitemap-xml-generator", why: "See what a valid sitemap contains before generating one in code" },
        { slug: "og-image-generator", why: "Design the image people see when a page is shared" },
      ],
      paths: ["full-stack-javascript"],
      careers: ["frontend-developer", "full-stack-developer"],
      terms: ["server-side-rendering", "static-site-generation", "hydration"],
      editorial: ["ssr-vs-csr-vs-ssg", "full-stack-javascript-roadmap", "choosing-a-stack-for-a-small-web-product"],
    },
    seo: { title: "Next.js explained: rendering, routing and trade-offs", keywords: ["what is Next.js", "Next.js vs React", "Next.js App Router", "when to use Next.js"] },
    ...reviewedOn("2026-12-24", "2027-03-24", "P0"),
    featured: false,
  },
  {
    slug: "tailwind-css",
    name: "Tailwind CSS",
    category: "frontend",
    kind: "Utility-first CSS",
    summary: "Tailwind CSS is a styling tool built from small, single-purpose classes. It scans your files and generates only the CSS those classes need.",
    overview: [
      "With Tailwind you style an element where it is written, by combining small single-purpose classes. You spend less time naming things and moving between files, and the values come from a shared scale.",
      "It is not a component library. It has no ready-made buttons or menus, and it does not replace knowing CSS. Each class is a short name for a CSS rule you still need to understand.",
    ],
    problem: "Stylesheets tend to grow in one direction. Nobody is sure whether an old rule is still used, so nobody deletes it, and one-off spacing and colour values build up. Utility classes live with the markup, so removing an element removes its styling too.",
    howItWorks: {
      intro: "Tailwind is a build step. The browser receives ordinary CSS and knows nothing about Tailwind.",
      steps: [
        { title: "You write class names", text: "Classes go in your HTML or components, with prefixes such as `md:` and `hover:` for conditions." },
        { title: "Tailwind scans files as text", text: "It looks for complete strings that match a class. It does not run your code." },
        { title: "Theme variables supply values", text: "Colours, spacing and fonts are defined as CSS variables in an `@theme` block." },
        { title: "Only used classes are written", text: "The output holds the rules you used and nothing else, so it stays small as a project grows." },
      ],
    },
    useCases: [
      "Component-based applications, where markup and styling already live together",
      "Prototypes that may become the real product",
      "Teams that want a shared spacing and colour scale",
    ],
    strengths: [
      "Deleting markup deletes its styling, so dead CSS does not build up",
      "Values come from a scale, which keeps spacing and colour consistent",
      "Responsive and state styles sit beside the thing they change",
    ],
    limitations: [
      "Long class lists make markup harder to scan",
      "Class names built from pieces of text are not found by the scanner",
      "It depends on recent browser features, which matters if your visitors use old devices",
    ],
    useWhen: [
      "You build with components, so repeated class lists live in one place",
      "Several people style the same product",
      "You already understand flexbox, grid and the cascade",
    ],
    avoidWhen: [
      "You must support browsers older than those Tailwind lists",
      "You edit HTML by hand across many separate pages, where one stylesheet is easier to change",
    ],
    gettingStarted: [
      { title: "Install it with your build tool", text: "For Vite, install the package and its plugin, then add the plugin to your Vite configuration.", command: "npm install tailwindcss @tailwindcss/vite" },
      { title: "Import it in your stylesheet", text: "Add `@import \"tailwindcss\";` to your main CSS file. No separate configuration file is needed to begin." },
      { title: "Define your own values", text: "Add brand colours and fonts in an `@theme` block, so people pick from your scale and not from arbitrary values." },
    ],
    examples: [
      {
        id: "tailwind-notice",
        title: "A notice that adapts to narrow screens and keyboard users",
        explanation: "The layout stacks by default and becomes a row from the `sm` breakpoint. The button has a visible focus outline and a minimum height of 44 pixels, which makes it easier to tap.",
        language: "html",
        code: String.raw`<div class="flex flex-col gap-4 rounded-lg border border-slate-300 bg-white p-4 text-slate-900 sm:flex-row sm:items-center sm:justify-between">
  <p>Your draft was saved on this device.</p>
  <button type="button" class="min-h-11 rounded-md bg-slate-900 px-4 font-semibold text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900">
    Continue editing
  </button>
</div>`,
        check: { status: "ran", note: "Compiled with Tailwind CSS 4.3. Every class in the example produced a rule." },
      },
    ],
    mistakes: [
      { mistake: "Building class names from parts, such as `bg-${color}-600`", fix: "The scanner looks for whole class names in your source. Map each option to a complete string, for example `{ danger: \"bg-red-600\" }`." },
      { mistake: "Treating the default colours as accessible", fix: "Any two colours can still fail contrast. Check each text and background pair, including hover, disabled and dark mode." },
      { mistake: "Repeating the same long class list in many files", fix: "Extract a component. If you cannot, define a small class in CSS. Copying the list brings back the problem Tailwind removes." },
    ],
    alternatives: [
      { name: "CSS Modules", when: "You prefer writing ordinary CSS and want class names kept local to one component." },
      { name: "Plain modern CSS", when: "The site is small. Nesting, variables, cascade layers and container queries now cover much of what needed a tool." },
    ],
    worksWith: ["react", "nextjs", "typescript"],
    checklist: [
      "Explain what CSS a class such as `gap-4` produces",
      "Build a layout that works at 320 pixels wide",
      "Define a brand colour in the theme and use it",
      "Check contrast for text, hover and focus states",
      "Extract a repeated class list into a component",
    ],
    faqs: [
      { question: "Do I need to know CSS to use Tailwind?", answer: "Yes. The class names are abbreviations of CSS properties. Without CSS you can copy examples, but you will struggle to fix a layout that goes wrong." },
      { question: "Is Tailwind the same as inline styles?", answer: "No. Inline styles cannot respond to screen size, hover or focus, and accept any value. Tailwind classes can do all three and draw from a limited scale." },
    ],
    version: {
      checked: "Tailwind CSS 4.3",
      text: "Version 4 moved configuration from a JavaScript file into CSS and relies on modern browsers: Safari 16.4, Chrome 111 and Firefox 128 or later. It is not designed to be combined with Sass or Less.",
      sourceUrl: "https://tailwindcss.com/docs/compatibility",
    },
    references: [
      { name: "Tailwind CSS: installation", url: "https://tailwindcss.com/docs/installation/using-vite", type: "official" },
      { name: "Tailwind CSS: theme variables", url: "https://tailwindcss.com/docs/theme", type: "official" },
      { name: "Tailwind CSS: detecting classes", url: "https://tailwindcss.com/docs/detecting-classes-in-source-files", type: "official" },
      { name: "Tailwind CSS: compatibility", url: "https://tailwindcss.com/docs/compatibility", type: "official" },
    ],
    related: {
      tools: [
        { slug: "contrast-checker", why: "Check a text and background pair against WCAG before adding it to your theme" },
        { slug: "css-clamp-generator", why: "Create fluid type and spacing values to use as theme variables" },
        { slug: "color-shades", why: "Build a range of shades from one brand colour" },
      ],
      paths: ["web-foundations", "frontend-javascript"],
      careers: ["frontend-developer", "product-designer"],
      terms: ["design-system", "accessibility"],
      editorial: ["design-tokens-explained", "css-grid-vs-flexbox", "frontend-developer-roadmap"],
    },
    seo: { title: "Tailwind CSS explained: benefits, limits, mistakes", keywords: ["what is Tailwind CSS", "Tailwind vs CSS", "Tailwind dynamic class names", "Tailwind browser support"] },
    ...reviewedOn("2026-12-24", "2027-06-24", "P1"),
    featured: false,
  },
  {
    slug: "nodejs",
    name: "Node.js",
    category: "backend",
    kind: "JavaScript runtime",
    summary: "Node.js runs JavaScript outside the browser. It is widely used for web servers, command-line tools and the build tools behind frontend projects.",
    overview: [
      "Node.js combines the V8 JavaScript engine with libraries for files, networks and processes. It lets one language cover the browser, the server and the scripts in between.",
      "Its design suits programs that spend most of their time waiting: for a database, another service or a disk. While one request waits, others continue on the same thread.",
    ],
    problem: "A web server handles many connections, and most of them are idle at any moment. Giving each one its own thread uses memory for little work. Node.js keeps a single thread for your code and asks the system to report back when something is ready.",
    howItWorks: {
      intro: "The event loop decides which piece of your code runs next. Only one piece runs at a time, so a slow function delays everyone.",
      steps: [
        { title: "Your code starts work", text: "It asks for a file, a query or a network call and gives a promise or callback for later." },
        { title: "The system waits", text: "The operating system or a small pool of background threads handles the operation. Your thread is free." },
        { title: "The loop picks up results", text: "Finished operations join a queue, and the event loop runs the code that was waiting for them." },
        { title: "Your code continues", text: "It runs until it finishes or waits again. Nothing else in the process runs in the meantime." },
      ],
    },
    useCases: [
      "HTTP APIs that mostly read and write a database",
      "Real-time features such as chat and live updates",
      "Command-line tools and automation in JavaScript projects",
      "Rendering React or Vue pages on a server",
    ],
    strengths: [
      "One language and one package manager across browser and server",
      "Handles many waiting connections with little memory",
      "Now includes a test runner, a watch mode and direct execution of TypeScript",
    ],
    limitations: [
      "Heavy calculation blocks every other request in the process",
      "Projects often pull in many small packages, each one a supply chain risk to manage",
      "An unhandled error can end the whole process",
    ],
    useWhen: [
      "The team already works in JavaScript or TypeScript",
      "The service mostly waits on databases and other APIs",
      "You want to share validation or types between browser and server",
    ],
    avoidWhen: [
      "The main work is CPU-heavy, such as video processing. Use worker threads, a queue or another language",
      "Your team is strong in another backend stack that already meets the need",
    ],
    gettingStarted: [
      { title: "Install a long-term support version", text: "Production applications should use an Active LTS or Maintenance LTS release. Check what you have with the command below.", command: "node --version" },
      { title: "Run a file as you edit it", text: "Watch mode restarts the program when a file changes.", command: "node --watch server.js" },
      { title: "Run your tests", text: "The built-in runner finds test files with no extra package.", command: "node --test" },
    ],
    examples: [
      {
        id: "nodejs-http-server",
        title: "A small JSON API with no dependencies",
        explanation: "The route answers a health check, unknown paths get a proper 404, and the server stops accepting connections cleanly when asked to shut down. Hosting platforms usually send SIGTERM before replacing a running copy.",
        language: "javascript",
        code: String.raw`import { createServer } from "node:http";

const server = createServer((request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  const send = (status, body) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(body));
  };

  if (request.method === "GET" && pathname === "/health") {
    return send(200, { status: "ok" });
  }
  return send(404, { title: "Not found", status: 404 });
});

server.listen(3000, () => console.log("Listening on http://localhost:3000"));

process.on("SIGTERM", () => server.close(() => process.exit(0)));`,
        check: { status: "ran", note: "Run on Node.js 24. Both responses were checked. Shutdown on SIGTERM was not tested." },
      },
    ],
    mistakes: [
      { mistake: "Using synchronous file or crypto functions inside a request", fix: "Functions ending in `Sync` stop the event loop, so every visitor waits. Use the promise versions. Synchronous calls are fine at start-up and in scripts." },
      { mistake: "Awaiting independent calls one after another", fix: "Start them together and wait for all of them with `Promise.all`. Keep the sequence only when one call needs the result of another." },
      { mistake: "Committing a `.env` file that contains secrets", fix: "Ignore the file in Git, commit an example with empty values, and set real values in the hosting platform. If a secret was committed, replace it, because history keeps the old one." },
    ],
    alternatives: [
      { name: "Python", slug: "python", when: "The service sits close to data analysis or machine learning code." },
      { name: "Go", when: "You want simple use of several processor cores and one compiled file to deploy." },
      { name: "Deno or Bun", when: "You want a JavaScript runtime with more tooling built in, and you have checked your packages and host support it." },
    ],
    worksWith: ["typescript", "postgresql", "redis", "rest", "docker", "sqlite"],
    checklist: [
      "Explain what blocks the event loop",
      "Build an endpoint that validates its input",
      "Return consistent error responses with the right status code",
      "Write a test with the built-in runner",
      "Shut the server down without dropping requests",
    ],
    faqs: [
      { question: "Is Node.js single-threaded?", answer: "Your JavaScript runs on one thread, but Node.js uses the operating system and a background pool for much of the waiting work. You can start worker threads for heavy calculation." },
      { question: "Do I need Express?", answer: "No, although a framework saves time once you have more than a few routes. Building one small server without a framework first makes it clear what the framework does for you." },
      { question: "Which Node.js version should I use in production?", answer: "Use an Active LTS or Maintenance LTS version. The releases page shows the status and end date of each one." },
    ],
    version: {
      checked: "Node.js 26 LTS",
      text: "Versions 24 and 26 are both long-term support releases. From version 27 there will be one major release a year, and every major version will reach long-term support.",
      sourceUrl: "https://nodejs.org/en/about/previous-releases",
    },
    references: [
      { name: "Learn Node.js", url: "https://nodejs.org/learn", type: "official" },
      { name: "Node.js releases", url: "https://nodejs.org/en/about/previous-releases", type: "official" },
      { name: "Node.js HTTP module", url: "https://nodejs.org/api/http.html", type: "official" },
      { name: "Node.js test runner", url: "https://nodejs.org/api/test.html", type: "official" },
    ],
    related: {
      tools: [
        { slug: "jwt-decoder", why: "Read the contents of a test token while debugging. Never paste a live one" },
        { slug: "uuid-generator", why: "Create sample identifiers for test data" },
        { slug: "timestamp-converter", why: "Turn a log timestamp into a readable date" },
      ],
      paths: ["full-stack-javascript"],
      careers: ["backend-developer", "full-stack-developer"],
      terms: ["backend-service", "api", "observability"],
      editorial: ["full-stack-javascript-roadmap", "choosing-a-stack-for-a-small-web-product"],
    },
    seo: { title: "Node.js explained: the event loop, uses and limits", keywords: ["what is Node.js", "Node.js event loop explained", "is Node.js single threaded", "when to use Node.js"] },
    ...reviewedOn("2026-12-24", "2027-06-24", "P0"),
    featured: true,
  },
];
