import "server-only";
import { db } from "@/lib/db";
import { getAllEvents } from "@/lib/events";
import { REG_CATEGORY, type LedgerRow, type Transaction } from "@/lib/finance";

export async function getTransactions(): Promise<Transaction[]> {
  try {
    return await db.listFinance();
  } catch {
    return []; // tabel belum dibuat
  }
}

/** Pemasukan dari pendaftar LUNAS, dijumlah per event (jumlah transfer termasuk kode unik) */
export async function registrationIncome(): Promise<LedgerRow[]> {
  const [regs, events] = await Promise.all([db.list(), getAllEvents()]);
  const map = new Map<string, { amount: number; count: number; last: string }>();
  for (const r of regs) {
    if (r.status !== "paid") continue;
    const g = map.get(r.event_slug) ?? { amount: 0, count: 0, last: "" };
    g.amount += r.amount || r.price || 0;
    g.count += 1;
    const d = (r.verified_at ?? r.created_at ?? "").slice(0, 10);
    if (d > g.last) g.last = d;
    map.set(r.event_slug, g);
  }
  return [...map.entries()]
    .filter(([, g]) => g.amount > 0)
    .map(([slug, g]) => {
      const e = events.find((x) => x.slug === slug);
      return {
        id: `reg-${slug}`,
        date: g.last || e?.date || new Date().toISOString().slice(0, 10),
        type: "in" as const,
        category: REG_CATEGORY,
        amount: g.amount,
        note: `${g.count} peserta lunas — ${e?.title ?? slug}`,
        eventSlug: slug,
        auto: true,
        count: g.count,
      };
    });
}

export async function getLedger(): Promise<LedgerRow[]> {
  const [tx, reg] = await Promise.all([getTransactions(), registrationIncome()]);
  return [...reg, ...tx];
}

export type TxInput = Omit<Transaction, "id" | "createdAt" | "updatedAt">;

export function cleanTxInput(fd: FormData): { errors: string[]; value: TxInput } {
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const errors: string[] = [];
  const type = s("type") === "out" ? "out" : "in";
  const date = s("date");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.push("Tanggal wajib diisi.");
  const amount = Math.round(Number(s("amount").replace(/[^\d]/g, "")));
  if (!amount || amount <= 0) errors.push("Nominal harus lebih dari 0.");
  if (amount > 10_000_000_000) errors.push("Nominal terlalu besar.");
  let category = s("category").slice(0, 60);
  if (category === "_lain") category = s("categoryOther").slice(0, 60);
  if (!category) errors.push("Pilih kategori.");
  else if (category === REG_CATEGORY) errors.push("Kategori itu dihitung otomatis dari pendaftar lunas.");
  const note = s("note").slice(0, 300);
  if (!note) errors.push("Keterangan wajib diisi (mis. nama sponsor / beli apa).");
  const eventSlug = s("eventSlug") || undefined;
  return { errors, value: { type, date, amount, category, note, eventSlug, receipt: s("receipt") || undefined } };
}
