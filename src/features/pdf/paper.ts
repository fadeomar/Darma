/** Portrait sizes in points. */
export const PAPER = {
  a3: { name: "A3", size: [841.89, 1190.55] },
  a4: { name: "A4", size: [595.28, 841.89] },
  a5: { name: "A5", size: [419.53, 595.28] },
  letter: { name: "US Letter", size: [612, 792] },
  legal: { name: "US Legal", size: [612, 1008] },
} as const satisfies Record<string, { name: string; size: readonly [number, number] }>;
export type PaperId = keyof typeof PAPER;

export const MM = 72 / 25.4;
export const toMm = (points: number) => Math.round(points / MM * 10) / 10;

/** Such as "210 x 297 mm". */
export const sizeInMm = (width: number, height: number) => `${Math.round(width / MM)} x ${Math.round(height / MM)} mm`;
