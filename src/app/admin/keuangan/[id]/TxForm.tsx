"use client";

import { startTransition, useActionState, useState } from "react";
import { saveTxAction, type TxFormState } from "@/app/actions";
import { IN_CATEGORIES, OUT_CATEGORIES, type Transaction, type TxType } from "@/lib/finance";
import { shrinkImage } from "@/lib/shrink-image";

const today = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10); // WIB

export function TxForm({ tx, initialType, events }: { tx: Transaction | null; initialType: TxType; events: { slug: string; title: string }[] }) {
  const [state, action, pending] = useActionState<TxFormState, FormData>(saveTxAction, {});
  const [type, setType] = useState<TxType>(initialType);
  const cats = type === "in" ? IN_CATEGORIES : OUT_CATEGORIES;
  const known = tx ? cats.includes(tx.category) : true;
  const [category, setCategory] = useState(tx ? (known ? tx.category : "_lain") : "");
  const [amount, setAmount] = useState(tx ? tx.amount.toLocaleString("id-ID") : "");
  const [file, setFile] = useState<File | null>(null);
  const [removeReceipt, setRemoveReceipt] = useState(false);
  const [preparing, setPreparing] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.delete("receiptFile");
    if (file) {
      setPreparing(true);
      fd.set("receiptFile", file.type.startsWith("image/") ? await shrinkImage(file, 1800) : file);
      setPreparing(false);
    }
    startTransition(() => action(fd));
  }

  const busy = pending || preparing;
  const isIn = type === "in";

  return (
    <form onSubmit={submit} className="card mt-6 space-y-5 p-6">
      {tx && <input type="hidden" name="id" value={tx.id} />}
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="removeReceipt" value={removeReceipt ? "1" : ""} />

      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-sand/70 p-1">
        {(["in", "out"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setType(t);
              setCategory("");
            }}
            className={`rounded-xl py-2.5 font-semibold ${type === t ? (t === "in" ? "bg-emerald-600 text-white" : "bg-red-600 text-white") : "text-ink/60"}`}
          >
            {t === "in" ? "⬇ Pemasukan" : "⬆ Pengeluaran"}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label">Tanggal *</span>
          <input type="date" name="date" required defaultValue={tx?.date ?? today()} className="input" />
        </label>
        <label className="block">
          <span className="label">Nominal (Rp) *</span>
          <input
            name="amount"
            required
            inputMode="numeric"
            value={amount}
            onChange={(e) => {
              const n = e.target.value.replace(/[^\d]/g, "");
              setAmount(n ? Number(n).toLocaleString("id-ID") : "");
            }}
            placeholder="mis. 1.500.000"
            className="input font-display text-xl font-bold"
          />
        </label>
      </div>

      <label className="block">
        <span className="label">Kategori *</span>
        <select name="category" required value={category} onChange={(e) => setCategory(e.target.value)} className="input">
          <option value="">Pilih kategori…</option>
          {cats.map((c) => <option key={c} value={c}>{c}</option>)}
          <option value="_lain">Kategori baru (tulis sendiri)…</option>
        </select>
      </label>
      {category === "_lain" && (
        <label className="block">
          <span className="label">Nama kategori</span>
          <input name="categoryOther" required defaultValue={tx && !known ? tx.category : ""} maxLength={60} className="input" />
        </label>
      )}

      <label className="block">
        <span className="label">Keterangan *</span>
        <input
          name="note"
          required
          maxLength={300}
          defaultValue={tx?.note ?? ""}
          placeholder={isIn ? "mis. Sponsor Bank Jatim — Kaldera Bromo 2026" : "mis. Beli 300 medali finisher (Toko X)"}
          className="input"
        />
      </label>

      <label className="block">
        <span className="label">Untuk event</span>
        <select name="eventSlug" defaultValue={tx?.eventSlug ?? ""} className="input">
          <option value="">Kas umum ALTI (bukan event tertentu)</option>
          {events.map((e) => <option key={e.slug} value={e.slug}>{e.title}</option>)}
        </select>
      </label>

      <div>
        <span className="label">Nota / bukti {isIn ? "(opsional)" : "(disarankan)"}</span>
        {tx?.receipt && !removeReceipt && !file && (
          <p className="mb-2 flex flex-wrap items-center gap-3 text-sm">
            <a href={`/api/kas/${tx.id}`} target="_blank" rel="noreferrer" className="text-ember hover:underline">📎 Lihat nota sekarang</a>
            <button type="button" onClick={() => setRemoveReceipt(true)} className="text-red-700 hover:underline">Hapus nota</button>
          </p>
        )}
        <input
          type="file"
          name="receiptFile"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-white"
        />
        <span className="mt-1 block text-xs text-ink/50">Foto nota/kuitansi/bukti transfer, atau PDF. Maks 5 MB. Hanya bisa dilihat admin.</span>
      </div>

      {state.error && (
        <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-900 ring-1 ring-red-200">
          <p className="font-semibold">{state.error}</p>
          {state.errors && <ul className="mt-1 list-disc pl-5">{state.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        </div>
      )}

      <button disabled={busy} className={`btn w-full py-3 text-base text-white ${isIn ? "bg-emerald-600 hover:bg-emerald-700" : "bg-red-600 hover:bg-red-700"} disabled:opacity-60`}>
        {busy ? "Menyimpan…" : tx ? "Simpan perubahan" : `Simpan ${isIn ? "pemasukan" : "pengeluaran"}`}
      </button>
    </form>
  );
}
