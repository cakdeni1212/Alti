"use client";

import { useActionState, useState } from "react";
import { registerAction, type FormState } from "@/app/actions";
import type { Citizenship, ExtraField, OptionalField, RegForm } from "@/content/site";
import { rupiah } from "@/lib/format";

type Props = {
  eventSlug: string;
  categoryId: string;
  jerseySizes: string[];
  bloodTypes: string[];
  rules: string[];
  form?: RegForm;
  /** Event menerima WNA → tampil pilihan kewarganegaraan */
  wna?: boolean;
  prices: Record<Citizenship, number>;
  /** kuota penuh → daftar sebagai waiting list */
  waitlist?: boolean;
};

export function RegistrationForm({ eventSlug, categoryId, jerseySizes, bloodTypes, rules, form, wna, prices, waitlist }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(registerAction, {});
  const v = state.values ?? {};
  const [wn, setWn] = useState<Citizenship>(v.wn === "WNA" ? "WNA" : "WNI");
  const fe = state.fieldErrors ?? {};
  const show = (f: OptionalField) => !form?.hidden?.includes(f);
  const extra = form?.extra ?? [];

  const err = (name: string, hint?: string) =>
    fe[name] ? <p className="mt-1 text-xs text-ember">{fe[name]}</p> : hint ? <p className="mt-1 text-xs text-ink/50">{hint}</p> : null;

  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <div>
      <label htmlFor={name} className="label">{label}</label>
      <input id={name} name={name} defaultValue={v[name]} className={`input ${fe[name] ? "border-ember" : ""}`} {...props} />
      {err(name, hint)}
    </div>
  );

  const select = (name: string, label: string, options: { value: string; label: string }[], required = true) => (
    <div>
      <label htmlFor={name} className="label">{label}</label>
      <select id={name} name={name} defaultValue={v[name] ?? ""} required={required} className={`input ${fe[name] ? "border-ember" : ""}`}>
        <option value="" disabled={required}>Pilih…</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {err(name)}
    </div>
  );

  const extraInput = (x: ExtraField) => {
    const name = `x_${x.id}`;
    const label = `${x.label}${x.required ? "" : " (opsional)"}`;
    if (x.type === "textarea")
      return (
        <div key={x.id}>
          <label htmlFor={name} className="label">{label}</label>
          <textarea id={name} name={name} rows={3} defaultValue={v[name]} required={x.required} placeholder={x.placeholder} className={`input ${fe[name] ? "border-ember" : ""}`} />
          {err(name, x.help)}
        </div>
      );
    if (x.type === "select")
      return (
        <div key={x.id}>
          {select(name, label, (x.options ?? []).map((o) => ({ value: o, label: o })), x.required)}
          {!fe[name] && x.help && <p className="mt-1 text-xs text-ink/50">{x.help}</p>}
        </div>
      );
    return (
      <div key={x.id}>
        {field(
          name,
          label,
          { required: x.required, placeholder: x.placeholder, inputMode: x.type === "url" ? "url" : undefined, autoCapitalize: x.type === "url" ? "none" : undefined },
          x.help,
        )}
      </div>
    );
  };

  const showHealth = show("jersey_size") || show("blood_type") || show("medical_notes");

  return (
    <form action={action} className="mt-6 space-y-6" key={JSON.stringify(v)}>
      <input type="hidden" name="event" value={eventSlug} />
      <input type="hidden" name="category" value={categoryId} />

      {state.error && (
        <div role="alert" className="rounded-xl border border-ember/30 bg-ember/5 px-4 py-3 text-sm text-ember-dark">{state.error}</div>
      )}

      <fieldset className="card space-y-4 p-6">
        <legend className="font-display -ml-1 px-1 text-xl font-bold">Identitas</legend>
        {wna && (
          <div>
            <span className="label">Kewarganegaraan / Citizenship</span>
            <div className="grid grid-cols-2 gap-2">
              {([
                ["WNI", "WNI", "Warga Negara Indonesia"],
                ["WNA", "WNA", "Foreign citizen"],
              ] as const).map(([val, title, sub]) => (
                <label
                  key={val}
                  className={`cursor-pointer rounded-xl border-2 p-3 text-sm transition ${wn === val ? "border-ember bg-ember/5" : "border-ink/10 hover:border-ink/25"}`}
                >
                  <input type="radio" name="wn" value={val} checked={wn === val} onChange={() => setWn(val)} className="sr-only" />
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-xs text-ink/55">{sub}</span>
                  <span className="mt-1 block font-display text-lg font-bold">{rupiah(prices[val])}</span>
                </label>
              ))}
            </div>
            {err("wn")}
          </div>
        )}
        {field("full_name", wn === "WNA" ? "Nama lengkap (sesuai paspor)" : "Nama lengkap (sesuai KTP)", { required: true, autoComplete: "name" })}
        {(wn === "WNA" || show("identity")) && (
          <div className="grid gap-4 sm:grid-cols-2">
            {wn === "WNA" && field("country", "Negara asal / Country", { required: true, placeholder: "mis. Malaysia", autoComplete: "country-name" })}
            {show("identity") &&
              (wn === "WNA"
                ? field("id_number", "Nomor paspor / Passport number", { required: true, autoCapitalize: "characters", maxLength: 20 }, "Untuk pengurusan SIMAKSI taman nasional.")
                : field("id_number", "NIK (nomor KTP)", { required: true, inputMode: "numeric", maxLength: 16, minLength: 16, pattern: "\\d{16}", placeholder: "16 angka" }, "Untuk pengurusan SIMAKSI taman nasional."))}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {show("bib_name") && field("bib_name", "Nama di BIB", { required: true, maxLength: 12, placeholder: "mis. DENI" }, "Maks. 12 karakter, tampil di nomor dada.")}
          {select("gender", "Jenis kelamin", [{ value: "L", label: "Laki-laki" }, { value: "P", label: "Perempuan" }])}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("birth_date", "Tanggal lahir", { type: "date", required: true })}
          {field("city", "Kota asal", { required: true, placeholder: "mis. Kraksaan" })}
        </div>
        {show("community") && field("community", "Komunitas lari (opsional)", { placeholder: "mis. Kraksaan Runners" })}
      </fieldset>

      <fieldset className="card space-y-4 p-6">
        <legend className="font-display -ml-1 px-1 text-xl font-bold">Kontak</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {wn === "WNA"
            ? field("phone", "WhatsApp number", { required: true, inputMode: "tel", placeholder: "+60 12 345 6789", autoComplete: "tel" }, "Sertakan kode negara / include country code.")
            : field("phone", "Nomor WhatsApp", { required: true, inputMode: "tel", placeholder: "08xxxxxxxxxx", autoComplete: "tel" }, "Dipakai untuk cek status & info event.")}
          {field("email", "Email", { type: "email", required: true, autoComplete: "email" })}
        </div>
      </fieldset>

      {extra.length > 0 && (
        <fieldset className="card space-y-4 p-6">
          <legend className="font-display -ml-1 px-1 text-xl font-bold">Informasi tambahan</legend>
          {extra.map(extraInput)}
        </fieldset>
      )}

      {showHealth && (
        <fieldset className="card space-y-4 p-6">
          <legend className="font-display -ml-1 px-1 text-xl font-bold">{show("jersey_size") ? "Race pack & kesehatan" : "Kesehatan"}</legend>
          {(show("jersey_size") || show("blood_type")) && (
            <div className="grid gap-4 sm:grid-cols-2">
              {show("jersey_size") && select("jersey_size", "Ukuran jersey", jerseySizes.map((s) => ({ value: s, label: s })))}
              {show("blood_type") && select("blood_type", "Golongan darah", bloodTypes.map((s) => ({ value: s, label: s })))}
            </div>
          )}
          {show("medical_notes") && (
            <div>
              <label htmlFor="medical_notes" className="label">Riwayat penyakit / alergi (opsional)</label>
              <textarea id="medical_notes" name="medical_notes" rows={2} defaultValue={v.medical_notes} className="input" placeholder="mis. asma, alergi obat tertentu" />
            </div>
          )}
        </fieldset>
      )}

      {show("emergency") && (
        <fieldset className="card space-y-4 p-6">
          <legend className="font-display -ml-1 px-1 text-xl font-bold">Kontak darurat</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            {field("emergency_name", "Nama", { required: true })}
            {field("emergency_phone", "Nomor HP", { required: true, inputMode: "tel", placeholder: wn === "WNA" ? "+60… / 08…" : "08xxxxxxxxxx" })}
            {field("emergency_relation", "Hubungan", { required: true, placeholder: "mis. Istri" })}
          </div>
        </fieldset>
      )}

      <div className="card p-6">
        {rules.length > 0 && (
          <ul className="mb-4 list-disc space-y-1 pl-5 text-sm text-ink/70">
            {rules.map((r) => <li key={r}>{r}</li>)}
          </ul>
        )}
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="agree" defaultChecked={v.agree === "on"} className="mt-0.5 h-4 w-4 accent-ember" />
          <span>Saya dalam kondisi sehat, menyetujui ketentuan peserta, dan bertanggung jawab penuh atas keselamatan diri selama kegiatan.</span>
        </label>
        {fe.agree && <p className="mt-1 text-xs text-ember">{fe.agree}</p>}
      </div>

      <button type="submit" disabled={pending} className="btn-primary w-full py-3.5 text-base">
        {pending ? "Menyimpan…" : waitlist ? "Daftar waiting list →" : "Daftar & lanjut ke pembayaran →"}
      </button>
    </form>
  );
}
