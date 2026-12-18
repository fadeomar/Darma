import assert from "node:assert/strict";

export default {
  "body-mass-index-calculator": async (frame) => {
    await frame.locator("#height").fill("175");
    await frame.locator("#weight").fill("70");
    await frame.getByRole("button", { name: "Calculate BMI" }).click();
    assert.equal(await frame.locator("#result").innerText(), "BMI 22.9");
  },
  "fixed-loan-payment-planner": async (frame) => {
    await frame.locator("#apr").fill("0");
    await frame.getByRole("button", { name: "Estimate payment" }).click();
    assert.match(await frame.locator("#result").innerText(), /\$333\.33 \/ month · Total interest \$0\.00/);
  },
  "tip-and-split-calculator": async (frame) => {
    await frame.locator("#bill").fill("10");
    await frame.locator("#tip").fill("0");
    await frame.getByRole("button", { name: "Split bill" }).click();
    assert.match(await frame.locator("#result").innerText(), /1 pay \$3\.34; 2 pay \$3\.33/);
  },
  "three-lane-kanban-board": async (frame) => {
    await frame.getByLabel("Task", { exact: true }).fill("Review design");
    await frame.getByRole("button", { name: "Add task" }).click();
    await frame.getByRole("button", { name: "Move to Doing" }).click();
    assert.match(await frame.getByRole("status").innerText(), /moved to Doing/);
  },
  "daily-water-goal-tracker": async (frame, page, width) => {
    const add = frame.getByRole("button", { name: "Add a glass" });
    if (width === 375) await add.tap();
    else await add.click();
    assert.match(await frame.locator("#result").innerText(), /1 \/ 8 glasses/);
    await page.reload();
    await frame.getByRole("button", { name: "Remove a glass" }).click();
    assert.match(await frame.locator("#result").innerText(), /0 \/ 8 glasses/);
  },
  "focus-cycle-pomodoro": async (frame, page) => {
    await page.clock.install();
    await frame.getByRole("button", { name: "Break" }).click();
    await frame.getByRole("button", { name: "Start" }).click();
    await page.clock.fastForward(2000);
    await frame.getByRole("button", { name: "Pause" }).click();
    assert.match(await frame.locator("#time").innerText(), /^4:5[678]$/);
  },
  "notebook-quick-notes": async (frame) => {
    await frame.getByRole("button", { name: "New note" }).click();
    await frame.getByRole("textbox", { name: "Title", exact: true }).fill("Ideas");
    await frame.getByLabel("Note", { exact: true }).fill("Local draft");
    await frame.getByRole("button", { name: "New note" }).click();
    await frame.locator("#notes").selectOption({ label: "Ideas" });
    assert.equal(await frame.getByLabel("Note", { exact: true }).inputValue(), "Local draft");
  },
  "monthly-date-picker-calendar": async (frame) => {
    const before = await frame.locator("#month").innerText();
    await frame.getByRole("button", { name: "Next month" }).click();
    assert.notEqual(await frame.locator("#month").innerText(), before);
    const first = frame.locator("#days button").first();
    await first.click();
    assert.equal(await frame.locator("#result").innerText(), await first.getAttribute("aria-label"));
  },
  "flip-deck-flashcards": async (frame) => {
    await frame.getByRole("button", { name: "Reveal answer" }).click();
    assert.match(await frame.locator("#answer").innerText(), /figcaption/);
    await frame.getByRole("button", { name: "Next", exact: true }).click();
    assert.match(await frame.locator("#position").innerText(), /Card 2 of 3/);
  },
  "typing-sprint-speed-test": async (frame, page) => {
    await page.clock.install();
    await frame.getByRole("button", { name: "Start sprint" }).click();
    const text = frame.getByLabel("Type the word");
    await text.fill(await frame.locator("#word").innerText());
    await text.press("Enter");
    assert.equal(await frame.locator("#result").innerText(), "1 correct of 1");
    await page.clock.fastForward(31000);
    assert.equal(await frame.locator("#result").innerText(), "2 WPM · 100% accuracy");
  },
};
