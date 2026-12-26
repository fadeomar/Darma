import {
  Activity, ArrowLeftRight, BookOpen, Calculator, CircleHelp, ChevronDown, Dumbbell, Globe, HardDrive, HeartHandshake,
  Info, ListChecks, Lock, PersonStanding, Ruler, Scale, ShieldCheck, Sigma, Stethoscope, Users, Baby, Calendar,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { BMI_CATEGORIES } from "./bmi";
import { HeightIllustration, WaistIllustration } from "./Illustrations";
import { HeightSteps, WaistSteps } from "./MeasuringHelp";
import { SOURCES } from "./sources";
import { Callout, CATEGORY_ICON, IconChip, type Tone } from "./tones";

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

function Section({ id, icon, tone = "info", title, children }: { id?: string; icon: LucideIcon; tone?: Tone; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28">
      <div className="flex items-center gap-3">
        <IconChip icon={icon} tone={tone} />
        <h2 className="text-xl font-bold leading-7 text-[var(--color-text-primary)] sm:text-2xl">{title}</h2>
      </div>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

/** Keeps paragraphs at a comfortable length while grids use the full width. */
const prose = "max-w-[68ch]";
const strong = "font-bold text-[var(--color-text-primary)]";

const USE_CASES: Array<{ icon: LucideIcon; tone: Tone; title: string; text: string }> = [
  { icon: BookOpen, tone: "underweight", title: "You want to know what BMI means", text: "See how the number is worked out, and what it leaves out." },
  { icon: ArrowLeftRight, tone: "normal", title: "You think in feet, or in centimetres", text: "Enter either. Switching units keeps the same result." },
  { icon: Ruler, tone: "overweight", title: "You have a waist measurement too", text: "Add it to see your waist-to-height ratio beside your BMI." },
  { icon: Stethoscope, tone: "info", title: "You have an appointment coming up", text: "Print or download your measurements to talk through with a health professional." },
];

const STEPS = [
  { title: "Choose your units", text: "Metric is centimetres and kilograms. Imperial is feet, inches and pounds." },
  { title: "Enter height and weight", text: "In imperial, leave inches blank if you are an exact number of feet tall." },
  { title: "Select Calculate BMI", text: "Everything else on the form is optional." },
];

const LIMITS: Array<{ icon: LucideIcon; title: string; text: ReactNode }> = [
  { icon: Calendar, title: "Under 20", text: <>Children and teenagers need a calculator that uses age and sex, such as the <Cite source={SOURCES.cdcChild}>CDC child and teen calculator</Cite>. The NHS uses its adult calculator from age 18, so advice differs between countries for ages 18 and 19. This page follows CDC.</> },
  { icon: Baby, title: "During pregnancy", text: <>Adult categories are not meant for weight in pregnancy. Guidance on <Cite source={SOURCES.cdcPregnancy}>weight gain in pregnancy</Cite> uses BMI from before pregnancy.</> },
  { icon: HeartHandshake, title: "Eating disorders", text: "The NHS advises against using a BMI calculator if you have, or think you may have, an eating disorder. A GP or an eating disorder charity can offer support without a focus on numbers." },
  { icon: Dumbbell, title: "A lot of muscle", text: "BMI cannot tell muscle from fat, so it can place muscular people in a higher category." },
  { icon: Users, title: "Older adults", text: <><Cite source={SOURCES.niceAssessment}>UK guidance</Cite> says to interpret BMI with caution from age 65.</> },
  { icon: PersonStanding, title: "Conditions that affect height", text: "The result may not be meaningful. Ask a health professional which measure suits you." },
];

const QUESTIONS = [
  { title: "Does a healthy weight BMI mean I am healthy?", text: "No. It means your weight for your height falls in one category. Blood pressure, medical history, activity and many other things matter too." },
  { title: "My BMI is outside the healthy weight range. What should I do?", text: "One BMI result is not a reason to change how you eat or exercise. If you are worried, or have other health concerns, talk to a doctor, nurse or pharmacist." },
  { title: "Is BMI different for men and women?", text: "The adult categories are the same. BMI does not account for differences in body composition between people." },
  { title: "Why does another calculator give a slightly different number?", text: "Usually because it rounds height or weight first, or uses the rounded factor 703. Differences should be about 0.1 or less." },
  { title: "Why does my result sometimes show two decimal places?", text: "To avoid a misleading number. A BMI of 24.96 would round to 25.0, which belongs to the next category. In that case we cut it to two decimals instead: 24.96 stays 24.96, and 24.999 is shown as 24.99. The category always comes from the full, unrounded BMI." },
];

function Formula({ label, formula, example }: { label: string; formula: ReactNode; example: string }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] p-4">
      <h3 className="text-sm font-bold text-[var(--color-text-secondary)]">{label}</h3>
      <p className="mt-1 text-lg font-bold leading-7 text-[var(--color-text-primary)]">{formula}</p>
      <p className="mt-2 text-sm leading-6 tabular-nums">{example}</p>
    </div>
  );
}

export default function BmiCalculatorArticle() {
  return (
    <div className="space-y-12 text-base leading-7 text-[var(--color-text-secondary)]">
      <Section icon={Info} title="What is BMI?">
        <p className={prose}>
          Body mass index (BMI) compares your weight with your height. Health services use it as a quick first check because it needs only two measurements. It is a{" "}
          <Cite source={SOURCES.cdcAbout}>screening measure</Cite>, which means it can suggest that a closer look is useful. It cannot tell you whether you are healthy.
        </p>
      </Section>

      <Section icon={ListChecks} tone="normal" title="When is this calculator useful?">
        <p className={prose}>Not everyone needs to know their BMI. This page may help if:</p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {USE_CASES.map(({ icon, tone, title, text }) => (
            <li key={title} className="flex items-start gap-3 rounded-[var(--radius-md)] border border-[var(--color-border-default)] bg-[var(--color-surface-raised)] p-4">
              <IconChip icon={icon} tone={tone} />
              <div className="text-sm leading-6">
                <h3 className={`text-base leading-6 ${strong}`}>{title}</h3>
                <p className="mt-1">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section icon={Calculator} tone="underweight" title="How to use the calculator">
        <ol className="grid gap-x-6 gap-y-4 md:grid-cols-3">
          {STEPS.map(({ title, text }, index) => (
            <li key={title} className="flex items-start gap-3 text-sm leading-6">
              <span aria-hidden className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-full)] bg-[var(--color-text-primary)] text-sm font-bold text-[var(--color-surface-base)]">{index + 1}</span>
              <span><strong className={`block text-base leading-7 ${strong}`}>{title}</strong> {text}</span>
            </li>
          ))}
        </ol>
      </Section>

      <Section icon={Ruler} tone="overweight" title="How to measure your height and waist">
        <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
          <div className="space-y-3 text-sm leading-6">
            <h3 className={`text-lg ${strong}`}>Height</h3>
            <HeightIllustration />
            <div><HeightSteps /></div>
          </div>
          <div className="space-y-3 text-sm leading-6">
            <h3 className={`text-lg ${strong}`}>Waist (optional)</h3>
            <WaistIllustration />
            <div><WaistSteps /></div>
          </div>
        </div>
      </Section>

      <Section icon={Scale} tone="normal" title="Adult BMI categories">
        <p className={prose}>
          These are the <Cite source={SOURCES.cdcCategories}>CDC categories for adults aged 20 and over</Cite>. The <Cite source={SOURCES.who}>World Health Organization</Cite> also uses 25 and 30 as the adult thresholds for overweight and obesity.
        </p>
        <table className="w-full max-w-2xl border-separate border-spacing-y-1.5 text-left">
          <caption className="sr-only">Adult BMI categories</caption>
          <thead className="text-sm text-[var(--color-text-primary)]">
            <tr><th scope="col" className="px-3">Category</th><th scope="col" className="px-3">BMI</th></tr>
          </thead>
          <tbody>
            {BMI_CATEGORIES.map(({ id, range, label }) => {
              const Icon = CATEGORY_ICON[id];
              return (
                <tr key={id} data-tone={id} className="bg-[var(--tone-bg)] text-[var(--tone-text)]">
                  <th scope="row" className="rounded-l-[var(--radius-sm)] border-l-4 border-[var(--tone-solid)] px-3 py-2.5 font-bold">
                    <span className="flex items-center gap-2"><Icon className="h-4 w-4 shrink-0" aria-hidden />{label}</span>
                  </th>
                  <td className="rounded-r-[var(--radius-sm)] px-3 py-2.5 font-semibold tabular-nums">{range}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className={prose}>
          CDC splits obesity into class 1 (30 to below 35), class 2 (35 to below 40) and class 3 (40 and above).
        </p>
      </Section>

      <Section id="bmi-limits" icon={CircleHelp} title="When BMI may not suit you">
        <ul className="grid gap-x-10 gap-y-5 md:grid-cols-2">
          {LIMITS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3 text-sm leading-6">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-accent-text)]" aria-hidden />
              <div><h3 className={`text-base leading-6 ${strong}`}>{title}</h3><p className="mt-0.5">{text}</p></div>
            </li>
          ))}
        </ul>
        <Callout icon={Globe} tone="info" title="Ethnic background">
          <p>
            The <Cite source={SOURCES.nhsObesity}>NHS uses lower thresholds</Cite>, 23 for overweight and 27.5 for obesity, for people with a South Asian, Chinese, other Asian, Middle Eastern, Black African or African-Caribbean background, because health risks can start at a lower BMI. This calculator does not ask about ethnicity and always shows the CDC categories.
          </p>
        </Callout>
      </Section>

      <Section icon={Sigma} tone="underweight" title="How BMI is calculated">
        <div className="grid gap-3 md:grid-cols-2">
          <Formula label="Metric" formula="weight in kg ÷ (height in m)²" example="70 kg and 1.75 m: 70 ÷ (1.75 × 1.75) = 22.9" />
          <Formula label="Imperial" formula="703 × weight in lb ÷ (height in inches)²" example="154 lb and 5 ft 9 in: 703 × 154 ÷ (69 × 69) = 22.7" />
        </div>
        <p className={prose}>
          These are the <Cite source={SOURCES.cdcFormula}>CDC formulas</Cite>. This calculator converts pounds and inches with exact factors instead of the rounded 703, so both systems agree.
        </p>
        <p className={prose}>
          The reference weight range lists the weights that give a BMI from 18.5 to below 25 at your height. It is arithmetic, not a personal target.
        </p>
      </Section>

      <Section icon={Activity} tone="normal" title="Waist-to-height ratio">
        <p className={prose}>
          BMI does not show where the body carries fat. If you add your waist, the calculator divides it by your height. The <Cite source={SOURCES.nhsWaist}>NHS suggests</Cite> keeping your waist below half your height, a ratio under 0.5.
        </p>
        <p className={prose}>
          We apply that guide only to adults with a BMI below 35. At 35 or above, you see the ratio but not the guide. During pregnancy and under 20, the ratio is not shown at all. It is not a diagnosis.
        </p>
      </Section>

      <Section icon={ShieldCheck} tone="normal" title="Your privacy">
        <ul className="grid gap-x-10 gap-y-5 text-sm leading-6 md:grid-cols-3">
          <li className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-accent-text)]" aria-hidden />
            <div><h3 className={`text-base leading-6 ${strong}`}>Worked out in your browser</h3><p className="mt-0.5">Your measurements are not sent to Darma or anyone else, and never appear in the page address. You do not need an account.</p></div>
          </li>
          <li className="flex items-start gap-3">
            <HardDrive className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-accent-text)]" aria-hidden />
            <div><h3 className={`text-base leading-6 ${strong}`}>Saved only if you choose</h3><p className="mt-0.5">Saved results stay in this browser, where anyone using it could see them. You can delete them at any time. Age, pregnancy and muscle answers are never saved there, but a file you download includes the details you entered.</p></div>
          </li>
          <li className="flex items-start gap-3">
            <Activity className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-accent-text)]" aria-hidden />
            <div><h3 className={`text-base leading-6 ${strong}`}>Page visits are counted</h3><p className="mt-0.5">Darma uses Google Analytics to count page visits. It does not receive your measurements.</p></div>
          </li>
        </ul>
      </Section>

      <Section icon={CircleHelp} tone="underweight" title="Common questions">
        <div className="max-w-3xl divide-y divide-[var(--color-border-default)] border-y border-[var(--color-border-default)]">
          {QUESTIONS.map(({ title, text }) => (
            <details key={title} className="group">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-[var(--radius-sm)] py-3 outline-none hover:text-[var(--color-primary-text-strong)] focus-visible:[box-shadow:var(--focus-ring)] [&::-webkit-details-marker]:hidden">
                <h3 className={`leading-6 ${strong}`}>{title}</h3>
                <ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
              </summary>
              <p className={`pb-4 ${prose}`}>{text}</p>
            </details>
          ))}
        </div>
      </Section>

      <Section icon={BookOpen} title="Official sources">
        <p className={prose}>
          These pages were last checked on 25 and 26 December 2026. This calculator has not been reviewed by a health professional.
        </p>
        <ul className="grid list-disc gap-x-10 gap-y-1.5 pl-5 text-sm leading-6 md:grid-cols-2">
          {Object.values(SOURCES).map((source) => (
            <li key={source.href}><Cite source={source}>{source.label}</Cite></li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
