// Code table, reading rules and timing adapted from Delphi Tools (0BSD).
// International Morse code (ITU-R M.1677-1), plus the common extras ! ; & _ $
const TABLE = "A.- B-... C-.-. D-.. E. F..-. G--. H.... I.. J.--- K-.- L.-.. M-- N-. O--- P.--. Q--.- R.-. S... T- U..- V...- W.-- X-..- Y-.-- Z--.. " +
  "0----- 1.---- 2..--- 3...-- 4....- 5..... 6-.... 7--... 8---.. 9----. ,--..-- ?..--.. '.----. !-.-.-- /-..-. (-.--. )-.--.- &.-... :---... ;-.-.-. =-...- +.-.-. _..--.- \".-..-. $...-..- @.--.-.";
export const morse = new Map([...TABLE.split(" ").map((entry) => [entry[0], entry.slice(1)] as const), [".", ".-.-.-"], ["-", "-....-"]]);
const letters = new Map([...morse].map(([char, code]) => [code, char]));

export const MAX_LENGTH = 2000;
export type Translation = { text: string; skipped: string[] };

/** Accents are dropped, so é is sent as e. Anything else without a code is reported, never lost silently. */
export function toMorse(text: string): Translation {
  const skipped = new Set<string>();
  const words = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[‘’]/g, "'").replace(/[“”]/g, "\"").replace(/[–—]/g, "-")
    .toUpperCase().normalize("NFC").trim().split(/\s+/);
  const output = words.map((word) => [...word].flatMap((char) => {
    const code = morse.get(char);
    if (!code) skipped.add(char);
    return code ?? [];
  }).join(" ")).filter(Boolean);
  return { text: output.join(" / "), skipped: [...skipped] };
}

function morseWords(code: string) {
  return code.trim().replace(/[·•∙]/g, ".").replace(/[–—−_]/g, "-").split(/\s*[/|]\s*|\s{3,}|\s*\n\s*/)
    .map((word) => word.split(/\s+/).filter(Boolean)).filter((word) => word.length);
}

export function fromMorse(code: string): Translation {
  const skipped = new Set<string>();
  const text = morseWords(code).map((word) => word.map((symbol) => {
    const char = letters.get(symbol);
    if (!char) skipped.add(symbol);
    return char ?? "\ufffd";
  }).join("")).join(" ");
  return { text, skipped: [...skipped] };
}

/** Sound and silence lengths in milliseconds. "PARIS" takes 50 units, so one unit is 1200 / words per minute. */
export function timings(code: string, wordsPerMinute: number) {
  const unit = 1200 / wordsPerMinute;
  const steps: { on: boolean; ms: number }[] = [];
  morseWords(code).forEach((word, w) => {
    if (w) steps.push({ on: false, ms: 7 * unit });
    word.forEach((symbol, s) => {
      if (s) steps.push({ on: false, ms: 3 * unit });
      [...symbol].forEach((mark, m) => {
        if (m) steps.push({ on: false, ms: unit });
        steps.push({ on: true, ms: (mark === "-" ? 3 : 1) * unit });
      });
    });
  });
  return steps;
}
