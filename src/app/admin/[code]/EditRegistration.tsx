"use client";

import { startTransition, useActionState, useState } from "react";
import { updateRegistrationAction, type EditRegState } from "@/app/actions";
import type { Registration } from "@/lib/db/types";

type Props = {
  r: Pick<
    Registration,
    | "code" | "full_name" | "bib_name" | "gender" | "birth_date" | "city" | "community" | "email" | "phone"
    | "jersey_size" | "blood_type" | "medical_notes" | "emergency_name" | "emergency_relation" | "emergency_phone" | "bib"
  >;
  idNumber: string;
  showId: boolean;
  jerseySizes: string[];
  bloodTypes: string[];
};

export function EditRegistration({ r, idNumber, showId, jerseySizes, bloodTypes }: Props) {
  const [state, action, pending] = useActionState<EditRegState, FormData>(updateRegistrationAction, {});
  const [open, setOpen] = useState(false);
  const opts = (list: string[], cur: string) => (cur && !list.includes(cur) ? [cur, ...list] : list);

  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost">
        ✏️ Edit data peserta
      </button>
    );

  return (
    <form
      // submit manual supaya isian tidak ter-reset saat server menolak (mis. alasan kosong)
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="card space-y-4 p-6 ring-2 ring-amber-300"
    >
      <input type="hidden" name="code" value={r.code} />
      <div>
        <h2 className="text-2xl font-bold">Edit data peserta</h2>
        <p className="mt-1 text-sm text-ink/60">
          BIB{r.bib ? ` ${r.bib}` : ""}, waktu & hasil scan <b>tidak berubah</b> — hanya identitas pemiliknya. Hasil, podium & e-sertifikat otomatis ikut nama baru.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <F label="Nama lengkap *"><input name="full_name" required defaultValue={r.full_name} className="input" /></F>
        <F label="Nama di BIB"><input name="bib_name" defaultValue={r.bib_name} className="input" /></F>
        <F label="Jenis kelamin *">
          <select name="gender" defaultValue={r.gender} className="input">
            <option value="L">Laki-laki</option>
            <option value="P">Perempuan</option>
          </select>
        </F>
        <F label="Tanggal lahir *"><input type="date" name="birth_date" required defaultValue={r.birth_date} className="input" /></F>
        {showId && <F label="NIK / No. paspor"><input name="id_number" defaultValue={idNumber} className="input font-mono" /></F>}
        <F label="Kota"><input name="city" defaultValue={r.city} className="input" /></F>
        <F label="Komunitas"><input name="community" defaultValue={r.community} className="input" /></F>
        <F label="Email"><input type="email" name="email" defaultValue={r.email} className="input" /></F>
        <F label="WhatsApp *"><input name="phone" required inputMode="tel" defaultValue={r.phone} className="input" /></F>
        <F label="Ukuran jersey">
          <select name="jersey_size" defaultValue={r.jersey_size} className="input">
            <option value="">–</option>
            {opts(jerseySizes, r.jersey_size).map((x) => <option key={x}>{x}</option>)}
          </select>
        </F>
        <F label="Golongan darah">
          <select name="blood_type" defaultValue={r.blood_type} className="input">
            <option value="">–</option>
            {opts(bloodTypes, r.blood_type).map((x) => <option key={x}>{x}</option>)}
          </select>
        </F>
      </div>
      <F label="Riwayat medis"><textarea name="medical_notes" rows={2} defaultValue={r.medical_notes} className="input" /></F>
      <div className="grid gap-4 sm:grid-cols-3">
        <F label="Kontak darurat"><input name="emergency_name" defaultValue={r.emergency_name} className="input" /></F>
        <F label="Hubungan"><input name="emergency_relation" defaultValue={r.emergency_relation} className="input" /></F>
        <F label="Nomor darurat"><input name="emergency_phone" inputMode="tel" defaultValue={r.emergency_phone} className="input" /></F>
      </div>

      <F label="Alasan perubahan * (hanya terlihat admin)">
        <input name="reason" required maxLength={300} placeholder="mis. Pelari asli bukan pemilik data (joki) — diganti ke data pelari yang lari" className="input" />
      </F>

      {state.error && (
        <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-900 ring-1 ring-red-200">
          <p className="font-semibold">{state.error}</p>
          {state.errors && <ul className="mt-1 list-disc pl-5">{state.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button disabled={pending} className="btn-primary disabled:opacity-60">{pending ? "Menyimpan…" : "Simpan perubahan"}</button>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost">Batal</button>
      </div>
    </form>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}
