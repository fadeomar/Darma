"use client";

import { useState } from "react";
import { FileSpreadsheet, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { columnName, writeCsv, writeXlsx } from "@/features/pdf/office";
import { zipFiles } from "@/features/pdf/output";
import { downloadBlobFile } from "@/features/tools/export/downloadBlob";
import { count, labelText, secondaryText } from "@/features/pdf/ui/parts";
import type { Table } from "./findTables";

const SHOWN = 100;
const cell = "min-h-9 w-full min-w-24 rounded border border-transparent bg-transparent px-2 text-sm text-[var(--color-text-primary)] hover:border-[var(--color-border-default)] focus:border-[var(--color-primary)] focus-visible:shadow-[var(--focus-ring)]";

/** Every table in a grid that people can correct before saving. */
export function TableEditor({ tables: first, base }: { tables: Table[]; base: string }) {
  const [tables, setTables] = useState(first);
  const [limits, setLimits] = useState<Record<number, number>>({});
  const change = (at: number, rows: string[][]) => setTables(tables.map((table, index) => index === at ? { ...table, rows } : table));
  const kept = tables.filter((table) => table.rows.length);
  const name = (table: Table, at: number) => `Page ${table.page}${kept.filter((other) => other.page === table.page).length > 1 ? ` table ${kept.slice(0, at + 1).filter((other) => other.page === table.page).length}` : ""}`;

  async function saveCsv() {
    const files = kept.map((table, at) => ({ name: `${base}-${name(table, at).toLowerCase().replace(/ /g, "-")}.csv`, blob: writeCsv(table.rows) }));
    downloadBlobFile(files.length === 1 ? { blob: files[0].blob, filename: `${base}.csv` } : { blob: await zipFiles(files), filename: `${base}-tables.zip` });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Button size="lg" disabled={!kept.length} leftIcon={<FileSpreadsheet aria-hidden className="size-5" />} onClick={() => void writeXlsx(kept.map((table, at) => ({ name: name(table, at), rows: table.rows, rightToLeft: table.rightToLeft }))).then((blob) => downloadBlobFile({ blob, filename: `${base}.xlsx` }))}>Download Excel file</Button>
        <Button size="lg" variant="secondary" disabled={!kept.length} onClick={() => void saveCsv()}>Download CSV{kept.length > 1 ? " files (ZIP)" : ""}</Button>
      </div>
      {tables.map((table, at) => table.rows.length ? (
        <section key={at} aria-label={`Table ${at + 1}, page ${table.page}`} className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className={labelText}>Table {at + 1}, page {table.page}: {count(table.rows.length, "row")}, {count(table.rows[0].length, "column")}</h3>
            <Button size="sm" variant="secondary" leftIcon={<Trash2 aria-hidden className="size-4" />} onClick={() => change(at, [])}>Leave out this table</Button>
          </div>
          <div role="region" aria-label={`Cells of table ${at + 1}`} tabIndex={0} className="max-h-[32rem] overflow-auto rounded-lg border border-[var(--color-border-default)] focus-visible:shadow-[var(--focus-ring)]">
            <table dir={table.rightToLeft ? "rtl" : "ltr"} className="border-collapse text-sm">
              <thead>
                <tr>
                  <th scope="col" className="p-1 text-xs"><span className="sr-only">Row actions</span></th>
                  {table.rows[0].map((_, x) => (
                    <th key={x} scope="col" className="border border-[var(--color-border-default)] bg-[var(--color-surface-subtle)] p-1 text-xs">
                      <span className="flex items-center justify-between gap-1">{columnName(x)}
                        <button type="button" aria-label={`Remove column ${columnName(x)}`} title="Remove column" className="grid size-7 place-items-center rounded hover:bg-[var(--color-control-hover)] focus-visible:shadow-[var(--focus-ring)]" disabled={table.rows[0].length < 2} onClick={() => change(at, table.rows.map((row) => row.filter((__, other) => other !== x)))}><Trash2 aria-hidden className="size-3.5" /></button>
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.slice(0, limits[at] ?? SHOWN).map((row, y) => (
                  <tr key={y}>
                    <th scope="row" className="whitespace-nowrap border border-[var(--color-border-default)] bg-[var(--color-surface-subtle)] p-1 text-xs">
                      <span className="flex items-center gap-1">{y + 1}
                        <button type="button" aria-label={`Join up row ${y + 1} with the row above`} title="Join to the row above" disabled={!y} className="min-h-7 rounded px-1.5 font-normal underline hover:bg-[var(--color-control-hover)] focus-visible:shadow-[var(--focus-ring)] disabled:opacity-40" onClick={() => change(at, table.rows.flatMap((other, index) => index === y ? [] : index === y - 1 ? [other.map((text, x) => [text, row[x]].filter(Boolean).join(" "))] : [other]))}>Join up</button>
                        <button type="button" aria-label={`Remove row ${y + 1}`} title="Remove row" className="grid size-7 place-items-center rounded hover:bg-[var(--color-control-hover)] focus-visible:shadow-[var(--focus-ring)]" onClick={() => change(at, table.rows.filter((__, other) => other !== y))}><Trash2 aria-hidden className="size-3.5" /></button>
                      </span>
                    </th>
                    {row.map((text, x) => (
                      <td key={x} className="border border-[var(--color-border-default)] p-0"><input dir="auto" aria-label={`${columnName(x)}${y + 1}`} className={cell} style={{ width: `${Math.min(40, Math.max(10, text.length + 2))}ch` }} value={text} onChange={(event) => change(at, table.rows.map((other, index) => index === y ? other.map((old, column) => column === x ? event.target.value : old) : other))} /></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {table.rows.length > (limits[at] ?? SHOWN) ? <Button size="sm" variant="secondary" onClick={() => setLimits({ ...limits, [at]: (limits[at] ?? SHOWN) + 200 })}>Show more rows</Button> : null}
        </section>
      ) : null)}
      {!kept.length ? <p className={secondaryText}>All tables were left out. Choose Find tables again to bring them back.</p> : null}
    </div>
  );
}
