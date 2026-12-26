# BMI Calculator

Adult BMI from height and weight. Everything runs in the browser.

## Files

- `bmi.ts`: formulas, CDC categories, conversions and display formatting.
- `measurements.ts`: form state, number parsing, limits and validation.
- `report.ts`: when adult categories apply, result wording, exports and file import.
- `history.ts`: results saved in `localStorage`, on request only.
- `sources.ts`: the public guidance the page cites.
- `bmi.css` and `tones.tsx`: category colours and icons, for light and dark themes.
- `Illustrations.tsx` and `MeasuringHelp.tsx`: original drawings and steps for measuring height and waist.
- `BmiCalculator.tsx` and the other components: the interface.
- `scripts/qa/bmi-calculator.mjs` (`npm run qa:bmi`): browser checks in Chromium, Firefox and WebKit.

## Rules worth knowing before you change something

**Precision.** The category always comes from the full-precision BMI. One decimal is shown, or two (cut, not rounded) when one decimal would suggest the next category: 24.96 is not shown as 25.0, and 24.999 is shown as 24.99. The reference weight range is rounded inwards, so both printed ends are inside the healthy weight category.

**Units.** Pounds and inches are converted with exact SI factors, not 703. Each edit stores one exact value and mirrors it as text into the other system. Switching units only changes which text is visible, so it cannot drift.

**Who it applies to.** CDC adult categories start at age 20. The NHS starts at 18. This tool follows CDC throughout. Under 20 or in pregnancy, the category, scale, reference range, waist-to-height ratio and weight comparison are all withheld, on screen and in every export. If age is blank, the result and every export say that 20 or over is assumed, not checked. `resultLimits` and `explanations` in `report.ts` are the only source of this wording, so the page, summary, print and files cannot disagree.

**Waist-to-height.** Only the NHS and NICE "less than half your height" guide is used, and only when BMI is below 35. The NHS page says "over 35" and NICE says "below 35", which differ at exactly 35. We use the stricter reading, so at 35 or above the ratio is labelled as arithmetic only. NICE also publishes finer bands (0.4, 0.5, 0.6), which are left out to keep the result simple.

**Limits.** Height 50 to 300 cm, weight 10 to 700 kg, waist 20 to 400 cm, age 1 to 120. These catch slips and unit mix-ups. They are not a view on what is typical.

**Explicit calculation.** There is a button, not a live result, because half-typed numbers give alarming values. Any edit replaces the old result with "Result needs updating". The example is shown as a result only and never fills the form.

**Colour.** Category colours are calm and separate from the site's error and success colours. Icons show position against the reference range, not good or bad. Colour is never the only signal.

**Privacy.** Inputs have no `name`, so an early form submission cannot put them in the URL. Age, pregnancy and muscle answers are never written to storage. Results without an adult category cannot be saved.

## Stored formats

The storage key `darma:bmi-calculator:v1:history` and the file schema `darma.bmi-screening` version 1 are unchanged since the first release. Category keys stay `underweight`, `normal`, `overweight` and `obese` in files. In the file, `targetWeightKg` is the comparison weight and `athlete` is the muscle answer. `scope` was added later and says whether adult age was entered or assumed. The CSV gained `adult_age_basis` and `waist_guide_applies` as its last columns.
