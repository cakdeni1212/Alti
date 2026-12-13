"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { saveEventAction, type EventFormState } from "@/app/actions";
import { optionalFields, sponsorTiers, type EventItem, type ExtraField, type OptionalField, type SponsorTier } from "@/content/site";
import { shrinkImage, shrinkLogo } from "@/lib/shrink-image";
import { PaymentEditor, emptyAccount, type PaymentDraft } from "@/components/PaymentEditor";
import { BibCard } from "@/components/BibCard";
import { bibParts, certLabelDefaults, certParts, defaultCert, type BibPart, type BibTheme, type CertDesign, type CertLabel, type CertPart } from "@/content/site";
import { CustomCertificate } from "@/components/Certificate";

type Cat = {
  id: string;
  name: string;
  distanceKm: string;
  elevationM: string;
  cutoffHours: string;
  price: string;
  priceWna: string;
  quota: string;
  minAge: string;
  maxAge: string;
  description: string;
  facilities: string; // satu per baris
};

type SponsorRow = { name: string; logo: string; url: string; tier: SponsorTier; onBib: boolean; file: File | null };

const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

const emptyCat = (): Cat => ({
  id: "",
  name: "",
  distanceKm: "",
  elevationM: "",
  cutoffHours: "",
  price: "",
  priceWna: "",
  quota: "",
  minAge: "",
  maxAge: "",
  description: "",
  facilities: "",
});

function toCats(e?: EventItem): Cat[] {
  if (!e?.categories.length) return [emptyCat()];
  return e.categories.map((c) => ({
    id: c.id,
    name: c.name,
    distanceKm: s(c.distanceKm),
    elevationM: s(c.elevationM),
    cutoffHours: s(c.cutoffHours),
    price: s(c.price),
    priceWna: s(c.priceWna),
    quota: s(c.quota),
    minAge: s(c.minAge),
    maxAge: s(c.maxAge),
    description: c.description,
    facilities: c.facilities.join("\n"),
  }));
}

const splitLines = (t: string) => t.split("\n").map((l) => l.trim()).filter(Boolean);
const splitPipe = (t: string) => splitLines(t).map((l) => l.split("|").map((p) => p.trim()));

