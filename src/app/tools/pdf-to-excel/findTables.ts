import { textDirection } from "@/features/pdf/textLayout";
import { groupLines, splitLine, type PageText, type TextPiece } from "@/features/pdf/textLines";

export type Table = { page: number; rows: string[][]; rightToLeft: boolean };
type Row = { cells: TextPiece[]; y: number; size: number };

/** Areas across the page that no text crosses, which is where columns meet. */
function findColumns(rows: Row[]) {
  const columns: Array<{ x: number; right: number }> = [];
  for (const cell of rows.flatMap((row) => row.cells).sort((a, b) => a.right - a.x - (b.right - b.x))) {
    const touching = columns.filter((column) => cell.x < column.right && cell.right > column.x);
    // A title across several columns must not join them.
    if (touching.length > 1) continue;
    if (touching.length) {
      touching[0].x = Math.min(touching[0].x, cell.x);
      touching[0].right = Math.max(touching[0].right, cell.right);
    } else columns.push({ x: cell.x, right: cell.right });
  }
  return columns.sort((a, b) => a.x - b.x);
}

/** Groups of rows that line up. Text in a single column is not a table. */
export function findTables(page: PageText, number: number): Table[] {
  const rows: Row[] = groupLines(page.pieces).map((line) => ({ cells: splitLine(line, 0.9), y: line.y, size: line.size }));
  const groups: Row[][] = [];
  let open: Row[] = [];
  const close = () => {
    while (open.length && open.at(-1)!.cells.length < 2) open.pop();
    if (open.filter((row) => row.cells.length > 1).length >= 2) groups.push(open);
    open = [];
  };
  for (const row of rows) {
    const last = open.at(-1);
    if (last && row.y - last.y > Math.max(row.size, last.size) * 3.2) close();
    if (row.cells.length < 2) {
      // One cell inside a table is a wrapped or mostly empty row. Two in a row end it.
      if (open.length && open.at(-1)!.cells.length > 1) open.push(row);
      else close();
    } else open.push(row);
  }
  close();
  return groups.flatMap((group) => {
    const columns = findColumns(group);
    if (columns.length < 2) return [];
    const cells = group.map((row) => {
      const values = columns.map(() => [] as string[]);
      for (const cell of row.cells) {
        const middle = (cell.x + cell.right) / 2;
        let best = 0;
        columns.forEach((column, at) => {
          const distance = (item: { x: number; right: number }) => middle < item.x ? item.x - middle : middle > item.right ? middle - item.right : 0;
          if (distance(column) < distance(columns[best])) best = at;
        });
        values[best].push(cell.text);
      }
      return values.map((value) => value.join(" "));
    });
    const letters = cells.flat().filter((text) => /\p{L}/u.test(text));
    const rightToLeft = letters.filter((text) => textDirection(text) === "rtl").length > letters.length / 2;
    return [{ page: number, rows: rightToLeft ? cells.map((row) => row.reverse()) : cells, rightToLeft }];
  });
}
