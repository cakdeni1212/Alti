import "server-only";
import type { EventItem } from "@/content/site";
import { db, OFFERED_KEY, type Registration } from "@/lib/db";

/** Lama waktu (jam) peserta harus upload bukti transfer. 0 = tanpa batas. Bawaan 24 jam. */
export const payHours = (e: Pick<EventItem, "registration">) => e.registration.payHours ?? 24;

/** Batas waktu bayar — hanya untuk pendaftar yang belum upload bukti */
type RegLite = Pick<Registration, "status" | "created_at"> & { answers?: Registration["answers"] };

/** Batas waktu bayar — hanya untuk pendaftar yang belum upload bukti.
 *  Peserta dari waiting list dihitung sejak slot ditawarkan. */
export function payDeadline(r: RegLite, e: Pick<EventItem, "registration">): Date | null {
  const h = payHours(e);
  if (!h || r.status !== "pending") return null;
  const from = r.answers?.[OFFERED_KEY] || r.created_at;
  return new Date(new Date(from).getTime() + h * 3600_000);
}

/** Belum upload bukti sampai batas waktu → slot dilepas */
export function isExpired(r: RegLite, e: Pick<EventItem, "registration">, now = Date.now()) {
  const d = payDeadline(r, e);
  return Boolean(d && d.getTime() < now);
}

/** Pendaftar yang masih memegang slot kuota */
export const holdsSlot = (r: RegLite, e: Pick<EventItem, "registration">) =>
  r.status !== "rejected" && r.status !== "waitlist" && !isExpired(r, e);

/** Masih terdaftar (memegang slot atau sedang antre) — untuk cek pendaftaran ganda */
export const isActiveEntry = (r: RegLite, e: Pick<EventItem, "registration">) => r.status === "waitlist" || holdsSlot(r, e);

/** Waiting list dibuka saat kuota penuh */
export const waitlistOn = (e: Pick<EventItem, "registration">) => e.registration.waitlist === true;

export type Quota = {
  /** slot terpakai per kategori */
  used: Record<string, number>;
  /** sisa slot untuk pendaftar baru (slot kosong dikurangi antrean waiting list) */
  left: Record<string, number>;
  /** slot kosong sebenarnya — bisa ditawarkan panitia ke waiting list */
  free: Record<string, number>;
  /** semua kategori penuh */
  soldOut: boolean;
  /** sisa slot paling sedikit di antara kategori yang belum penuh, jika sudah "hampir habis" */
  almost: number | null;
  /** jumlah antrean waiting list per kategori */
  waiting: Record<string, number>;
  waitingTotal: number;
  /** kategori ini menerima pendaftar waiting list (penuh + waiting list aktif + belum melewati batas antrean) */
  canWait: Record<string, boolean>;
};

/** Batas "hampir habis": ≤ 10% kuota atau ≤ 5 slot */
const lowThreshold = (quota: number) => Math.max(5, Math.ceil(quota * 0.1));

export function quotaFrom(e: EventItem, regs: Registration[]): Quota {
  const used: Record<string, number> = {};
  const waiting: Record<string, number> = {};
  for (const r of regs) {
    if (r.event_slug !== e.slug) continue;
    if (r.status === "waitlist") waiting[r.category_id] = (waiting[r.category_id] ?? 0) + 1;
    else if (holdsSlot(r, e)) used[r.category_id] = (used[r.category_id] ?? 0) + 1;
  }
  const left: Record<string, number> = {};
  const free: Record<string, number> = {};
  let almost: number | null = null;
  for (const c of e.categories) {
    free[c.id] = Math.max(0, c.quota - (used[c.id] ?? 0));
    // slot kosong dicadangkan untuk antrean waiting list (tidak bisa diserobot pendaftar baru)
    left[c.id] = Math.max(0, free[c.id] - (waiting[c.id] ?? 0));
    if (left[c.id] > 0 && left[c.id] <= lowThreshold(c.quota)) almost = almost === null ? left[c.id] : Math.min(almost, left[c.id]);
  }
  const soldOut = e.categories.length > 0 && e.categories.every((c) => left[c.id] === 0);
  const max = e.registration.waitlistMax;
  const canWait: Record<string, boolean> = {};
  for (const c of e.categories)
    canWait[c.id] = waitlistOn(e) && left[c.id] === 0 && (!max || (waiting[c.id] ?? 0) < max);
  const waitingTotal = Object.values(waiting).reduce((a, b) => a + b, 0);
  return { used, left, free, soldOut, almost, waiting, waitingTotal, canWait };
}

export async function quotaFor(e: EventItem): Promise<Quota> {
  return quotaFrom(e, await db.list(e.slug));
}

/** "Hampir habis" untuk satu kategori */
export const isLow = (left: number, quota: number) => left > 0 && left <= lowThreshold(quota);

/** Nomor antrean waiting list (1 = paling depan) di kategori yang sama */
export function waitlistPosition(r: Registration, regs: Registration[]): number {
  return (
    regs
      .filter((x) => x.status === "waitlist" && x.category_id === r.category_id && x.event_slug === r.event_slug)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .findIndex((x) => x.code === r.code) + 1
  );
}
