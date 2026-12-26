import { useId } from "react";

// Original artwork. Colours come from bmi.css, so both follow the theme.
const text = { fill: "var(--color-text-primary)", fontSize: 13, fontWeight: 600 } as const;
const line = "var(--bmi-line)";
const figure = "mx-auto block h-auto w-full max-w-[21rem]";

/**
 * Landmarks follow the NHS instructions: halfway between the lowest rib and
 * the top of the hip bone, roughly level with the belly button.
 */
export function WaistIllustration() {
  const id = useId();
  return (
    <svg viewBox="0 0 330 256" role="img" aria-labelledby={`${id}t ${id}d`} className={figure} data-illustration="waist">
      <title id={`${id}t`}>Where to measure your waist</title>
      <desc id={`${id}d`}>
        Front view of a person from the shoulders to the hips. A tape measure goes around the body halfway between the lowest rib and the top of the hip bone, about level with the belly button.
      </desc>
      <g strokeLinecap="round" strokeLinejoin="round">
        {/* Arms, held away from the body and running out of the frame */}
        <path d="M49 72C36 104 28 150 24 280M171 72c13 32 21 78 25 208" fill="none" stroke={line} strokeWidth="27" />
        <path d="M49 72C36 104 28 150 24 280M171 72c13 32 21 78 25 208" fill="none" stroke="var(--bmi-body)" strokeWidth="24" />
        {/* Body */}
        <path
          d="M92 8v22c0 9-14 14-32 20-15 5-21 14-19 30l12 62c2 14 1 30-3 48l-6 40v28h132v-28l-6-40c-4-18-5-34-3-48l12-62c2-16-4-25-19-30-18-6-32-11-32-20V8z"
          fill="var(--bmi-body)" stroke={line} strokeWidth="1.5"
        />
        {/* Trousers */}
        <path d="M47 214c40 9 86 9 126 0l3 16v28H44v-28z" fill="var(--bmi-cloth)" stroke={line} strokeWidth="1.5" />
        {/* Lower ribs and hip bones */}
        <g fill="none" stroke={line} strokeWidth="2.5" opacity="0.75">
          <path d="M110 66v24M110 90c-7 24-22 39-51 43M110 90c7 24 22 39 51 43" />
          <path d="M55 209c4-14 16-16 27-8 6 4 9 10 11 16M165 209c-4-14-16-16-27-8-6 4-9 10-11 16" />
        </g>
        {/* Tape, level all the way round */}
        <path d="M51 160c38 7 80 7 118 0v14c-38 7-80 7-118 0z" fill="var(--bmi-tape)" stroke="var(--bmi-tape-line)" strokeWidth="1.5" />
        <path d="M62 162v6M73 163.500v5M84 164.500v6M95 165v5M106 165.300v6M117 165.300v5M128 165v6M139 164.200v5M150 163v6M160 161.700v5" stroke="var(--bmi-tape-line)" strokeWidth="1.3" />
        <ellipse cx="110" cy="184" rx="2.500" ry="3.500" fill={line} />
        {/* Landmarks */}
        <g fill="none" stroke={line} strokeWidth="1.5" strokeDasharray="4 4">
          <path d="M164 133h64M166 200h62" />
        </g>
        <g fill="none" stroke="var(--color-text-primary)" strokeWidth="1.5">
          <path d="M172 167h56" />
          <path d="M220 137v26M216 141l4-4 4 4M216 159l4 4 4-4M220 171v25M216 175l4-4 4 4M216 192l4 4 4-4" />
        </g>
      </g>
      <g style={text}>
        <text x="236" y="137">Lowest rib</text>
        <text x="236" y="165" style={{ fontWeight: 800 }}>Halfway:</text>
        <text x="236" y="180" style={{ fontWeight: 800 }}>tape here</text>
        <text x="236" y="204">Top of hip</text>
        <text x="236" y="219">bone</text>
      </g>
    </svg>
  );
}

/** Follows the CDC steps for measuring standing height against a wall. */
export function HeightIllustration() {
  const id = useId();
  return (
    <svg viewBox="0 0 320 264" role="img" aria-labelledby={`${id}t ${id}d`} className={figure} data-illustration="height">
      <title id={`${id}t`}>How to stand to measure your height</title>
      <desc id={`${id}d`}>
        Side view of a person standing straight with their back to a wall and their feet flat on the floor, looking straight ahead. A book rests flat on their head and touches the wall. Height is measured from the floor to the bottom of the book.
      </desc>
      <g strokeLinecap="round" strokeLinejoin="round">
        {/* Wall and floor */}
        <path d="M78 8h12v240H78z" fill="var(--bmi-wall)" />
        <path d="M78 248h140" stroke={line} strokeWidth="3" />
        <path d="M90 8v240" stroke={line} strokeWidth="1.500" />
        {/* Legs and foot */}
        <path d="M94 146c0 32 2 62 0 92v9h40c0-7-6-10-17-12 3-28 11-58 12-89z" fill="var(--bmi-cloth)" stroke={line} strokeWidth="1.500" />
        {/* Body */}
        <path d="M100 66c-6 4-8 12-7 24l1 58h36c3-20 4-40 0-58-2-13-6-20-14-24z" fill="var(--bmi-body)" stroke={line} strokeWidth="1.500" />
        {/* Neck and head, with the face looking along the dashed line */}
        <path d="M102 54v14h14V54z" fill="var(--bmi-body)" stroke={line} strokeWidth="1.500" />
        <path d="M112 27c-13 0-21 8-21 19 0 10 7 16 16 16h10c7 0 9-4 9-10l5-3-5-7c0-9-5-15-14-15z" fill="var(--bmi-body)" stroke={line} strokeWidth="1.500" />
        <circle cx="119" cy="42" r="1.800" fill={line} />
        {/* Arm */}
        <path d="M112 80c2 22 2 42 1 68" fill="none" stroke={line} strokeWidth="13" />
        <path d="M112 80c2 22 2 42 1 68" fill="none" stroke="var(--bmi-body)" strokeWidth="10.500" />
        {/* Book */}
        <path d="M90 17h54v9H90z" fill="var(--bmi-tape)" stroke="var(--bmi-tape-line)" strokeWidth="1.500" />
        {/* Sight line */}
        <path d="M136 42h64" stroke={line} strokeWidth="1.500" strokeDasharray="4 4" />
        {/* Height, from the floor to the bottom of the book */}
        <g fill="none" stroke="var(--color-text-primary)" strokeWidth="1.500">
          <path d="M58 26h20M58 248h20M66 30v214M61 36l5-6 5 6M61 238l5 6 5-6" />
          <path d="M150 21h22M136 120h36M140 241h32" />
        </g>
      </g>
      <g style={text}>
        <text x="8" y="134" style={{ fontWeight: 800 }}>Height</text>
        <text x="178" y="25" style={{ fontWeight: 800 }}>Flat book, level</text>
        <text x="206" y="47">Look ahead</text>
        <text x="178" y="118">Stand straight,</text>
        <text x="178" y="133">back to the wall</text>
        <text x="178" y="230">No shoes, heels</text>
        <text x="178" y="245" >to the wall</text>
      </g>
    </svg>
  );
}
