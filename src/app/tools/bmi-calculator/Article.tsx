import type { ReactNode } from "react";
import { BMI_CATEGORIES } from "./bmi";
import { SOURCES } from "./sources";

type Source = (typeof SOURCES)[keyof typeof SOURCES];

function Cite({ source, children }: { source: Source; children: ReactNode }) {
  return (
    <a
      href={source.href}
      target="_blank"
      rel="noreferrer"
      className="font-semibold text-[var(--color-primary-text-strong)] underline underline-offset-4 focus-visible:[box-shadow:var(--focus-ring)]"
    >
      {children}
    </a>
  );
}

function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 space-y-3">
      <h2 className="text-xl font-bold text-[var(--color-text-primary)]">{title}</h2>
      {children}
    </section>
  );
}

function Question({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="font-bold text-[var(--color-text-primary)]">{title}</h3>
      <p className="mt-1">{children}</p>
    </div>
  );
}

const cell = "border-b border-[var(--color-border-default)] px-2 py-2.5 text-left";

export default function BmiCalculatorArticle() {
  return (
    <div className="max-w-3xl space-y-9 text-base leading-7 text-[var(--color-text-secondary)]">
      <Section title="What BMI is">
        <p>
          Body mass index (BMI) compares your weight with your height. Health services use it as a quick first check because it is cheap and needs only two measurements. It is a{" "}
          <Cite source={SOURCES.cdcAbout}>screening measure</Cite>, which means it can suggest that a closer look is useful. It cannot tell you whether you are healthy.
        </p>
      </Section>

      <Section title="How to use the calculator">
        <ol className="list-decimal space-y-1.5 pl-6">
          <li>Choose metric (centimetres and kilograms) or imperial (feet, inches and pounds).</li>
          <li>Enter your height and weight. In imperial, leave inches blank if you are an exact number of feet tall.</li>
          <li>Select Calculate BMI.</li>
        </ol>
        <p>
          Everything else is optional. Switching units does not change your measurements or your result.
        </p>
      </Section>

      <Section title="Adult BMI categories">
        <p>
          These are the <Cite source={SOURCES.cdcCategories}>CDC categories for adults aged 20 and over</Cite>. The <Cite source={SOURCES.who}>World Health Organization</Cite> also uses 25 and 30 as the adult thresholds for overweight and obesity.
        </p>
        <table className="w-full text-sm">
          <thead className="text-[var(--color-text-primary)]">
            <tr><th scope="col" className={cell}>BMI</th><th scope="col" className={cell}>Category</th></tr>
          </thead>
          <tbody>
            {BMI_CATEGORIES.map(({ id, range, label }) => (
              <tr key={id}><td className={`${cell} tabular-nums`}>{range}</td><td className={cell}>{label}</td></tr>
            ))}
          </tbody>
        </table>
        <p>
          CDC splits obesity into class 1 (30 to below 35), class 2 (35 to below 40) and class 3 (40 and above).
        </p>
      </Section>

      <Section id="bmi-limits" title="When BMI may not fit you">
        <ul className="list-disc space-y-2.5 pl-6">
          <li><strong>Under 20.</strong> Children and teenagers need a calculator that uses age and sex, such as the <Cite source={SOURCES.cdcChild}>CDC child and teen calculator</Cite>. The NHS uses its adult calculator from age 18, so advice differs between countries for ages 18 and 19. This page follows CDC.</li>
          <li><strong>During pregnancy.</strong> Adult categories are not meant for weight in pregnancy. Guidance on <Cite source={SOURCES.cdcPregnancy}>weight gain in pregnancy</Cite> uses BMI from before pregnancy.</li>
          <li><strong>Eating disorders.</strong> The NHS advises against using a BMI calculator if you have, or think you may have, an eating disorder. A GP or an eating disorder charity can offer support without a focus on numbers.</li>
          <li><strong>A lot of muscle.</strong> BMI cannot tell muscle from fat, so it can place muscular people in a higher category.</li>
          <li><strong>Older adults.</strong> <Cite source={SOURCES.niceAssessment}>UK guidance</Cite> says to interpret BMI with caution from age 65.</li>
          <li><strong>Ethnic background.</strong> The <Cite source={SOURCES.nhsObesity}>NHS uses lower thresholds</Cite>, 23 for overweight and 27.5 for obesity, for people with a South Asian, Chinese, other Asian, Middle Eastern, Black African or African-Caribbean background, because health risks can start at a lower BMI. This calculator does not ask about ethnicity and always shows the CDC categories.</li>
          <li><strong>Conditions that affect height.</strong> The result may not be meaningful. Ask a health professional which measure suits you.</li>
        </ul>
      </Section>

      <Section title="How BMI is calculated">
        <p>
          The <Cite source={SOURCES.cdcFormula}>formula</Cite> is weight in kilograms divided by height in metres squared. For 70 kg and 1.75 m: 70 ÷ (1.75 × 1.75) = 22.9.
        </p>
        <p>
          In pounds and inches it is 703 × weight ÷ height squared. For 154 lb and 5 ft 9 in (69 inches): 703 × 154 ÷ (69 × 69) = 22.7. This calculator converts to metric with exact factors instead of the rounded 703, so both systems agree.
        </p>
        <p>
          The category always comes from the full, unrounded BMI. Results show one decimal place. If that would suggest the wrong category, they show two: a BMI of 24.96 appears as 24.96, not 25.0.
        </p>
        <p>
          The reference weight range lists the weights that give a BMI from 18.5 to below 25 at your height. It is arithmetic, not a personal target.
        </p>
      </Section>

      <Section title="Waist-to-height ratio">
        <p>
          BMI does not show where the body carries fat. If you add your waist, the calculator divides it by your height. The <Cite source={SOURCES.nhsWaist}>NHS suggests</Cite> keeping your waist below half your height, a ratio under 0.5. That guide is not for use in pregnancy or for people with a BMI over 35, and it is not a diagnosis.
        </p>
      </Section>

      <Section title="Your privacy">
        <p>
          The calculation happens in your browser. Your measurements are not sent to Darma or anyone else, and they never appear in the page address. You do not need an account.
        </p>
        <p>
          Nothing is saved unless you select Save on this device. Saved results stay in this browser, where anyone using it could see them, and you can delete them at any time. Age, pregnancy and muscle answers are never saved there, though a file you download includes the details you entered. Darma uses Google Analytics to count page visits. It does not receive your measurements.
        </p>
      </Section>

      <Section title="Common questions">
        <div className="space-y-5">
          <Question title="Does a healthy weight BMI mean I am healthy?">
            No. It means your weight for your height falls in one category. Blood pressure, medical history, activity and many other things matter too.
          </Question>
          <Question title="My BMI is outside the healthy weight range. What should I do?">
            One BMI result is not a reason to change how you eat or exercise. If you are worried, or have other health concerns, talk to a doctor, nurse or pharmacist.
          </Question>
          <Question title="Is BMI different for men and women?">
            The adult categories are the same. BMI does not account for differences in body composition between people.
          </Question>
          <Question title="Why does another calculator give a slightly different number?">
            Usually because it rounds height or weight first, or uses the rounded factor 703. Differences should be about 0.1 or less.
          </Question>
        </div>
      </Section>

      <Section title="Sources">
        <p>
          These pages were last checked on 25 December 2026. This calculator has not been reviewed by a health professional.
        </p>
        <ul className="list-disc space-y-1.5 pl-6">
          {Object.values(SOURCES).map((source) => (
            <li key={source.href}><Cite source={source}>{source.label}</Cite></li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
