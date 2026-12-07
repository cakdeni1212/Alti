/** Catatan keuangan / uang kas ALTI (client-safe, tanpa akses database) */

export type TxType = "in" | "out";

export type Transaction = {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  type: TxType;
  category: string;
  /** rupiah, selalu positif */
  amount: number;
  note: string;
  /** Terkait event tertentu (kosong = kas umum) */
  eventSlug?: string;
  /** Path file nota/bukti (privat, hanya admin) */
  receipt?: string;
  createdAt: string;
  updatedAt: string;
};

/** Baris buku kas: transaksi manual + pemasukan pendaftaran otomatis */
export type LedgerRow = Omit<Transaction, "createdAt" | "updatedAt"> & {
  /** true = dihitung otomatis dari pendaftar lunas (tidak bisa diedit) */
  auto?: boolean;
  /** jumlah peserta lunas (baris otomatis) */
  count?: number;
};

export const REG_CATEGORY = "Pendaftaran peserta";

export const IN_CATEGORIES = [
  "Saldo awal",
  "Sponsor",
  "Donasi",
  "Iuran anggota",
  "Pendaftaran tunai / on-site",
  "Penjualan merchandise",
  "Lainnya",
];

export const OUT_CATEGORIES = [
  "Konsumsi",
  "Medali & finisher kit",
  "Jersey & BIB",
  "Perizinan & asuransi",
  "Logistik & peralatan",
  "Transportasi",
  "Honor & crew",
  "Promosi & dokumentasi",
  "Sewa tempat",
  "Lainnya",
];

export const typeLabel: Record<TxType, string> = { in: "Pemasukan", out: "Pengeluaran" };

export function totals(rows: LedgerRow[]) {
  let income = 0;
  let expense = 0;
  for (const r of rows) {
    if (r.type === "in") income += r.amount;
    else expense += r.amount;
  }
  return { income, expense, balance: income - expense };
}

export function byCategory(rows: LedgerRow[], type: TxType) {
  const m = new Map<string, number>();
  for (const r of rows) if (r.type === type) m.set(r.category, (m.get(r.category) ?? 0) + r.amount);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

/** Terbaru dulu */
export const byDateDesc = (a: LedgerRow, b: LedgerRow) => b.date.localeCompare(a.date) || (a.auto ? -1 : 1);
