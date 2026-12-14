import Link from "next/link";
import { crewRoles, raceDayReached, resultsOfficial, resultsVisible } from "@/content/site";
import { tanggal } from "@/lib/format";
import { requireAdmin } from "@/lib/auth";
import { getAllEvents } from "@/lib/events";
import { db } from "@/lib/db";
import { computeResults, formatDuration, gunTimes, statusLabelResult, type ResultStatus } from "@/lib/results";
import {
  addCrewAction,
  assignBibsAction,
  deleteCrewAction,
  deleteTimingAction,
  saveRunnerResultAction,
  setGunAction,
  setResultsVisibilityAction,
} from "@/app/actions";
import { AdminBar } from "../AdminBar";
import { EventSelect } from "../EventSelect";
import { CrewShare } from "./CrewShare";

export const dynamic = "force-dynamic";

const statusCls: Record<ResultStatus, string> = {
  FINISHED: "bg-emerald-100 text-emerald-900",
  OVER_COT: "bg-amber-100 text-amber-900",
  RACING: "bg-sky-100 text-sky-900",
  NOT_STARTED: "bg-ink/5 text-ink/60",
  DNF: "bg-red-100 text-red-900",
  DNS: "bg-ink/10 text-ink/70",
  DQ: "bg-red-200 text-red-950",
};

/** epoch ms → "HH:MM:SS" WIB */
const hms = (ms: number | null | undefined) =>
  ms ? new Date(ms + 7 * 3600_000).toISOString().slice(11, 19) : "";

