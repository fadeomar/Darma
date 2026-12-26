import Link from "next/link";

export default function Article() {
  return (
    <article className="prose prose-slate max-w-none dark:prose-invert">
      <h2>Eight effects, one place</h2>
      <p>Choose an effect, change its values and copy the CSS. It all happens on your device, and the code has no libraries or image files to load.</p>
      <h2>Which effect should I use?</h2>
      <ul>
        <li><strong>Border and Box</strong> separate one piece of content from the rest. Use a border when the edge matters, and a shadow only as decoration.</li>
        <li><strong>Circle</strong> suits a step number, an initial or a small picture.</li>
        <li><strong>Transition</strong> shows that something can be used. The code covers keyboard focus as well as pointing.</li>
        <li><strong>Text</strong> is for one short heading, not for paragraphs.</li>
        <li><strong>Mesh gradient, Noise and Moving wave</strong> are backgrounds. Put them behind plain areas, or place text on a solid panel.</li>
      </ul>
      <h2>How the noise works</h2>
      <p>A dot pattern repeats exactly, so it is not noise. This tool uses an SVG filter called <code>feTurbulence</code>, which draws random-looking grain in the browser. The tile joins up at its edges, so you do not see a grid.</p>
      <h2>How the mesh gradient works</h2>
      <p>CSS has no real mesh gradient. Four soft radial gradients on top of each other give a similar look. Move the points apart for a calm result, and closer together for a stronger one.</p>
      <h2>Motion, contrast and forced colours</h2>
      <p>The transition and the wave respect the reduced motion setting. The gradient text goes back to a plain colour when someone uses forced colours. Contrast is still up to you, so test your colours with the <Link href="/tools/contrast-checker">contrast checker</Link>.</p>
      <h2>When another tool fits better</h2>
      <p>For layered shadows use the <Link href="/tools/box-shadows-generator">box shadow generator</Link>. For uneven corners and blobs use the <Link href="/tools/border-radius-generator">border radius generator</Link>. For linear, radial and conic gradients use the <Link href="/tools/css-gradient-generator">gradient generator</Link>.</p>
    </article>
  );
}
