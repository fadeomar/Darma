const NS = "http://www.w3.org/2000/svg";
const XLINK = "http://www.w3.org/1999/xlink";
export const MAX_SVG_BYTES = 512 * 1024;
const elements = new Set(("svg g defs symbol use path rect circle ellipse line polyline polygon title desc text tspan textPath " +
  "linearGradient radialGradient stop pattern clipPath mask filter feBlend feColorMatrix feComponentTransfer " +
  "feComposite feConvolveMatrix feDiffuseLighting feDisplacementMap feDistantLight feDropShadow feFlood " +
  "feFuncA feFuncB feFuncG feFuncR feGaussianBlur feMerge feMergeNode feMorphology feOffset fePointLight " +
  "feSpecularLighting feSpotLight feTile feTurbulence marker").split(" "));
const reusable = new Set("path rect circle ellipse line polyline polygon g symbol".split(" "));
const presentation = new Set(("fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin " +
  "stroke-miterlimit stroke-dasharray stroke-dashoffset opacity color stop-color stop-opacity flood-color flood-opacity " +
  "lighting-color color-interpolation color-interpolation-filters clip-path clip-rule mask filter marker-start marker-mid " +
  "marker-end paint-order vector-effect shape-rendering text-rendering font-family font-size font-style font-weight " +
  "font-variant text-anchor dominant-baseline alignment-baseline baseline-shift letter-spacing word-spacing display " +
  "visibility overflow direction unicode-bidi mask-type mix-blend-mode isolation transform-origin").split(" "));
const attributes = new Set(("id class role version baseProfile focusable tabindex viewBox preserveAspectRatio x y x1 x2 y1 y2 cx cy r rx ry " +
  "width height d points pathLength transform gradientUnits gradientTransform spreadMethod fx fy fr offset " +
  "patternUnits patternContentUnits patternTransform clipPathUnits maskUnits maskContentUnits filterUnits primitiveUnits " +
  "in in2 result type values operator mode k1 k2 k3 k4 stdDeviation dx dy radius scale xChannelSelector yChannelSelector " +
  "amplitude exponent intercept slope tableValues order kernelMatrix divisor bias targetX targetY edgeMode kernelUnitLength " +
  "preserveAlpha baseFrequency numOctaves seed stitchTiles surfaceScale diffuseConstant specularConstant specularExponent " +
  "limitingConeAngle azimuth elevation z pointsAtX pointsAtY pointsAtZ markerUnits markerWidth markerHeight refX refY " +
  "orient rotate textLength lengthAdjust startOffset method spacing").split(" "));
