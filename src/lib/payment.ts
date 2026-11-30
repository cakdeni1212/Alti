import "server-only";
import { defaultPayment, type EventItem, type PaymentInfo } from "@/content/site";
import { db } from "@/lib/db";

/** Rekening yang berlaku untuk event: khusus event → Pengaturan → bawaan */
export async function paymentFor(event?: Pick<EventItem, "payment"> | null): Promise<PaymentInfo> {
  if (event?.payment && (event.payment.accounts.length || event.payment.qris)) return { ...event.payment, note: event.payment.note || defaultPayment.note };
  const s = await db.getSettings();
  if (s.payment && (s.payment.accounts.length || s.payment.qris)) return { ...s.payment, note: s.payment.note || defaultPayment.note };
  return defaultPayment;
}

const t = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/** Validasi data rekening dari form admin */
export function cleanPayment(v: unknown): { payment?: PaymentInfo; errors: string[] } {
  const errors: string[] = [];
  const d = (v ?? {}) as Record<string, unknown>;
  const list = Array.isArray(d.accounts) ? (d.accounts as Record<string, unknown>[]) : [];
  const accounts = list
    .map((a) => ({ bank: t(a.bank, 40), number: t(a.number, 40), name: t(a.name, 80) }))
    .filter((a) => a.bank || a.number || a.name)
    .slice(0, 5);
  accounts.forEach((a, i) => {
    if (!a.bank || !a.number || !a.name) errors.push(`Rekening ${i + 1}: bank, nomor, dan atas nama wajib diisi.`);
    else if (!/\d{5,}/.test(a.number.replace(/\D/g, ""))) errors.push(`Rekening ${i + 1}: nomor rekening tidak valid.`);
  });
  const rawQris = t(d.qris, 300);
  const qris = /^(\/|https:\/\/)/.test(rawQris) ? rawQris : "";
  if (!accounts.length && !qris) return { errors };
  return { payment: { accounts, note: t(d.note, 300), ...(qris ? { qris } : {}) }, errors };
}
