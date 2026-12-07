import type { LedgerRow, TxType } from "@/lib/finance";

export type Filter = { year: string; event: string; type: "" | TxType };

/** tahun "semua" | YYYY; event "" (semua) | "umum" (kas umum) | slug */
export function readFilter(sp: Record<string, string | string[] | undefined>): Filter {
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const year = /^\d{4}$/.test(s("tahun")) || s("tahun") === "semua" ? s("tahun") : String(new Date().getFullYear());
  const t = s("jenis");
  return { year, event: s("event"), type: t === "in" || t === "out" ? t : "" };
}

export function applyFilter(rows: LedgerRow[], f: Filter) {
  return rows.filter(
    (r) =>
      (f.year === "semua" || r.date.startsWith(f.year)) &&
      (!f.event || (f.event === "umum" ? !r.eventSlug : r.eventSlug === f.event)) &&
      (!f.type || r.type === f.type),
  );
}
