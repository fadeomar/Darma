export type Match = { page: number; start: number; length: number; before: string; text: string; after: string };
/** Reading more than this in a list helps nobody. */
export const MAX_MATCHES = 500;

/** Ignores capitals, accents and Arabic vowel marks. Keeps where each character came from. */
export function foldText(text: string) {
  let folded = "";
  const from: number[] = [];
  let at = 0;
  for (const char of text) {
    const plain = char.normalize("NFKD").replace(/[\p{M}\u0640\u200b-\u200f\u202a-\u202e]/gu, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").toLowerCase();
    const next = /\s/.test(plain) ? " " : plain;
    if (!(next === " " && folded.endsWith(" "))) for (const unit of next.split("")) { folded += unit; from.push(at); }
    at += char.length;
  }
  from.push(text.length);
  return { folded, from };
}

export function findInPage(text: string, query: string, page: number): Match[] {
  const wanted = foldText(query).folded.trim();
  if (!wanted) return [];
  const { folded, from } = foldText(text);
  const matches: Match[] = [];
  for (let at = folded.indexOf(wanted); at >= 0 && matches.length < MAX_MATCHES; at = folded.indexOf(wanted, at + wanted.length)) {
    const [start, end] = [from[at], from[at + wanted.length]];
    const tidy = (part: string) => part.replace(/\s+/g, " ");
    matches.push({ page, start, length: end - start, before: tidy(text.slice(Math.max(0, start - 30), start)), text: tidy(text.slice(start, end)), after: tidy(text.slice(end, end + 40)) });
  }
  return matches;
}
