import "server-only";
import type { EventItem } from "@/content/site";
import { db, type Registration } from "@/lib/db";

export function bibPrefix(e: Pick<EventItem, "bibPrefix" | "title">) {
  const p = (e.bibPrefix || e.title.trim()[0] || "A").toUpperCase().replace(/[^A-Z]/g, "");
  return p.slice(0, 2) || "A";
}

/** Normalisasi input BIB: "b1" → "B001", "B 012" → "B012" */
export function normalizeBib(raw: string, prefix?: string) {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const m = s.match(/^([A-Z]*)(\d+)$/);
  if (!m) return s;
  const letters = m[1] || prefix || "";
  return `${letters}${m[2].padStart(3, "0")}`;
}

function nextNumber(rows: Registration[], prefix: string) {
  let max = 0;
  for (const r of rows) {
    const m = r.bib?.match(new RegExp(`^${prefix}(\\d+)$`));
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max + 1;
}

/** Beri BIB ke satu peserta (jika belum punya) */
export async function assignBib(event: EventItem, code: string) {
  const rows = await db.list(event.slug);
  const reg = rows.find((r) => r.code === code);
  if (!reg || reg.bib) return reg?.bib ?? null;
  const prefix = bibPrefix(event);
  const bib = `${prefix}${String(nextNumber(rows, prefix)).padStart(3, "0")}`;
  await db.setBib(code, bib);
  return bib;
}

/** Beri BIB ke semua peserta lunas yang belum punya, urut waktu verifikasi */
export async function assignAllBibs(event: EventItem) {
  const rows = await db.list(event.slug);
  const prefix = bibPrefix(event);
  let n = nextNumber(rows, prefix);
  const todo = rows
    .filter((r) => r.status === "paid" && !r.bib)
    .sort((a, b) => (a.verified_at ?? a.created_at).localeCompare(b.verified_at ?? b.created_at));
  for (const r of todo) {
    await db.setBib(r.code, `${prefix}${String(n++).padStart(3, "0")}`);
  }
  return todo.length;
}