export default async function AdminResultsPage({ searchParams }: PageProps<"/admin/hasil">) {
  await requireAdmin();
  const sp = await searchParams;
  const events = await getAllEvents();
  const event = (typeof sp.event === "string" && events.find((e) => e.slug === sp.event)) || events.find((e) => e.registration.open) || events[0];
  if (!event) {
    return (
      <>
        <AdminBar />
        <p className="p-10 text-center text-ink/60">Belum ada event.</p>
      </>
    );
  }

  const [regs, records] = await Promise.all([db.list(event.slug), db.listTiming(event.slug)]);
  const results = computeResults(event, regs, records);
  const paidNoBib = regs.filter((r) => r.status === "paid" && !r.bib).length;
  const guns = gunTimes(records);
  const cps = event.timing?.checkpoints ?? [];
  const counts = results.reduce<Record<string, number>>((a, r) => ((a[r.status] = (a[r.status] ?? 0) + 1), a), {});
  const recent = [...records].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 30);
  const nameByBib = new Map(results.map((r) => [r.bib, r.name]));
  const show = event.results?.show === true;
  const auto = event.results?.auto !== false;
  const visible = resultsVisible(event);
  const dayReached = raceDayReached(event);
  const official = resultsOfficial(event);
  const hariH = event.date ? tanggal(event.date) : "";

  return (
    <>
      <AdminBar />
      <div className="mx-auto max-w-7xl px-5 py-8">
        <p className="eyebrow">Timing & hasil</p>
        <EventSelect value={event.slug} options={events.map((e) => ({ slug: e.slug, title: e.title }))} basePath="/admin/hasil" />

        {/* AKSI CEPAT */}
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={`/timing/${event.slug}`} target="_blank" className="btn-primary">📷 Buka halaman scan</Link>
          <Link href={`/admin/bib?event=${event.slug}`} className="btn-ghost">🖨 Cetak BIB + QR</Link>
          {visible && <Link href={`/event/${event.slug}/hasil`} target="_blank" className="btn-ghost">Lihat hasil publik ↗</Link>}
          {paidNoBib > 0 && (
            <form action={assignBibsAction}>
              <input type="hidden" name="slug" value={event.slug} />
              <button className="btn bg-amber-300 text-amber-950 hover:bg-amber-200">Buat BIB untuk {paidNoBib} peserta lunas</button>
            </form>
          )}
        </div>
        {!event.timing?.pin && (
          <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200">
            PIN petugas scan belum diatur. Atur di <Link href={`/admin/event/${event.slug}`} className="font-semibold underline">Edit event → Timing & hasil</Link> supaya panitia di checkpoint bisa scan tanpa password admin.
          </p>
        )}

        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {/* TAMPILAN HASIL */}
          <section className="card p-5">
            <h2 className="text-xl font-bold">Halaman hasil</h2>
            <div className="mt-3 space-y-3 text-sm">
              {event.date && event.timing && (
                <Toggle
                  slug={event.slug}
                  field="auto"
                  on={auto}
                  label="Otomatis tampil di hari H"
                  hint={`Hasil live muncul sendiri mulai ${hariH} pukul 00.00 WIB.`}
                />
              )}
              <Toggle
                slug={event.slug}
                field="show"
                on={show}
                label="Tampilkan sekarang"
                hint={show ? "Hasil tampil di website sekarang juga." : "Nyalakan untuk menampilkan sebelum hari H (mis. uji coba)."}
              />
              <Toggle
                slug={event.slug}
                field="official"
                on={official}
                disabled={!dayReached}
                label="Hasil resmi (official)"
                hint={dayReached ? "Peserta tanpa catatan finish otomatis DNF / DNS, e-sertifikat bisa diunduh." : `Terkunci sampai hari H (${hariH}).`}
              />
              <p className={`rounded-lg px-3 py-2 text-xs ${visible ? "bg-emerald-50 text-emerald-900" : "bg-sand text-ink/60"}`}>
                {visible
                  ? `Status: hasil ${official ? "resmi" : "LIVE"} tampil di website.`
                  : auto && event.date && event.timing
                    ? `Status: tersembunyi — otomatis tampil ${hariH}.`
                    : "Status: tersembunyi dari publik."}
              </p>
            </div>
          </section>

          {/* GUN START */}
          <section className="card p-5">
            <h2 className="text-xl font-bold">Gun start</h2>
            <p className="mt-1 text-sm text-ink/60">
              {guns["*"] ? `Semua kategori: ${hms(guns["*"])} WIB` : "Belum ada gun start."}
              {event.categories.filter((c) => guns[c.id]).map((c) => ` · ${c.name}: ${hms(guns[c.id])}`)}
            </p>
            <form action={setGunAction} className="mt-3 flex flex-wrap items-end gap-2">
              <input type="hidden" name="slug" value={event.slug} />
              {event.categories.length > 1 && (
                <select name="category" className="input w-auto py-2">
                  <option value="*">Semua kategori</option>
                  {event.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              )}
              <input name="time" type="time" step={1} required className="input w-36 py-2" defaultValue={hms(guns["*"]) || "05:30:00"} />
              <button className="btn-ghost py-2">Simpan</button>
            </form>
            <p className="mt-2 text-xs text-ink/50">Biasanya ditekan dari HP di garis start. Isi di sini untuk koreksi manual.</p>
          </section>

          {/* RINGKASAN */}
          <section className="card p-5">
            <h2 className="text-xl font-bold">Ringkasan</h2>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {(["FINISHED", "RACING", "OVER_COT", "DNF", "DNS", "DQ"] as ResultStatus[]).map((s) => (
                <div key={s} className="rounded-lg bg-sand p-2">
                  <div className="font-display text-2xl font-bold">{counts[s] ?? 0}</div>
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-ink/55">{statusLabelResult[s]}</div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* TABEL HASIL */}
        <section className="card mt-6 overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead className="border-b border-ink/10 bg-sand/60 text-left text-xs uppercase tracking-wider text-ink/55">
              <tr>
                <th className="px-3 py-3">#</th>
                <th className="px-3 py-3">BIB</th>
                <th className="px-3 py-3">Nama</th>
                <th className="px-3 py-3">Start</th>
                {cps.map((c) => <th key={c.id} className="px-3 py-3">{c.name}</th>)}
                <th className="px-3 py-3">Finish</th>
                <th className="px-3 py-3">Waktu</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/5">
              {results.length === 0 && (
                <tr><td colSpan={8 + cps.length} className="px-4 py-10 text-center text-ink/50">Belum ada peserta lunas dengan BIB.</td></tr>
              )}
              {results.map((r) => {
                const reg = regs.find((x) => x.code === r.code)!;
                const formId = `f-${r.bib}`;
                const cpAbs = (id: string) => (r.splits[id] !== null && r.startMs !== null ? r.startMs + r.splits[id]! : null);
                return (
                  <tr key={r.code} className="align-middle hover:bg-sand/40">
                    <td className={`px-3 py-2 font-display text-lg font-bold ${r.rank ? "text-ink" : "text-ink/45"}`} title={r.rank ? "Peringkat resmi" : r.position ? "Posisi sementara (masih di jalur)" : undefined}>{r.rank ?? r.position ?? "–"}</td>
                    <td className="px-3 py-2 font-display text-lg font-bold">{r.bib}</td>
                    <td className="px-3 py-2">
                      <div className="font-medium">{r.name}</div>
                      <div className="text-xs text-ink/50">{r.gender === "L" ? "Putra" : "Putri"} · {r.categoryName}</div>
                    </td>
                    <td className="px-3 py-2"><TimeInput form={formId} name="start" value={hms(reg ? (records.some((x) => x.bib === r.bib && x.point === "start") ? r.startMs : null) : null)} placeholder={hms(r.startMs)} /></td>
                    {cps.map((c) => (
                      <td key={c.id} className="px-3 py-2"><TimeInput form={formId} name={`cp:${c.id}`} value={hms(cpAbs(c.id))} /></td>
                    ))}
                    <td className="px-3 py-2"><TimeInput form={formId} name="finish" value={hms(r.finishMs)} /></td>
                    <td className="whitespace-nowrap px-3 py-2 font-mono font-semibold">{formatDuration(r.chipMs)}</td>
                    <td className="px-3 py-2">
                      <select form={formId} name="race_status" defaultValue={reg?.race_status ?? ""} className="rounded-lg border border-ink/15 bg-white px-2 py-1 text-xs">
                        <option value="">Otomatis</option>
                        <option value="DNF">DNF</option>
                        <option value="DNS">DNS</option>
                        <option value="DQ">DQ</option>
                      </select>
                      <div className={`chip mt-1 ${statusCls[r.status]}`}>{statusLabelResult[r.status]}</div>
                    </td>
                    <td className="px-3 py-2">
                      <form id={formId} action={saveRunnerResultAction}>
                        <input type="hidden" name="slug" value={event.slug} />
                        <input type="hidden" name="bib" value={r.bib} />
                        <input type="hidden" name="code" value={r.code} />
                        <button className="btn-ghost px-3 py-1.5 text-xs">Simpan</button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
        <p className="mt-2 text-xs text-ink/50">
          Jam ditulis HH:MM:SS (WIB). Start kosong = pakai gun start. Mengubah jam = koreksi manual (mengalahkan hasil scan). Mengosongkan jam = hapus catatan di titik itu.
        </p>

        {/* CATATAN SCAN TERBARU */}
        <section className="card mt-6 p-5">
          <h2 className="text-xl font-bold">Catatan masuk terbaru</h2>
          {recent.length === 0 ? (
            <p className="mt-2 text-sm text-ink/55">Belum ada catatan scan.</p>
          ) : (
            <ul className="mt-3 divide-y divide-ink/5 text-sm">
              {recent.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-2">
                  <span className="w-24 font-mono text-xs text-ink/55">{hms(t.time_ms)}</span>
                  <span className="w-20 font-display text-lg font-bold">{t.point === "gun" ? "GUN" : t.bib}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {t.point === "gun" ? "Gun start" : nameByBib.get(t.bib) ?? <span className="text-amber-700">BIB tidak terdaftar</span>}
                    <span className="text-ink/45"> · {t.point === "start" ? "Start" : t.point === "finish" ? "Finish" : t.point.startsWith("cp:") ? cps.find((c) => `cp:${c.id}` === t.point)?.name ?? t.point : ""} · {t.source === "manual" ? "manual" : t.device}</span>
                  </span>
                  <form action={deleteTimingAction}>
                    <input type="hidden" name="id" value={t.id} />
                    <input type="hidden" name="slug" value={event.slug} />
                    <button className="text-xs text-red-600 hover:underline">Hapus</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* PANITIA / SWEEPER */}
        <section id="panitia" className="card mt-6 p-5">
          <h2 className="text-xl font-bold">Sertifikat panitia / sweeper</h2>
          <p className="mt-1 text-sm text-ink/60">
            Untuk sweeper, marshal, medis, dll. Mereka <b>tidak</b> masuk hasil lomba — hanya dapat e-sertifikat dengan desain yang sama (label FINISHER diganti perannya).
          </p>
          <form action={addCrewAction} className="mt-4 grid gap-3 md:grid-cols-[1fr_220px]">
            <input type="hidden" name="slug" value={event.slug} />
            <label className="block">
              <span className="label">Nama (satu per baris)</span>
              <textarea name="names" required rows={4} className="input" placeholder={"Budi Santoso\nAgus Wijaya\n…"} />
            </label>
            <div className="space-y-3">
              <label className="block">
                <span className="label">Peran</span>
                <input name="role" list="crew-roles" defaultValue="Sweeper" maxLength={40} className="input" />
                <datalist id="crew-roles">{crewRoles.map((x) => <option key={x} value={x} />)}</datalist>
              </label>
              <label className="block">
                <span className="label">Kategori (opsional)</span>
                <select name="category" className="input" defaultValue="">
                  <option value="">– Semua / tidak ditulis –</option>
                  {event.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <button className="btn-primary w-full">Tambah</button>
            </div>
          </form>
          {(event.crew ?? []).length > 0 && (
            <ul className="mt-5 divide-y divide-ink/5 text-sm">
              {(event.crew ?? []).map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-2 py-2">
                  <span className="min-w-0 flex-1">
                    <b>{m.name}</b>
                    <span className="text-ink/50"> · {m.role}{m.category ? ` · ${event.categories.find((c) => c.id === m.category)?.name ?? ""}` : ""}</span>
                  </span>
                  <Link href={`/event/${event.slug}/sertifikat/${m.id}`} target="_blank" className="rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-ink/15 hover:bg-sand">Lihat ↗</Link>
                  <CrewShare path={`/event/${event.slug}/sertifikat/${m.id}`} text={`Halo ${m.name}, terima kasih sudah bertugas sebagai ${m.role} di ${event.title} 🙏 Ini e-sertifikatnya:`} />
                  <form action={deleteCrewAction}>
                    <input type="hidden" name="slug" value={event.slug} />
                    <input type="hidden" name="id" value={m.id} />
                    <button className="px-2 text-xs text-red-600 hover:underline">Hapus</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function TimeInput({ form, name, value, placeholder }: { form: string; name: string; value: string; placeholder?: string }) {
  return (
    <>
      <input type="hidden" form={form} name={`o_${name}`} value={value} />
      <input
        form={form}
        name={`t_${name}`}
        defaultValue={value}
        placeholder={placeholder || "--:--:--"}
        pattern="\d{1,2}:\d{2}(:\d{2})?"
        className="w-24 rounded-lg border border-ink/15 bg-white px-2 py-1 font-mono text-xs placeholder:text-ink/30"
      />
    </>
  );
}

function Toggle({ slug, field, on, label, hint, disabled }: { slug: string; field: string; on: boolean; label: string; hint: string; disabled?: boolean }) {
  return (
    <form action={setResultsVisibilityAction} className="flex items-start justify-between gap-3">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="field" value={field} />
      <input type="hidden" name="value" value={on ? "0" : "1"} />
      <div>
        <div className="font-medium">{label}</div>
        <div className="text-xs text-ink/50">{hint}</div>
      </div>
      <button
        disabled={disabled}
        className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-40 ${on ? "bg-ok" : "bg-ink/20"}`}
        aria-label={`${label}: ${on ? "aktif" : "nonaktif"}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${on ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </form>
  );
}
