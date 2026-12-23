export function parsePageRange(input: string, count: number): number[] | null {
  const positions = new Set<number>();
  for (const segment of input.trim().split(",")) {
    const match = /^(\d+)\s*(?:[-–]\s*(\d+))?$/.exec(segment.trim());
    if (!match) return null;

    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (start < 1 || end < start || end > count) return null;
    for (let position = start; position <= end; position += 1) {
      positions.add(position - 1);
    }
  }
  return Array.from(positions).sort((first, second) => first - second);
}
