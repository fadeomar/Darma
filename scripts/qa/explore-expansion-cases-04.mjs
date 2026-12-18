import assert from "node:assert/strict";

export default {
  "interactive-weekly-bar-chart": async (frame) => {
    await frame.getByLabel("Mon", { exact: true }).fill("80");
    assert.equal(await frame.locator("#summary").innerText(), "Weekly total: 321");
  },
  "category-expense-dashboard": async (frame) => {
    await frame.locator("#month").selectOption("dec");
    assert.match(await frame.locator("#result").innerText(), /\$455/);
    assert.equal(await frame.getByRole("progressbar").count(), 4);
  },
  "milestone-progress-dashboard": async (frame) => {
    await frame.getByLabel("Brief", { exact: true }).check();
    assert.equal(await frame.locator("#total").innerText(), "1 of 9 milestones complete");
  },
  "interactive-pricing-comparison": async (frame) => {
    await frame.getByLabel("Billing period").selectOption("annual");
    await frame.getByRole("button", { name: "Choose Team" }).click();
    assert.match(await frame.locator("#result").innerText(), /\$180 \/ year/);
  },
  "multi-step-workshop-form": async (frame) => {
    await frame.getByRole("button", { name: "Continue" }).click();
    assert.match(await frame.locator("#step").innerText(), /Step 1/);
    await frame.getByLabel("Name", { exact: true }).fill("Sam");
    await frame.getByRole("button", { name: "Continue" }).click();
    await frame.getByLabel("Workshop").selectOption("CSS Layout");
    await frame.getByRole("button", { name: "Continue" }).click();
    await frame.getByRole("button", { name: "Finish demo" }).click();
    assert.equal(await frame.locator("#done").innerText(), "Demo complete: Sam · CSS Layout");
  },
  "geometric-art-gallery": async (frame) => {
    await frame.getByRole("button", { name: "Previous image" }).click();
    assert.match(await frame.locator("#caption").innerText(), /Green forest layers · 3 \/ 3/);
    await frame.getByRole("button", { name: "Next image" }).press("ArrowRight");
    assert.match(await frame.locator("#caption").innerText(), /Sunset over hills · 1 \/ 3/);
  },
  "harmony-color-palette-generator": async (frame) => {
    const colors = await frame.locator("#palette code").allInnerTexts();
    await frame.getByRole("button", { name: "Rotate hue" }).click();
    assert.equal(await frame.locator("#value").innerText(), "242°");
    assert.notDeepEqual(await frame.locator("#palette code").allInnerTexts(), colors);
  },
  "css-gradient-workbench": async (frame) => {
    await frame.getByRole("button", { name: "Swap colors" }).click();
    assert.equal(await frame.getByLabel("Generated CSS").inputValue(), "background: linear-gradient(120deg, #f0a86b, #482782);");
  },
  "eight-bit-pixel-editor": async (frame, page, width) => {
    const pixel = frame.getByRole("button", { name: "Row 1, column 1, empty" });
    if (width === 375) await pixel.tap();
    else await pixel.click();
    await frame.getByRole("button", { name: "Row 1, column 1, #5a3ca5" }).waitFor();
    const [png] = await Promise.all([
      page.waitForEvent("download"),
      frame.getByRole("button", { name: "Download PNG" }).click(),
    ]);
    assert.equal(png.suggestedFilename(), "pixel-art.png");
    await frame.getByRole("button", { name: "Eraser" }).click();
    await frame.getByRole("button", { name: "Row 1, column 1, #5a3ca5" }).click();
    await pixel.waitFor();
  },
  "visual-design-quiz": async (frame) => {
    await frame.getByLabel("Increase contrast with its background").check();
    await frame.getByRole("button", { name: "Check answer" }).click();
    assert.match(await frame.locator("#feedback").innerText(), /^Correct\./);
    await frame.getByRole("button", { name: "Next question" }).click();
    assert.match(await frame.locator("#progress").innerText(), /Question 2 of 4/);
  },
};