export function EventForm({ event, lockedCategoryIds = [] }: { event?: EventItem; lockedCategoryIds?: string[] }) {
  const isNew = !event;
  const [state, action, pending] = useActionState<EventFormState, FormData>(saveEventAction, {});

  const [f, setF] = useState({
    title: event?.title ?? "",
    subtitle: event?.subtitle ?? "",
    date: event?.date ?? "",
    dateLabel: event?.date ? "" : (event?.dateLabel ?? ""),
    location: event?.location ?? "",
    meetingPoint: event?.meetingPoint ?? "",
    gatherTime: event?.gatherTime ?? "",
    description: event?.description ?? "",
    registrationOpen: event?.registration.open ?? true,
    closesAt: event?.registration.closesAt ?? "",
    payHours: String(event?.registration.payHours ?? 24),
    waitlist: event?.registration.waitlist === true,
    waitlistMax: s(event?.registration.waitlistMax),
    paidTitle: event?.paidMessage?.title ?? "",
    paidBody: event?.paidMessage?.body ?? "",
    published: event?.published !== false,
    wna: event?.wna === true,
    ownPayment: Boolean(event?.payment),
    poster: event?.poster ?? "",
    rundown: (event?.rundown ?? []).map((r) => `${r.time} | ${r.activity}`).join("\n"),
    rules: (event?.rules ?? []).join("\n"),
    bibPrefix: event?.bibPrefix ?? "",
    bibTheme: (event?.bibDesign?.theme ?? "kaldera") as BibTheme,
    bibBg: event?.bibDesign?.bg ?? "",
    bibText: (event?.bibDesign?.text ?? "light") as "light" | "dark",
    bibFooter: event?.bibDesign?.footer ?? "",
    bibHide: (event?.bibDesign?.hide ?? []) as BibPart[],
    certOn: Boolean(event?.certificate),
    timingPin: event?.timing?.pin ?? "",
    timingCps: (event?.timing?.checkpoints ?? []).map((c) => [c.name, c.km].filter(Boolean).join(" | ")).join("\n"),
    hasRoute: Boolean(event?.route),
    routeName: event?.route?.name ?? "",
    routeImage: event?.route?.image ?? "",
    routeDistance: event?.route?.distance ?? "",
    routeElevation: event?.route?.elevation ?? "",
    checkpoints: (event?.route?.checkpoints ?? [])
      .map((c) => [c.name, c.km, c.note].filter((x) => x !== undefined).join(" | "))
      .join("\n"),
  });
  const [cats, setCats] = useState<Cat[]>(toCats(event));
  const [faq, setFaq] = useState<{ q: string; a: string }[]>(event?.faq ?? []);
  const [hidden, setHidden] = useState<OptionalField[]>(event?.form?.hidden ?? []);
  const [extra, setExtra] = useState<(Omit<ExtraField, "options"> & { options: string })[]>(
    (event?.form?.extra ?? []).map((x) => ({ ...x, help: x.help ?? "", placeholder: x.placeholder ?? "", options: (x.options ?? []).join("\n") })),
  );
  const setX = (i: number, patch: Partial<(typeof extra)[number]>) =>
    setExtra((p) => p.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const [sponsors, setSponsors] = useState<SponsorRow[]>(
    (event?.sponsors ?? []).map((sp) => ({ name: sp.name, logo: sp.logo ?? "", url: sp.url ?? "", tier: sp.tier, onBib: sp.onBib, file: null })),
  );
  const setSp = (i: number, patch: Partial<SponsorRow>) =>
    setSponsors((p) => p.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const moveSp = (i: number, d: -1 | 1) =>
    setSponsors((p) => {
      const j = i + d;
      if (j < 0 || j >= p.length) return p;
      const n = [...p];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const filledSponsors = sponsors.filter((sp) => sp.name.trim() || sp.logo || sp.file);
  const [pay, setPay] = useState<PaymentDraft>({
    accounts: event?.payment?.accounts.length ? event.payment.accounts : [emptyAccount()],
    qris: event?.payment?.qris ?? "",
    note: event?.payment?.note ?? "",
  });
  const [qrisFile, setQrisFile] = useState<File | null>(null);
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [routeFile, setRouteFile] = useState<File | null>(null);
  const [bibFile, setBibFile] = useState<File | null>(null);
  const [certFile, setCertFile] = useState<File | null>(null);
  const [cert, setCert] = useState<CertDesign>(event?.certificate ?? defaultCert);
  const setC = (patch: Partial<CertDesign>) => setCert((c) => ({ ...c, ...patch }));
  const [preparing, setPreparing] = useState(false);

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const setCat = (i: number, k: keyof Cat, v: string) =>
    setCats((p) => p.map((c, j) => (j === i ? { ...c, [k]: v } : c)));

  async function submit(fd: FormData) {
    setPreparing(true);
    const payload = {
      title: f.title,
      subtitle: f.subtitle,
      date: f.date,
      dateLabel: f.date ? "" : f.dateLabel,
      location: f.location,
      meetingPoint: f.meetingPoint,
      gatherTime: f.gatherTime,
      description: f.description,
      registrationOpen: f.registrationOpen,
      closesAt: f.closesAt,
      payHours: f.payHours,
      waitlist: f.waitlist,
      waitlistMax: f.waitlistMax,
      paidTitle: f.paidTitle,
      paidBody: f.paidBody,
      published: f.published,
      wna: f.wna,
      payment: f.ownPayment ? pay : null,
      poster: f.poster,
      categories: cats.map((c) => ({ ...c, facilities: splitLines(c.facilities) })),
      rundown: splitPipe(f.rundown).map(([time, ...rest]) => ({ time, activity: rest.join(" | ") })),
      rules: splitLines(f.rules),
      faq,
      bibPrefix: f.bibPrefix,
      bibDesign: { theme: f.bibTheme, bg: f.bibBg, text: f.bibText, footer: f.bibFooter, hide: f.bibHide },
      certificate: f.certOn ? cert : null,
      sponsors: filledSponsors.map((sp) => ({ name: sp.name, logo: sp.logo, url: sp.url, tier: sp.tier, onBib: sp.onBib })),
      timing: {
        pin: f.timingPin,
        checkpoints: splitPipe(f.timingCps).map(([name, km]) => ({
          id: event?.timing?.checkpoints.find((c) => c.name === name)?.id ?? "",
          name,
          km: km ?? "",
        })),
      },
      form: {
        hidden,
        extra: extra.map((x) => ({ ...x, options: splitLines(x.options) })),
      },
      route: f.hasRoute
        ? {
            name: f.routeName,
            image: f.routeImage,
            distance: f.routeDistance,
            elevation: f.routeElevation,
            checkpoints: splitPipe(f.checkpoints).map(([name, km, note]) => ({ name, km: km ?? "", note })),
          }
        : null,
    };
    fd.set("data", JSON.stringify(payload));
    if (event) fd.set("originalSlug", event.slug);
    if (posterFile) fd.set("posterFile", await shrinkImage(posterFile, 1600));
    if (routeFile && f.hasRoute) fd.set("routeFile", await shrinkImage(routeFile, 2000));
    if (bibFile && f.bibTheme === "custom") fd.set("bibFile", await shrinkImage(bibFile, 2400));
    if (certFile && f.certOn) fd.set("certFile", await shrinkImage(certFile, 3508));
    if (qrisFile && f.ownPayment) fd.set("qrisFile", await shrinkImage(qrisFile, 1200));
    for (const [i, sp] of filledSponsors.entries()) {
      if (sp.file) fd.set(`sponsorFile${i}`, await shrinkLogo(sp.file));
    }
    setPreparing(false);
    startTransition(() => action(fd));
  }

  const busy = pending || preparing;

  return (
    <form action={submit} className="space-y-6">
      {(state.error || state.errors?.length) && (
        <div role="alert" className="rounded-xl border border-ember/30 bg-ember/5 px-4 py-3 text-sm text-ember-dark">
          <p className="font-semibold">{state.error}</p>
          {state.errors && state.errors.length > 0 && (
            <ul className="mt-1 list-disc pl-5">{state.errors.map((e) => <li key={e}>{e}</li>)}</ul>
          )}
        </div>
      )}

      {/* INFO DASAR */}
      <Section title="Info event">
        <Field label="Judul event" required>
          <input className="input" value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="mis. Latber Air Terjun Madakaripura" required />
        </Field>
        <Field label="Subjudul / tagline">
          <input className="input" value={f.subtitle} onChange={(e) => set("subtitle", e.target.value)} placeholder="mis. Latihan bersama Chapter III" />
        </Field>
        {!isNew && <p className="text-xs text-ink/50">Alamat halaman: /event/{event.slug} (tidak bisa diubah)</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tanggal event" hint="Kosongkan jika belum pasti">
            <input type="date" className="input" value={f.date} onChange={(e) => set("date", e.target.value)} />
          </Field>
          {!f.date && (
            <Field label="Keterangan waktu" hint='Tampil jika tanggal kosong, mis. "Januari 2027"'>
              <input className="input" value={f.dateLabel} onChange={(e) => set("dateLabel", e.target.value)} placeholder="Januari 2027" />
            </Field>
          )}
        </div>
        <Field label="Lokasi / area">
          <input className="input" value={f.location} onChange={(e) => set("location", e.target.value)} placeholder="mis. Taman Nasional Bromo Tengger Semeru" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
          <Field label="Titik kumpul / start">
            <input className="input" value={f.meetingPoint} onChange={(e) => set("meetingPoint", e.target.value)} placeholder="mis. Lava View, Cemoro Lawang" />
          </Field>
          <Field label="Jam kumpul">
            <input className="input" value={f.gatherTime} onChange={(e) => set("gatherTime", e.target.value)} placeholder="05.00 WIB" />
          </Field>
        </div>
        <Field label="Deskripsi">
          <textarea className="input" rows={4} value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="Ceritakan event-nya: rute, suasana, untuk siapa…" />
        </Field>
        <ImagePicker
          label="Poster event (opsional)"
          hint="Tampil di kartu event. Disarankan landscape."
          current={f.poster}
          file={posterFile}
          onFile={setPosterFile}
          onRemove={() => { set("poster", ""); setPosterFile(null); }}
        />
      </Section>

      {/* PENDAFTARAN */}
      <Section title="Pendaftaran & tampilan">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-ember" checked={f.registrationOpen} onChange={(e) => set("registrationOpen", e.target.checked)} />
          <span><b>Buka pendaftaran</b><br /><span className="text-ink/55">Peserta bisa daftar lewat website.</span></span>
        </label>
        {f.registrationOpen && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tutup pendaftaran tanggal" hint="Kosongkan = buka sampai kuota penuh / hari H">
              <input type="date" className="input" value={f.closesAt} onChange={(e) => set("closesAt", e.target.value)} />
            </Field>
            <Field label="Batas waktu bayar (jam)" hint="Belum upload bukti transfer lewat dari ini → slot dilepas untuk orang lain. 0 = tanpa batas.">
              <input className="input" inputMode="numeric" value={f.payHours} onChange={(e) => set("payHours", e.target.value.replace(/\D/g, "").slice(0, 3))} placeholder="24" />
            </Field>
          </div>
        )}
        {f.registrationOpen && (
          <div className="rounded-xl border border-ink/10 bg-sand/50 p-4">
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-ember" checked={f.waitlist} onChange={(e) => set("waitlist", e.target.checked)} />
              <span>
                <b>Buka waiting list saat kuota penuh</b><br />
                <span className="text-ink/55">
                  Pendaftar setelah kuota penuh tetap bisa isi formulir, tanpa bayar, dan dapat nomor antrean. Jika ada slot kosong,
                  tawarkan ke antrean teratas dari halaman detail peserta.
                </span>
              </span>
            </label>
            {f.waitlist && (
              <div className="mt-3 sm:w-72">
                <Field label="Maksimal antrean per kategori" hint="Kosongkan = tanpa batas">
                  <input className="input" inputMode="numeric" value={f.waitlistMax} onChange={(e) => set("waitlistMax", e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="mis. 50" />
                </Field>
              </div>
            )}
          </div>
        )}
        <div className="rounded-xl border border-ink/10 bg-sand/50 p-4">
          <p className="text-sm font-semibold">Pesan setelah pembayaran terverifikasi</p>
          <p className="mb-3 text-xs text-ink/55">
            Tampil di halaman cek pendaftaran peserta yang sudah lunas. Kosongkan untuk memakai teks bawaan. Bisa pakai{" "}
            <code>{"{nama}"}</code> <code>{"{kategori}"}</code> <code>{"{bib}"}</code> <code>{"{kumpul}"}</code>; link https://… otomatis bisa diklik
            (mis. link grup WA peserta).
          </p>
          <div className="space-y-3">
            <Field label="Judul">
              <input className="input" maxLength={80} value={f.paidTitle} onChange={(e) => set("paidTitle", e.target.value)} placeholder="Kamu resmi terdaftar ✅" />
            </Field>
            <Field label="Isi pesan">
              <textarea
                className="input"
                rows={5}
                maxLength={2000}
                value={f.paidBody}
                onChange={(e) => set("paidBody", e.target.value)}
                placeholder={"Pembayaran sudah diverifikasi. Info pengambilan race pack dan technical meeting akan dikabarkan via WhatsApp dan Instagram.\n\nKumpul {kumpul}. Sampai jumpa di jalur!"}
              />
            </Field>
          </div>
        </div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-ember" checked={f.published} onChange={(e) => set("published", e.target.checked)} />
          <span><b>Tampilkan di website</b><br /><span className="text-ink/55">Hilangkan centang untuk menyimpan sebagai draft.</span></span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-ember" checked={f.wna} onChange={(e) => set("wna", e.target.checked)} />
          <span>
            <b>Terima peserta WNA</b><br />
            <span className="text-ink/55">Formulir menanyakan kewarganegaraan (WNI/WNA). Biaya WNA bisa dibedakan per kategori, mis. karena tiket masuk taman nasional berbeda.</span>
          </span>
        </label>
      </Section>

      {/* REKENING */}
      <Section title="Rekening pembayaran">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-ember" checked={f.ownPayment} onChange={(e) => set("ownPayment", e.target.checked)} />
          <span>
            <b>Pakai rekening khusus untuk event ini</b><br />
            <span className="text-ink/55">
              Tanpa centang, peserta transfer ke rekening di <Link href="/admin/pengaturan#rekening" className="font-semibold text-ember underline">Admin → Pengaturan</Link>.
            </span>
          </span>
        </label>
        {f.ownPayment && <PaymentEditor value={pay} onChange={setPay} qrisFile={qrisFile} onQrisFile={setQrisFile} />}
      </Section>

      {/* KATEGORI */}
      <Section title="Kategori, jarak & biaya">
        {cats.map((c, i) => {
          const locked = lockedCategoryIds.includes(c.id);
          return (
            <div key={i} className="rounded-xl border border-ink/10 bg-sand/50 p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-display text-lg font-bold">Kategori {i + 1}</span>
                {cats.length > 1 && (
                  locked ? (
                    <span className="text-xs text-ink/45">Sudah ada pendaftar</span>
                  ) : (
                    <button type="button" onClick={() => setCats((p) => p.filter((_, j) => j !== i))} className="text-sm font-medium text-red-600 hover:underline">Hapus</button>
                  )
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nama kategori" required>
                  <input className="input" value={c.name} onChange={(e) => setCat(i, "name", e.target.value)} placeholder="mis. Trail 21K" required />
                </Field>
                <div className={`grid gap-3 ${f.wna ? "grid-cols-3" : "grid-cols-2"}`}>
                  <Field label={f.wna ? "Biaya WNI (Rp)" : "Biaya (Rp)"} required>
                    <input className="input" inputMode="numeric" value={c.price} onChange={(e) => setCat(i, "price", e.target.value.replace(/\D/g, ""))} placeholder="175000" required />
                  </Field>
                  {f.wna && (
                    <Field label="Biaya WNA (Rp)">
                      <input className="input" inputMode="numeric" value={c.priceWna} onChange={(e) => setCat(i, "priceWna", e.target.value.replace(/\D/g, ""))} placeholder="sama" />
                    </Field>
                  )}
                  <Field label="Kuota peserta" required>
                    <input className="input" inputMode="numeric" value={c.quota} onChange={(e) => setCat(i, "quota", e.target.value.replace(/\D/g, ""))} placeholder="75" required />
                  </Field>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                <Field label="Jarak (km)" required>
                  <input className="input" inputMode="decimal" value={c.distanceKm} onChange={(e) => setCat(i, "distanceKm", e.target.value)} placeholder="21" required />
                </Field>
                <Field label="Elevasi (m)">
                  <input className="input" inputMode="numeric" value={c.elevationM} onChange={(e) => setCat(i, "elevationM", e.target.value.replace(/\D/g, ""))} placeholder="1200" />
                </Field>
                <Field label="Cut-off (jam)">
                  <input className="input" inputMode="decimal" value={c.cutoffHours} onChange={(e) => setCat(i, "cutoffHours", e.target.value)} placeholder="6" />
                </Field>
                <Field label="Usia min.">
                  <input className="input" inputMode="numeric" value={c.minAge} onChange={(e) => setCat(i, "minAge", e.target.value.replace(/\D/g, ""))} placeholder="—" />
                </Field>
                <Field label="Usia maks.">
                  <input className="input" inputMode="numeric" value={c.maxAge} onChange={(e) => setCat(i, "maxAge", e.target.value.replace(/\D/g, ""))} placeholder="—" />
                </Field>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="Keterangan singkat">
                  <textarea className="input" rows={3} value={c.description} onChange={(e) => setCat(i, "description", e.target.value)} placeholder="mis. Cocok untuk pemula, rute sabana" />
                </Field>
                <Field label="Fasilitas" hint="Satu fasilitas per baris">
                  <textarea className="input" rows={3} value={c.facilities} onChange={(e) => setCat(i, "facilities", e.target.value)} placeholder={"Tiket masuk\nSnack di checkpoint\nDokumentasi"} />
                </Field>
              </div>
            </div>
          );
        })}
        <button type="button" onClick={() => setCats((p) => [...p, emptyCat()])} className="btn-ghost w-full">+ Tambah kategori</button>
      </Section>

      {/* FORMULIR PENDAFTARAN */}
      <Section title="Formulir pendaftaran">
        <p className="-mt-2 text-sm text-ink/60">
          Atur kolom yang ditanyakan ke peserta untuk event ini. Nama, jenis kelamin, tanggal lahir, kota, WhatsApp, dan email selalu ditanyakan.
        </p>
        <div>
          <span className="label">Kolom standar (centang = ditanyakan)</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(optionalFields) as OptionalField[]).map((k) => (
              <label key={k} className="flex items-center gap-3 rounded-lg border border-ink/10 bg-white px-3 py-2.5 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-ember"
                  checked={!hidden.includes(k)}
                  onChange={(e) => setHidden((p) => (e.target.checked ? p.filter((x) => x !== k) : [...p, k]))}
                />
                {optionalFields[k]}
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <span className="label">Pertanyaan tambahan</span>
          {extra.length === 0 && <p className="text-sm text-ink/50">Belum ada. Contoh: link kualifikasi Strava, ukuran sepatu, pilihan transport.</p>}
          {extra.map((x, i) => (
            <div key={i} className="rounded-xl border border-ink/10 bg-sand/50 p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-semibold">Pertanyaan {i + 1}</span>
                <button type="button" onClick={() => setExtra((p) => p.filter((_, j) => j !== i))} className="text-sm font-medium text-red-600 hover:underline">Hapus</button>
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_170px]">
                <Field label="Pertanyaan / judul kolom" required>
                  <input className="input" value={x.label} onChange={(e) => setX(i, { label: e.target.value })} placeholder="mis. Link kualifikasi" required />
                </Field>
                <Field label="Jenis jawaban">
                  <select className="input" value={x.type} onChange={(e) => setX(i, { type: e.target.value as ExtraField["type"] })}>
                    <option value="text">Teks singkat</option>
                    <option value="url">Link (URL)</option>
                    <option value="textarea">Teks panjang</option>
                    <option value="select">Pilihan</option>
                  </select>
                </Field>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="Keterangan untuk peserta">
                  <input className="input" value={x.help} onChange={(e) => setX(i, { help: e.target.value })} placeholder="mis. Link akun Strava atau hasil race" />
                </Field>
                <Field label="Contoh isian (placeholder)">
                  <input className="input" value={x.placeholder} onChange={(e) => setX(i, { placeholder: e.target.value })} placeholder="mis. https://www.strava.com/athletes/…" />
                </Field>
              </div>
              {x.type === "select" && (
                <div className="mt-3">
                  <Field label="Pilihan jawaban" hint="Satu pilihan per baris">
                    <textarea className="input" rows={3} value={x.options} onChange={(e) => setX(i, { options: e.target.value })} placeholder={"Bawa kendaraan sendiri\nIkut rombongan"} />
                  </Field>
                </div>
              )}
              <label className="mt-3 flex items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-ember" checked={x.required} onChange={(e) => setX(i, { required: e.target.checked })} />
                Wajib diisi
              </label>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setExtra((p) => [...p, { id: "", label: "", type: "text", required: false, help: "", placeholder: "", options: "" }])}
            className="btn-ghost w-full"
          >
            + Tambah pertanyaan
          </button>
        </div>
      </Section>

      {/* RUTE */}
      <Section title="Informasi rute">
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-ember" checked={f.hasRoute} onChange={(e) => set("hasRoute", e.target.checked)} />
          <b>Tampilkan bagian informasi rute</b>
        </label>
        {f.hasRoute && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Nama rute">
                <input className="input" value={f.routeName} onChange={(e) => set("routeName", e.target.value)} placeholder="Lingkar Kaldera Bromo" />
              </Field>
              <Field label="Jarak (teks)">
                <input className="input" value={f.routeDistance} onChange={(e) => set("routeDistance", e.target.value)} placeholder="35,69 km" />
              </Field>
              <Field label="Elevasi (teks)">
                <input className="input" value={f.routeElevation} onChange={(e) => set("routeElevation", e.target.value)} placeholder="2.912 m+" />
              </Field>
            </div>
            <ImagePicker
              label="Gambar peta rute / profil elevasi"
              current={f.routeImage}
              file={routeFile}
              onFile={setRouteFile}
              onRemove={() => { set("routeImage", ""); setRouteFile(null); }}
            />
            <Field label="Titik penting / checkpoint" hint="Satu per baris, format: Nama | KM | Keterangan">
              <textarea className="input font-mono text-[13px]" rows={4} value={f.checkpoints} onChange={(e) => set("checkpoints", e.target.value)} placeholder={"Start — Lava View | 0 | Start 05.30\nJemplang | 15,50 | Water station & snack\nFinish — Lava View | 35,69"} />
            </Field>
          </>
        )}
      </Section>

      {/* TIMING */}
      <Section title="Timing & hasil lomba">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Huruf depan BIB" hint={`Nomor BIB jadi ${(f.bibPrefix || f.title.trim()[0] || "A").toUpperCase()}001, ${(f.bibPrefix || f.title.trim()[0] || "A").toUpperCase()}002, …`}>
            <input className="input uppercase" maxLength={2} value={f.bibPrefix} onChange={(e) => set("bibPrefix", e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))} placeholder="mis. B" />
          </Field>
          <Field label="PIN petugas scan" hint="4–8 angka. Dibagikan ke panitia di start/checkpoint/finish.">
            <input className="input font-mono tracking-widest" inputMode="numeric" maxLength={8} value={f.timingPin} onChange={(e) => set("timingPin", e.target.value.replace(/\D/g, ""))} placeholder="mis. 2026" />
          </Field>
        </div>
        <Field label="Checkpoint timing" hint="Titik scan di tengah rute (selain start & finish). Satu per baris: Nama | KM">
          <textarea className="input font-mono text-[13px]" rows={3} value={f.timingCps} onChange={(e) => set("timingCps", e.target.value)} placeholder={"Jemplang | 15,50"} />
        </Field>
        {!isNew && (
          <p className="text-sm text-ink/60">
            Halaman scan petugas: <Link href={`/timing/${event.slug}`} target="_blank" className="font-semibold text-ember underline">/timing/{event.slug}</Link> · Kelola hasil di{" "}
            <Link href={`/admin/hasil?event=${event.slug}`} className="font-semibold text-ember underline">Admin → Hasil</Link>
          </p>
        )}
      </Section>

      {/* SPONSOR */}
      <Section title="Sponsor & partner">
        <p className="-mt-2 text-sm text-ink/60">
          Logo tampil di halaman event. Centang <b>Cetak di BIB</b> untuk sponsor yang logonya ikut dicetak kecil di BIB.
          Pakai logo PNG transparan. Di BIB logo tampil langsung di atas warna latar, jadi untuk tema gelap pakai versi logo putih/terang.
        </p>
        {sponsors.map((sp, i) => {
          const preview = sp.file ? URL.createObjectURL(sp.file) : sp.logo;
          return (
            <div key={i} className="rounded-xl border border-ink/10 bg-sand/50 p-4">
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="shrink-0">
                  <label className="flex h-24 w-36 cursor-pointer items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-ink/15 bg-white p-2 text-center text-xs text-ink/45 hover:border-ember/50">
                    {preview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={preview} alt="" className="max-h-full max-w-full object-contain" />
                    ) : (
                      "+ Upload logo"
                    )}
                    <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => setSp(i, { file: e.target.files?.[0] ?? null })} />
                  </label>
                  {preview && (
                    <button type="button" onClick={() => setSp(i, { logo: "", file: null })} className="mt-1 text-xs text-red-600 hover:underline">Hapus logo</button>
                  )}
                </div>
                <div className="grid flex-1 gap-3 sm:grid-cols-2">
                  <input className="input" value={sp.name} onChange={(e) => setSp(i, { name: e.target.value })} placeholder="Nama sponsor" maxLength={80} />
                  <select className="input" value={sp.tier} onChange={(e) => setSp(i, { tier: e.target.value as SponsorTier })}>
                    {(Object.entries(sponsorTiers) as [SponsorTier, string][]).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                  <input className="input sm:col-span-2" value={sp.url} onChange={(e) => setSp(i, { url: e.target.value })} placeholder="Link website / Instagram (opsional)" />
                  <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input type="checkbox" className="h-4 w-4 accent-ember" checked={sp.onBib} onChange={(e) => setSp(i, { onBib: e.target.checked })} />
                      Cetak di BIB
                    </label>
                    <div className="flex items-center gap-3 text-sm">
                      <button type="button" onClick={() => moveSp(i, -1)} disabled={i === 0} className="text-ink/50 hover:text-ink disabled:opacity-30" aria-label="Naikkan">↑</button>
                      <button type="button" onClick={() => moveSp(i, 1)} disabled={i === sponsors.length - 1} className="text-ink/50 hover:text-ink disabled:opacity-30" aria-label="Turunkan">↓</button>
                      <button type="button" onClick={() => setSponsors((p) => p.filter((_, j) => j !== i))} className="font-medium text-red-600 hover:underline">Hapus</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => setSponsors((p) => [...p, { name: "", logo: "", url: "", tier: "sponsor", onBib: true, file: null }])}
          className="btn-ghost w-full"
        >
          + Tambah sponsor
        </button>
      </Section>

      {/* DESAIN BIB */}
      <Section title="Desain BIB">
        <div className="grid gap-6 md:grid-cols-[1fr_minmax(0,340px)]">
          <div className="space-y-4">
            <div>
              <span className="label">Tema</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {([
                  ["kaldera", "Kaldera", "bg-kaldera"],
                  ["malam", "Malam", "bg-ink"],
                  ["terang", "Terang", "bg-white"],
                  ["custom", "Desain sendiri", "bg-[repeating-linear-gradient(45deg,#ece6dc_0_8px,#fff_8px_16px)]"],
                ] as const).map(([id, label, swatch]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => set("bibTheme", id)}
                    className={`rounded-xl border-2 p-2 text-left text-sm font-medium transition ${f.bibTheme === id ? "border-ember" : "border-ink/10 hover:border-ink/25"}`}
                  >
                    <span className={`mb-1.5 block h-8 rounded-lg border border-ink/10 ${swatch}`} />
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {f.bibTheme === "custom" && (
              <>
                <ImagePicker
                  label="Background BIB"
                  hint="Ukuran ideal 2000 × 1400 px (A5 mendatar). Sisakan area kosong di tengah untuk nomor & kanan untuk QR."
                  current={f.bibBg}
                  file={bibFile}
                  onFile={setBibFile}
                  onRemove={() => { set("bibBg", ""); setBibFile(null); }}
                />
                <Field label="Warna tulisan">
                  <select className="input sm:w-60" value={f.bibText} onChange={(e) => set("bibText", e.target.value as "light" | "dark")}>
                    <option value="light">Putih (untuk background gelap)</option>
                    <option value="dark">Hitam (untuk background terang)</option>
                  </select>
                </Field>
              </>
            )}
            <div>
              <span className="label">Tampilkan di BIB</span>
              <p className="mb-2 text-xs text-ink/55">Hilangkan centang untuk bagian yang sudah ada di gambar background. Nomor BIB selalu tampil.</p>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {(Object.entries(bibParts) as [BibPart, string][]).map(([part, label]) => (
                  <label key={part} className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 accent-ember"
                      checked={!f.bibHide.includes(part)}
                      onChange={(e) => set("bibHide", e.target.checked ? f.bibHide.filter((x) => x !== part) : [...f.bibHide, part])}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              {f.bibHide.includes("qr") && (
                <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
                  ⚠️ Tanpa QR, panitia timing tidak bisa scan kamera — catat waktu dengan ketik nomor BIB manual.
                </p>
              )}
            </div>
            <Field label="Teks bawah (opsional)" hint="mis. nama sponsor atau tagline event">
              <input className="input" value={f.bibFooter} onChange={(e) => set("bibFooter", e.target.value)} placeholder="mis. Didukung oleh …" maxLength={60} />
            </Field>
          </div>
          <div>
            <span className="label">Pratinjau</span>
            <BibCard
              bib={`${(f.bibPrefix || f.title.trim()[0] || "A").toUpperCase()}001`}
              name="NAMA PESERTA"
              category={cats[0]?.name || "Kategori"}
              eventTitle={f.title || "Nama Event"}
              design={{
                theme: f.bibTheme,
                bg: bibFile ? URL.createObjectURL(bibFile) : f.bibBg,
                text: f.bibText,
                footer: f.bibFooter,
                hide: f.bibHide,
              }}
              sponsors={filledSponsors.map((sp) => ({ name: sp.name, onBib: sp.onBib, logo: sp.file ? URL.createObjectURL(sp.file) : sp.logo }))}
              qr={<QrPlaceholder />}
            />
            {!f.bibHide.includes("qr") && <p className="mt-2 text-xs text-ink/50">QR asli berisi nomor BIB tiap peserta.</p>}
          </div>
        </div>
      </Section>

      {/* E-SERTIFIKAT */}
      <Section title="E-sertifikat">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-ember" checked={f.certOn} onChange={(e) => set("certOn", e.target.checked)} />
          <span>
            <b>Pakai desain sertifikat sendiri</b>
            <br />
            <span className="text-ink/55">
              Tanpa centang, sertifikat memakai template bawaan ALTI. Sertifikat bisa diunduh peserta setelah hasil lomba ditampilkan (menu
              Hasil): finisher dapat waktu &amp; peringkat, DNF / over COT dapat sertifikat peserta.
            </span>
          </span>
        </label>
        {f.certOn && (
          <div className="grid gap-6 md:grid-cols-[1fr_minmax(0,420px)]">
            <div className="space-y-4">
              <ImagePicker
                label="Desain sertifikat (kosong)"
                hint="A4 mendatar, ideal 3508 × 2480 px. Sudah berisi logo, judul, tanda tangan & sponsor — kosongkan area nama dan keterangan."
                current={cert.bg ?? ""}
                file={certFile}
                onFile={setCertFile}
                onRemove={() => { setC({ bg: undefined }); setCertFile(null); }}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Warna tulisan">
                  <div className="flex items-center gap-2">
                    <input type="color" value={cert.color} onChange={(e) => setC({ color: e.target.value })} className="h-10 w-14 cursor-pointer rounded-lg border border-ink/15" />
                    <input className="input font-mono" value={cert.color} maxLength={7} onChange={(e) => setC({ color: e.target.value })} />
                  </div>
                </Field>
                <Field label={`Ukuran tulisan: ${cert.size}%`}>
                  <input type="range" min={60} max={160} value={cert.size} onChange={(e) => setC({ size: Number(e.target.value) })} className="w-full accent-ember" />
                </Field>
                <Field label={`Posisi nama: ${cert.nameY}% dari atas`}>
                  <input type="range" min={5} max={95} value={cert.nameY} onChange={(e) => setC({ nameY: Number(e.target.value) })} className="w-full accent-ember" />
                </Field>
                <Field label={`Posisi keterangan: ${cert.detailY}% dari atas`}>
                  <input type="range" min={5} max={95} value={cert.detailY} onChange={(e) => setC({ detailY: Number(e.target.value) })} className="w-full accent-ember" />
                </Field>
              </div>
              <div>
                <span className="label">Keterangan yang ditulis</span>
                <p className="mb-2 text-xs text-ink/55">Centang = tampil. Teks label bisa diganti (mis. &quot;Waktu&quot; → &quot;Finish time&quot;). Kosongkan untuk pakai bawaan.</p>
                <div className="space-y-2">
                  {(Object.entries(certParts) as [CertPart, string][]).map(([part, title]) => {
                    const shown = !(cert.hide ?? []).includes(part);
                    const keys: CertLabel[] = part === "label" ? ["finisher", "peserta"] : part === "category" ? [] : [part];
                    return (
                      <div key={part} className="flex flex-wrap items-center gap-2 rounded-xl border border-ink/10 px-3 py-2">
                        <label className="flex min-w-[9rem] items-center gap-2 text-sm font-medium">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-ember"
                            checked={shown}
                            onChange={(e) => {
                              const hide = cert.hide ?? [];
                              setC({ hide: e.target.checked ? hide.filter((x) => x !== part) : [...hide, part] });
                            }}
                          />
                          {title}
                        </label>
                        {keys.length === 0 ? (
                          <span className="text-xs text-ink/45">nama kategori otomatis</span>
                        ) : (
                          keys.map((k) => (
                            <input
                              key={k}
                              disabled={!shown}
                              aria-label={`Teks label ${k}`}
                              className="input min-w-0 flex-1 py-1.5 text-sm disabled:opacity-40"
                              maxLength={40}
                              placeholder={certLabelDefaults[k]}
                              value={cert.labels?.[k] ?? ""}
                              onChange={(e) => setC({ labels: { ...cert.labels, [k]: e.target.value } })}
                            />
                          ))
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <div>
              <span className="label">Pratinjau (contoh finisher)</span>
              <CustomCertificate
                design={{ ...cert, bg: certFile ? URL.createObjectURL(certFile) : cert.bg }}
                data={{
                  name: "Nama Peserta Lengkap",
                  kind: "finisher",
                  category: cats[0]?.name || "Kategori",
                  time: "05:12:33",
                  rank: "3",
                  genderRank: "2 (putra)",
                  pace: "8:55 /km",
                  bib: `${(f.bibPrefix || f.title.trim()[0] || "A").toUpperCase()}001`,
                }}
                className="rounded-lg border border-ink/10"
              />
              {!cert.bg && !certFile && <p className="mt-2 text-xs text-ember">Upload desain dulu — tanpa gambar, peserta tetap dapat template bawaan.</p>}
            </div>
          </div>
        )}
      </Section>

      {/* RUNDOWN & KETENTUAN */}
      <Section title="Rundown & ketentuan">
        <Field label="Rundown" hint="Satu per baris, format: Jam | Kegiatan">
          <textarea className="input font-mono text-[13px]" rows={4} value={f.rundown} onChange={(e) => set("rundown", e.target.value)} placeholder={"05.00 | Briefing & pemanasan\n05.30 | Start\n12.00 | Batas finish"} />
        </Field>
        <Field label="Ketentuan peserta" hint="Satu ketentuan per baris">
          <textarea className="input" rows={5} value={f.rules} onChange={(e) => set("rules", e.target.value)} placeholder={"Peserta wajib sehat\nWajib membawa air minum minimal 1 liter"} />
        </Field>
      </Section>

      {/* FAQ */}
      <Section title="Pertanyaan umum (FAQ)">
        {faq.map((q, i) => (
          <div key={i} className="rounded-xl border border-ink/10 bg-sand/50 p-4">
            <div className="mb-2 flex justify-between">
              <span className="text-sm font-semibold">Pertanyaan {i + 1}</span>
              <button type="button" onClick={() => setFaq((p) => p.filter((_, j) => j !== i))} className="text-sm font-medium text-red-600 hover:underline">Hapus</button>
            </div>
            <input className="input" value={q.q} onChange={(e) => setFaq((p) => p.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)))} placeholder="Pertanyaan" />
            <textarea className="input mt-2" rows={2} value={q.a} onChange={(e) => setFaq((p) => p.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))} placeholder="Jawaban" />
          </div>
        ))}
        <button type="button" onClick={() => setFaq((p) => [...p, { q: "", a: "" }])} className="btn-ghost w-full">+ Tambah pertanyaan</button>
      </Section>

      <div className="sticky bottom-0 -mx-5 border-t border-ink/10 bg-sand/95 px-5 py-4 backdrop-blur">
        <div className="flex items-center justify-end gap-3">
          <Link href="/admin/event" className="btn-ghost">Batal</Link>
          <button disabled={busy} className="btn-primary px-8 py-3">
            {busy ? "Menyimpan…" : isNew ? "Buat event" : "Simpan perubahan"}
          </button>
        </div>
      </div>
    </form>
  );
}

function QrPlaceholder() {
  return (
    <svg viewBox="0 0 21 21" shapeRendering="crispEdges" aria-hidden>
      <rect width="21" height="21" fill="#fff" />
      {[[0, 0], [14, 0], [0, 14]].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y} width="7" height="7" fill="#0c0b1d" />
          <rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" />
          <rect x={x + 2} y={y + 2} width="3" height="3" fill="#0c0b1d" />
        </g>
      ))}
      {[[9, 2], [10, 4], [8, 9], [12, 10], [9, 12], [15, 9], [17, 12], [11, 15], [14, 17], [18, 16], [16, 19], [10, 18]].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="2" height="2" fill="#0c0b1d" />
      ))}
    </svg>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card space-y-4 p-6">
      <h2 className="text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">
        {label}
        {required && <span className="text-ember"> *</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink/50">{hint}</span>}
    </label>
  );
}

function ImagePicker(props: {
  label: string;
  hint?: string;
  current: string;
  file: File | null;
  onFile: (f: File | null) => void;
  onRemove: () => void;
}) {
  const preview = props.file ? URL.createObjectURL(props.file) : props.current;
  return (
    <div>
      <span className="label">{props.label}</span>
      <div className="flex items-center gap-4">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="" className="h-20 w-28 rounded-lg border border-ink/10 object-cover" />
        ) : (
          <div className="flex h-20 w-28 items-center justify-center rounded-lg border-2 border-dashed border-ink/15 text-xs text-ink/40">Belum ada</div>
        )}
        <div className="flex flex-col gap-1.5 text-sm">
          <label className="btn-ghost cursor-pointer py-1.5">
            {preview ? "Ganti gambar" : "Pilih gambar"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => props.onFile(e.target.files?.[0] ?? null)} />
          </label>
          {preview && <button type="button" onClick={props.onRemove} className="text-left text-xs text-red-600 hover:underline">Hapus gambar</button>}
        </div>
      </div>
      {props.hint && <p className="mt-1 text-xs text-ink/50">{props.hint}</p>}
    </div>
  );
}
