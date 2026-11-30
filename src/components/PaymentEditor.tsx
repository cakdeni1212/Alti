"use client";

import type { BankAccount } from "@/content/site";

export type PaymentDraft = { accounts: BankAccount[]; qris: string; note: string };

export const emptyAccount = (): BankAccount => ({ bank: "", number: "", name: "" });

/** Editor rekening + QRIS (dipakai di Pengaturan & form event) */
export function PaymentEditor({
  value,
  onChange,
  qrisFile,
  onQrisFile,
}: {
  value: PaymentDraft;
  onChange: (v: PaymentDraft) => void;
  qrisFile: File | null;
  onQrisFile: (f: File | null) => void;
}) {
  const setAcc = (i: number, patch: Partial<BankAccount>) =>
    onChange({ ...value, accounts: value.accounts.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
  const qrisPreview = qrisFile ? URL.createObjectURL(qrisFile) : value.qris;

  return (
    <div className="space-y-4">
      {value.accounts.map((a, i) => (
        <div key={i} className="rounded-xl border border-ink/10 bg-sand/50 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold">Rekening {i + 1}</span>
            <button
              type="button"
              onClick={() => onChange({ ...value, accounts: value.accounts.filter((_, j) => j !== i) })}
              className="text-sm font-medium text-red-600 hover:underline"
            >
              Hapus
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-[140px_1fr_1fr]">
            <input className="input" value={a.bank} onChange={(e) => setAcc(i, { bank: e.target.value })} placeholder="Bank, mis. BRI" maxLength={40} />
            <input className="input font-mono" inputMode="numeric" value={a.number} onChange={(e) => setAcc(i, { number: e.target.value })} placeholder="Nomor rekening" maxLength={40} />
            <input className="input" value={a.name} onChange={(e) => setAcc(i, { name: e.target.value })} placeholder="Atas nama" maxLength={80} />
          </div>
        </div>
      ))}
      {value.accounts.length < 5 && (
        <button type="button" onClick={() => onChange({ ...value, accounts: [...value.accounts, emptyAccount()] })} className="btn-ghost w-full">
          + Tambah rekening
        </button>
      )}

      <div>
        <span className="label">QRIS (opsional)</span>
        <div className="flex items-center gap-4">
          {qrisPreview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrisPreview} alt="QRIS" className="h-28 w-28 rounded-lg border border-ink/10 bg-white object-contain" />
          ) : (
            <div className="flex h-28 w-28 items-center justify-center rounded-lg border-2 border-dashed border-ink/15 text-center text-xs text-ink/40">Belum ada QRIS</div>
          )}
          <div className="flex flex-col gap-1.5 text-sm">
            <label className="btn-ghost cursor-pointer py-1.5">
              {qrisPreview ? "Ganti gambar QRIS" : "Upload gambar QRIS"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onQrisFile(e.target.files?.[0] ?? null)} />
            </label>
            {qrisPreview && (
              <button type="button" onClick={() => { onQrisFile(null); onChange({ ...value, qris: "" }); }} className="text-left text-xs text-red-600 hover:underline">
                Hapus QRIS
              </button>
            )}
          </div>
        </div>
      </div>

      <label className="block">
        <span className="label">Catatan untuk peserta (opsional)</span>
        <input className="input" value={value.note} onChange={(e) => onChange({ ...value, note: e.target.value })} maxLength={300} placeholder="Transfer sesuai nominal TEPAT termasuk 3 digit kode unik…" />
      </label>
    </div>
  );
}
