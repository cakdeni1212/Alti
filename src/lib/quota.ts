import "server-only";
import type { EventItem } from "@/content/site";
import { db, type Registration } from "@/lib/db";

/** Lama waktu (jam) peserta harus upload bukti transfer. 0 = tanpa batas. Bawaan 24 jam. */
export const payHours = (e: Pick<EventItem, "registration">) => e.registration.payHours ?? 24;

/** Batas waktu bayar — hanya untuk pendaftar yang belum upload bukti */
export function payDeadline(r: Pick<Registration, "status" | "created_at">, e: Pick<EventItem, "registration">): Date | null {
  const h = payHours(e);
  if (!h || r.status !== "pending") return null;
  return new Date(new Date(r.created_at).getTime() + h * 3600_000);
}

/** Belum upload bukti sampai batas waktu → slot dilepas */
export function isExpired(r: Pick<Registration, "status" | "created_at">, e: Pick<EventItem, "registration">, now = Date.now()) {
  const d = payDeadline(r, e);
  return Boolean(d && d.getTime() < now);
}

/** Pendaftar yang masih memegang slot kuota */
export const holdsSlot = (r: Pick<Registration, "status" | "created_at">, e: Pick<EventItem, "registration">) =>
  r.status !== "rejected" && !isExpired(r, e);

export type Quota = {
  /** slot terpakai per kategori */
  used: Record<string, number>;
  /** sisa slot per kategori */
  left: Record<string, number>;
  /** semua kategori penuh */
  soldOut: boolean;
  /** sisa slot paling sedikit di antara kategori yang belum penuh, jika sudah "hampir habis" */
  almost: number | null;
};

/** Batas "hampir habis": ≤ 10% kuota atau ≤ 5 slot */
const lowThreshold = (quota: number) => Math.max(5, Math.ceil(quota * 0.1));

export function quotaFrom(e: EventItem, regs: Registration[]): Quota {
  const used: Record<string, number> = {};
  for (const r of regs) if (r.event_slug === e.slug && holdsSlot(r, e)) used[r.category_id] = (used[r.category_id] ?? 0) + 1;
  const left: Record<string, number> = {};
  let almost: number | null = null;
  for (const c of e.categories) {
    left[c.id] = Math.max(0, c.quota - (used[c.id] ?? 0));
    if (left[c.id] > 0 && left[c.id] <= lowThreshold(c.quota)) almost = almost === null ? left[c.id] : Math.min(almost, left[c.id]);
  }
  const soldOut = e.categories.length > 0 && e.categories.every((c) => left[c.id] === 0);
  return { used, left, soldOut, almost };
}

export async function quotaFor(e: EventItem): Promise<Quota> {
  return quotaFrom(e, await db.list(e.slug));
}

/** "Hampir habis" untuk satu kategori */
export const isLow = (left: number, quota: number) => left > 0 && left <= lowThreshold(quota);
