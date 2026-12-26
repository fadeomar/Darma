export type ExampleId = "hello" | "article" | "card" | "form" | "svg" | "button";
export type HtmlExample = { id: ExampleId; title: string; description: string; html: string };

/** Sent by the "Try example" buttons further down the page. */
export const TRY_EXAMPLE_EVENT = "darma:html-viewer:example";

export const HTML_EXAMPLES: HtmlExample[] = [
  {
    id: "hello",
    title: "Hello World",
    description: "The smallest useful page",
    html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>My first page</title>
</head>
<body>
  <h1>Hello World!</h1>
  <p>This is a paragraph. Change these words and watch the preview.</p>
  <ul>
    <li>A list item</li>
    <li>Another list item</li>
  </ul>
</body>
</html>
`,
  },
  {
    id: "article",
    title: "Simple article",
    description: "Headings, a quote and a table",
    html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Growing herbs on a windowsill</title>
  <style>
    body { max-width: 38rem; margin: 2rem auto; padding: 0 1rem; font: 1.05rem/1.7 Georgia, serif; color: #26302a; background: #fff; }
    h1 { line-height: 1.2; }
    h2 { margin-top: 2rem; }
    blockquote { margin: 1.5rem 0; padding-left: 1rem; border-left: 4px solid #3f7d58; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 0.5rem; border-bottom: 1px solid #c8d3cb; text-align: left; }
  </style>
</head>
<body>
  <article>
    <h1>Growing herbs on a windowsill</h1>
    <p>You do not need a garden to grow <strong>fresh herbs</strong>. A bright window and a few small pots are enough.</p>
    <blockquote>Water a little and often, and let the soil tell you when.</blockquote>
    <h2>Where to put them</h2>
    <p>Most herbs like <em>four to six hours</em> of light a day.</p>
    <table>
      <thead>
        <tr><th scope="col">Herb</th><th scope="col">Light</th><th scope="col">Water</th></tr>
      </thead>
      <tbody>
        <tr><td>Basil</td><td>Full sun</td><td>Often</td></tr>
        <tr><td>Mint</td><td>Some shade</td><td>Often</td></tr>
        <tr><td>Thyme</td><td>Full sun</td><td>Now and then</td></tr>
      </tbody>
    </table>
  </article>
</body>
</html>
`,
  },
  {
    id: "card",
    title: "Product card",
    description: "HTML styled with CSS",
    html: `<!-- A fragment: no html or body tags needed -->
<style>
  body { margin: 0; padding: 2rem 1rem; background: #eef1f6; font-family: system-ui, sans-serif; }
  .card { max-width: 20rem; margin: auto; overflow: hidden; border-radius: 1rem; background: #fff; color: #1d2433; box-shadow: 0 10px 30px rgb(29 36 51 / 15%); }
  .picture { height: 10rem; background: linear-gradient(135deg, #f7b267, #d1495b); }
  .content { padding: 1.25rem; }
  .content h2 { margin: 0; }
  .price { font-size: 1.4rem; font-weight: 700; }
  .buy { width: 100%; padding: 0.8rem; border: 0; border-radius: 0.6rem; background: #1f4e8c; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
  .buy:hover, .buy:focus-visible { background: #163a69; }
</style>

<article class="card">
  <div class="picture"></div>
  <div class="content">
    <h2>Clay table lamp</h2>
    <p>Handmade, with a warm light for reading corners.</p>
    <p class="price">£48</p>
    <button class="buy" type="button">Add to basket</button>
  </div>
</article>
`,
  },
  {
    id: "form",
    title: "Contact form",
    description: "Labels and fields. Nothing is sent",
    html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Contact form</title>
  <style>
    body { margin: 0; padding: 1.5rem 1rem; background: #fff; color: #22262b; font-family: system-ui, sans-serif; }
    form { display: grid; gap: 1rem; max-width: 26rem; margin: auto; }
    label { display: grid; gap: 0.35rem; font-weight: 600; }
    input, select, textarea { box-sizing: border-box; width: 100%; padding: 0.7rem; border: 1px solid #6c757d; border-radius: 0.4rem; font: inherit; }
    button { padding: 0.8rem; border: 0; border-radius: 0.4rem; background: #2f5d50; color: #fff; font: inherit; font-weight: 600; }
  </style>
</head>
<body>
  <form>
    <h1>Get in touch</h1>
    <p>This is a demonstration. The form does not send anything.</p>
    <label>Name <input name="name" autocomplete="off"></label>
    <label>Subject
      <select name="subject">
        <option>A question</option>
        <option>Some feedback</option>
      </select>
    </label>
    <label>Message <textarea name="message" rows="4"></textarea></label>
    <button type="button">Send message</button>
  </form>
</body>
</html>
`,
  },
  {
    id: "svg",
    title: "SVG picture",
    description: "A drawing made of code",
    html: `<figure style="max-width: 30rem; margin: 1rem auto; font-family: system-ui, sans-serif; text-align: center">
  <svg viewBox="0 0 320 200" role="img" aria-label="A sailing boat at sunset" style="width: 100%; border-radius: 12px">
    <rect width="320" height="200" fill="#ffd9a0"/>
    <circle cx="230" cy="110" r="34" fill="#f2704f"/>
    <rect y="125" width="320" height="75" fill="#2b6777"/>
    <path d="M110 130h80l-14 22h-52z" fill="#5b3a29"/>
    <path d="M148 52v74h-34z" fill="#fff"/>
    <path d="M153 40v86h38z" fill="#fdf3e3"/>
    <path d="M0 165q20-8 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0" fill="none" stroke="#9fd3d8" stroke-width="3"/>
  </svg>
  <figcaption>Try changing a fill colour in the code.</figcaption>
</figure>
`,
  },
  {
    id: "button",
    title: "Interactive button",
    description: "Needs JavaScript turned on",
    html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Click counter</title>
  <style>
    body { display: grid; place-content: center; gap: 1rem; min-height: 90vh; margin: 0; background: #fff; color: #202124; font-family: system-ui, sans-serif; text-align: center; }
    button { padding: 1rem 1.5rem; border: 0; border-radius: 999px; background: #5b3fa8; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <p id="result" role="status">You have not clicked yet.</p>
  <button id="counter" type="button">Click me</button>

  <script>
    let clicks = 0;
    const result = document.getElementById("result");

    document.getElementById("counter").addEventListener("click", () => {
      clicks += 1;
      result.textContent = clicks === 1 ? "You clicked once." : "You clicked " + clicks + " times.";
    });
  </script>
</body>
</html>
`,
  },
];

export const getExample = (id: unknown) => HTML_EXAMPLES.find((example) => example.id === id);
