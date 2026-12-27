export type WordChange = { kind: "same" | "removed" | "added"; text: string };

/** Myers' method: the shortest list of removed and added words. */
export function compareWords(before: string, after: string, limit = 4000): WordChange[] | null {
  const [a, b] = [before.split(/\s+/).filter(Boolean), after.split(/\s+/).filter(Boolean)];
  const most = Math.min(a.length + b.length, limit);
  const furthest = new Map<number, number>([[1, 0]]);
  const history: Array<Map<number, number>> = [];
  let found = -1;
  search: for (let steps = 0; steps <= most; steps += 1) {
    history.push(new Map(furthest));
    for (let k = -steps; k <= steps; k += 2) {
      let x = k === -steps || (k !== steps && (furthest.get(k - 1) ?? -1) < (furthest.get(k + 1) ?? -1)) ? furthest.get(k + 1) ?? 0 : (furthest.get(k - 1) ?? 0) + 1;
      let y = x - k;
      while (x < a.length && y < b.length && a[x] === b[y]) { x += 1; y += 1; }
      furthest.set(k, x);
      if (x >= a.length && y >= b.length) { found = steps; break search; }
    }
  }
  // Too different to list word by word.
  if (found < 0) return null;
  const changes: WordChange[] = [];
  const put = (kind: WordChange["kind"], word: string) => {
    const last = changes.at(-1);
    if (last?.kind === kind) last.text = `${word} ${last.text}`;
    else changes.push({ kind, text: word });
  };
  let [x, y] = [a.length, b.length];
  for (let steps = found; steps >= 0; steps -= 1) {
    const row = history[steps];
    const k = x - y;
    const previous = k === -steps || (k !== steps && (row.get(k - 1) ?? -1) < (row.get(k + 1) ?? -1)) ? k + 1 : k - 1;
    const fromX = steps ? row.get(previous) ?? 0 : 0;
    const fromY = steps ? fromX - previous : 0;
    while (x > fromX && y > fromY) { x -= 1; y -= 1; put("same", a[x]); }
    if (steps) {
      if (x === fromX) { y -= 1; put("added", b[y]); } else { x -= 1; put("removed", a[x]); }
    }
  }
  return changes.reverse();
}

export type Box = { x: number; y: number; width: number; height: number };
type Pixels = { data: Uint8ClampedArray | Uint8Array; width: number; height: number };

/**
 * Areas that look different, as fractions of the page. Small differences are
 * ignored, because two programs never draw a letter in exactly the same way.
 */
export function compareImages(one: Pixels, two: Pixels, cell = 12): Box[] {
  const [width, height] = [Math.min(one.width, two.width), Math.min(one.height, two.height)];
  const [columns, rows] = [Math.ceil(width / cell), Math.ceil(height / cell)];
  const marked = new Uint8Array(columns * rows);
  const light = ({ data, width: line }: Pixels, x: number, y: number) => { const at = (y * line + x) * 4; return data[at] * 0.3 + data[at + 1] * 0.59 + data[at + 2] * 0.11; };
  const tint = ({ data, width: line }: Pixels, x: number, y: number) => { const at = (y * line + x) * 4; return [data[at] - data[at + 1], data[at + 1] - data[at + 2]]; };
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      let different = 0;
      for (let y = row * cell; y < Math.min(height, (row + 1) * cell); y += 1) {
        for (let x = column * cell; x < Math.min(width, (column + 1) * cell); x += 1) {
          const [a, b] = [tint(one, x, y), tint(two, x, y)];
          if (Math.abs(light(one, x, y) - light(two, x, y)) > 60 || Math.abs(a[0] - b[0]) > 60 || Math.abs(a[1] - b[1]) > 60) different += 1;
        }
      }
      if (different >= 3) marked[row * columns + column] = 1;
    }
  }
  // Neighbouring cells become one box.
  const boxes: Box[] = [];
  for (let start = 0; start < marked.length; start += 1) {
    if (marked[start] !== 1) continue;
    let [left, right, top, bottom] = [columns, 0, rows, 0];
    const waiting = [start];
    marked[start] = 2;
    while (waiting.length) {
      const at = waiting.pop()!;
      const [x, y] = [at % columns, Math.floor(at / columns)];
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -2; dx <= 2; dx += 1) {
        const [nx, ny] = [x + dx, y + dy];
        const next = ny * columns + nx;
        if (nx >= 0 && nx < columns && ny >= 0 && ny < rows && marked[next] === 1) { marked[next] = 2; waiting.push(next); }
      }
    }
    boxes.push({ x: left * cell / width, y: top * cell / height, width: Math.min(1, (right + 1) * cell / width) - left * cell / width, height: Math.min(1, (bottom + 1) * cell / height) - top * cell / height });
  }
  return boxes;
}
