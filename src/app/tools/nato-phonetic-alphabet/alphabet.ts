/** Official spellings from ICAO Annex 10. Alfa and Juliett are spelled this way on purpose. */
export const letters: Record<string, string> = Object.fromEntries(
  "Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu"
    .split(" ").map((word) => [word[0], word]),
);
export const digits = "Zero One Two Three Four Five Six Seven Eight Nine".split(" ");
/** Symbols have no official code word, so these are their everyday names. */
export const symbols: Record<string, string> = {
  ".": "Dot", ",": "Comma", "-": "Hyphen", _: "Underscore", "/": "Slash", "\\": "Backslash", "@": "At sign", "#": "Hash", "&": "Ampersand",
  "+": "Plus", "=": "Equals", "*": "Asterisk", "!": "Exclamation mark", "?": "Question mark", ":": "Colon", ";": "Semicolon", "'": "Apostrophe",
  "\"": "Quotation mark", "(": "Open bracket", ")": "Close bracket", "[": "Open square bracket", "]": "Close square bracket", "{": "Open curly bracket", "}": "Close curly bracket",
  "<": "Less than", ">": "Greater than", "%": "Percent", "$": "Dollar sign", "£": "Pound sign", "€": "Euro sign", "~": "Tilde", "^": "Caret", "|": "Vertical bar", "`": "Backtick",
};
export const MAX_LENGTH = 200;
export type Spelled = { char: string; word: string | null };

export function spell(text: string, sayCapitals: boolean): Spelled[] {
  return Array.from(text.trim().normalize("NFC").replace(/\s+/g, " ")).map((char) => {
    if (char === " ") return { char: "space", word: "Space" };
    const plain = char.normalize("NFD");
    const letter = letters[plain[0].toUpperCase()];
    if (letter) {
      const accent = plain.length > 1 ? " with an accent" : "";
      const capital = sayCapitals && char !== char.toLowerCase() ? "Capital " : "";
      return { char, word: `${capital}${letter}${accent}` };
    }
    if (/^[0-9]$/.test(char)) return { char, word: digits[Number(char)] };
    return { char, word: symbols[char] ?? null };
  });
}

export const spelledText = (items: Spelled[]) => items.map(({ char, word }) => word ?? char).join(", ");
