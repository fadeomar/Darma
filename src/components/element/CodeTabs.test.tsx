import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CodeTabs from "./CodeTabs";

const noop = () => {};
const markup = renderToStaticMarkup(
  <CodeTabs htmlCode={'<b class="petal">Flower</b>'} cssCode=".petal { color: pink; }" jsCode="bloom();" setHtmlCode={noop} setCssCode={noop} setJsCode={noop} />,
);

describe("CodeTabs before any script runs", () => {
  it("contains the code of all three languages as text", () => {
    expect(markup).toContain("&lt;b class=&quot;petal&quot;&gt;Flower&lt;/b&gt;");
    expect(markup).toContain(".petal { color: pink; }");
    expect(markup).toContain("bloom();");
    expect(markup).not.toContain("Loading...");
  });

  it("shows one language at a time and says which is open", () => {
    expect(markup.match(/ hidden=""/g)).toHaveLength(2);
    expect(markup.match(/aria-pressed="true"/g)).toHaveLength(1);
  });
});