// Data that drawing apps save for themselves. It never affects how the artwork looks.
const editorNamespace = /^(?:https?:\/\/(?:www\.inkscape\.org\/namespaces\/|sodipodi\.sourceforge\.net\/|www\.bohemiancoding\.com\/sketch\/|ns\.adobe\.com\/|www\.serif\.com\/|vectornator\.io)|http:\/\/www\.w3\.org\/2000\/xmlns\/)/;
const fragment = /^#[A-Za-z_][\w.:-]*$/;
const reference = /url\(\s*(?:"(#[A-Za-z_][\w.:-]*)"|'(#[A-Za-z_][\w.:-]*)'|(#[A-Za-z_][\w.:-]*))\s*\)/gi;
const presentationReference = new Set(["fill", "stroke", "clip-path", "mask", "filter", "marker-start", "marker-mid", "marker-end"]);

function checkPresentation(name: string, value: string) {
  const remainder = presentationReference.has(name) ? value.replace(reference, "") : value;
  if (/[\\@;]/.test(remainder) || /\b(?:url|image|image-set|var|attr|paint)\s*\(/i.test(remainder)
    || /(?:https?:|data:|javascript:|\/\/)/i.test(remainder)) {
    throw new Error(`Only local #id references are supported in ${name}.`);
  }
}

function checkStyle(value: string) {
  for (const declaration of value.split(";")) {
    if (!declaration.trim()) continue;
    const colon = declaration.indexOf(":");
    const name = declaration.slice(0, colon).trim().toLowerCase();
    if (colon < 0 || !presentation.has(name)) throw new Error("Inline styles must use supported SVG presentation properties.");
    checkPresentation(name, declaration.slice(colon + 1).trim());
  }
}

export function validateStaticSvg(input: string) {
  if (!input.trim()) throw new Error("Paste SVG code or open an SVG file.");
  if (new TextEncoder().encode(input).length > MAX_SVG_BYTES) throw new Error("Use an SVG up to 512 KB.");
  if (/<\s*!\s*(?:DOCTYPE|ENTITY)\b/i.test(input) || /<\?(?!xml\s)/i.test(input)) {
    throw new Error("Document types, entities and processing instructions are unsupported.");
  }
  const doc = new DOMParser().parseFromString(input, "image/svg+xml");
  const root = doc.documentElement;
  if (root.localName !== "svg" || (root.namespaceURI !== NS && root.namespaceURI !== null) || doc.getElementsByTagName("parsererror").length) {
    throw new Error("Enter a well-formed SVG document with an <svg> root.");
  }
  // Metadata has no effect on the preview. Remove its subtree before checking the artwork.
  for (const metadata of Array.from(root.getElementsByTagNameNS("*", "metadata"))) metadata.remove();
  for (const node of Array.from(root.getElementsByTagName("*"))) {
    if (node.namespaceURI !== root.namespaceURI && editorNamespace.test(node.namespaceURI ?? "")) node.remove();
  }
  const ids = new Map<string, Element>();
  const uses: { node: Element; id: string }[] = [];
  const stack: { node: Element; depth: number }[] = [{ node: root, depth: 0 }];
  let count = 0;
  while (stack.length) {
    const { node, depth } = stack.pop()!;
    if (++count > 5000 || depth > 64) throw new Error("This SVG is too deeply nested or has more than 5,000 elements.");
    if (node.namespaceURI !== root.namespaceURI || !elements.has(node.localName)) {
      throw new Error(`Unsupported SVG element: <${node.localName}>. Use static vector artwork.`);
    }
    for (const attribute of Array.from(node.attributes)) {
      const { name, value, namespaceURI } = attribute;
      if (name === "xmlns" && value === NS || name === "xmlns:xlink" && value === XLINK || ["xml:lang","xml:space"].includes(name)) continue;
      if ((name === "href" && namespaceURI === null) || (attribute.localName === "href" && namespaceURI === XLINK)) {
        if (!fragment.test(value)) throw new Error("Links and resources must be local #id references.");
        if (node.localName === "use") uses.push({ node, id: value.slice(1) });
        continue;
      }
      if (namespaceURI !== null && editorNamespace.test(namespaceURI)) {
        // The serializer writes back any namespace declaration that is still needed.
        node.removeAttributeNode(attribute);
        continue;
      }
      if (namespaceURI !== null) throw new Error(`Unsupported SVG attribute: ${name}.`);
      if (name === "style") checkStyle(value);
      else if (presentation.has(name)) checkPresentation(name, value);
      else if (!attributes.has(name) && !/^aria-[a-z-]+$/.test(name)) {
        if (/^data-[\w-]+$/.test(name)) node.removeAttribute(name);
        else throw new Error(`Unsupported SVG attribute: ${name}.`);
      }
      if (name === "id") {
        if (ids.has(value)) throw new Error("SVG IDs must be unique.");
        ids.set(value, node);
      }
    }
    for (const child of Array.from(node.children)) stack.push({ node: child, depth: depth + 1 });
  }
  let reused = 0;
  for (const { node, id } of uses) {
    const target = ids.get(id);
    if (!target || !reusable.has(target.localName) || target.contains(node) || target.getElementsByTagNameNS("*", "use").length) {
      throw new Error("Use references must point to a local shape or group without nested uses.");
    }
    reused += 1 + target.getElementsByTagName("*").length;
    if (reused > 12000) throw new Error("This SVG expands to too many referenced elements.");
  }
  if (!root.namespaceURI) root.setAttribute("xmlns", NS);
  return new XMLSerializer().serializeToString(root);
}
