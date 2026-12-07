import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getAllEvents } from "@/lib/events";
import { getLedger } from "@/lib/finance-server";
import { byCategory, byDateDesc, totals, type LedgerRow } from "@/lib/finance";
import { rupiah, tanggal } from "@/lib/format";
import { AdminBar } from "../AdminBar";
import { applyFilter, readFilter } from "./filter";

export const dynamic = "force-dynamic";

export default async function KeuanganPage({ searchParams }: PageProps<"/admin/keuangan">) {
  await requireAdmin();
  const sp = await searchParams;
  const f = readFilter(sp);
  const [ledger, events] = await Promise.all([getLedger(), getAllEvents()]);
  const all = totals(ledger); // saldo kas = seluruh waktu
  const rows = applyFilter(ledger, f).sort(byDateDesc);
  const sum = totals(rows);
  const years = [...new Set([String(new Date().getFullYear()), ...ledger.map((r) => r.date.slice(0, 4))])].sort().reverse();
  const evTitle = (slug?: string) => (slug ? (events.find((e) => e.slug === slug)?.title ?? slug) : "Kas umum");

  // rekap per event (mengikuti filter tahun & jenis, abaikan filter event)
  const perEvent = new Map<string, { in: number; out: number }>();
  for (const r of applyFilter(ledger, { ...f, event: "" })) {
    const k = r.eventSlug ?? "";
    const g = perEvent.get(k) ?? { in: 0, out: 0 };
    g[r.type] += r.amount;
    perEvent.set(k, g);
  }
  const outCats = byCategory(rows, "out");
  const inCats = byCategory(rows, "in");
  const qs = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ tahun: f.year, event: f.event, jenis: f.type, ...patch });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `?${p}`;
  };
  const period = `${f.year === "semua" ? "Semua tahun" : `Tahun ${f.year}`}${f.event ? ` · ${evTitle(f.event === "umum" ? undefined : f.event)}` : ""}`;

  return (
    <>
      <AdminBar />
      <div className="mx-auto max-w-7xl px-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Buku kas</p>
            <h1 className="mt-1 text-4xl font-bold">Keuangan ALTI</h1>
            <p className="mt-1 text-ink/60">Pemasukan pendaftaran dihitung otomatis dari peserta lunas. Sponsor, donasi & pengeluaran dicatat manual.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {ledger.length > 0 && (
              // file unduhan (CSV), bukan halaman
              <a href={`/admin/keuangan/export${qs({})}`} download className="btn-ghost">⬇ Download Excel</a>
            )}
            <Link href="/admin/keuangan/baru?jenis=in" className="btn-ghost border-emerald-300 text-emerald-800">+ Pemasukan</Link>
            <Link href="/admin/keuangan/baru?jenis=out" className="btn-primary">+ Pengeluaran</Link>
          </div>
        </div>

        {typeof sp.tersimpan === "string" && (
          <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
            {sp.tersimpan === "out" ? "Pengeluaran" : "Pemasukan"} tersimpan ✓
          </p>
        )}
        {typeof sp.dihapus === "string" && (
          <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900 ring-1 ring-emerald-200">Transaksi sudah dihapus.</p>
        )}

        {/* RINGKASAN */}
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          <div className="bg-kaldera contour relative overflow-hidden rounded-2xl p-5 text-white">
            <div className="text-xs font-semibold uppercase tracking-widest text-white/75">Saldo uang kas</div>
            <div className={`font-display mt-1 text-4xl font-extrabold ${all.balance < 0 ? "text-red-200" : ""}`}>{rupiah(all.balance)}</div>
            <div className="mt-1 text-xs text-white/70">Total seluruh pemasukan − pengeluaran</div>
          </div>
          <div className="card p-5">
            <div className="text-xs font-semibold uppercase tracking-widest text-ink/50">Pemasukan</div>
            <div className="font-display mt-1 text-4xl font-bold text-emerald-700">{rupiah(sum.income)}</div>
            <div className="mt-1 text-xs text-ink/50">{period}</div>
          </div>
          <div className="card p-5">
            <div className="text-xs font-semibold uppercase tracking-widest text-ink/50">Pengeluaran</div>
            <div className="font-display mt-1 text-4xl font-bold text-red-700">{rupiah(sum.expense)}</div>
            <div className="mt-1 text-xs text-ink/50">
              {period} · selisih <b className={sum.balance < 0 ? "text-red-700" : "text-emerald-700"}>{rupiah(sum.balance)}</b>
            </div>
          </div>
        </div>

        {/* FILTER */}
        <form className="mt-6 flex flex-wrap items-end gap-2">
          <label>
            <span className="label">Tahun</span>
            <select name="tahun" defaultValue={f.year} className="input w-36">
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
              <option value="semua">Semua tahun</option>
            </select>
          </label>
          <label>
            <span className="label">Event</span>
            <select name="event" defaultValue={f.event} className="input w-64">
              <option value="">Semua (event + kas umum)</option>
              <option value="umum">Kas umum (non-event)</option>
              {events.map((e) => <option key={e.slug} value={e.slug}>{e.title}</option>)}
            </select>
          </label>
          <label>
            <span className="label">Jenis</span>
            <select name="jenis" defaultValue={f.type} className="input w-40">
              <option value="">Semua</option>
              <option value="in">Pemasukan</option>
              <option value="out">Pengeluaran</option>
            </select>
          </label>
          <button className="btn-ghost">Tampilkan</button>
        </form>

        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {/* REKAP PER EVENT */}
          <section className="card overflow-x-auto p-5 lg:col-span-2">
            <h2 className="text-xl font-bold">Rekap per event</h2>
            {perEvent.size === 0 ? (
              <p className="mt-3 text-sm text-ink/50">Belum ada transaksi di periode ini.</p>
            ) : (
              <table className="mt-3 w-full min-w-[480px] text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-ink/50">
                  <tr>
                    <th className="py-2">Event</th>
                    <th className="py-2 text-right">Masuk</th>
                    <th className="py-2 text-right">Keluar</th>
                    <th className="py-2 text-right">Selisih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/5">
                  {[...perEvent.entries()].map(([slug, g]) => (
                    <tr key={slug || "umum"}>
                      <td className="py-2">
                        <Link href={qs({ event: slug || "umum" })} className="font-medium hover:underline">{evTitle(slug || undefined)}</Link>
                      </td>
                      <td className="py-2 text-right text-emerald-700">{rupiah(g.in)}</td>
                      <td className="py-2 text-right text-red-700">{rupiah(g.out)}</td>
                      <td className={`py-2 text-right font-semibold ${g.in - g.out < 0 ? "text-red-700" : ""}`}>{rupiah(g.in - g.out)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {/* PER KATEGORI */}
          <section className="card p-5">
            <CatList title="Pengeluaran per kategori" items={outCats} total={sum.expense} color="bg-red-400" />
            <div className="mt-6" />
            <CatList title="Pemasukan per kategori" items={inCats} total={sum.income} color="bg-emerald-400" />
          </section>
        </div>

        {/* DAFTAR TRANSAKSI */}
        <section className="card mt-4 overflow-x-auto">
          <div className="flex items-center justify-between gap-3 px-5 pt-5">
            <h2 className="text-xl font-bold">Transaksi ({rows.length})</h2>
            <span className="text-xs text-ink/50">{period}</span>
          </div>
          {rows.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-4xl">📒</p>
              <p className="mt-2 text-ink/60">Belum ada transaksi. Mulai dengan mencatat <b>saldo awal</b> kas ALTI sebagai pemasukan.</p>
            </div>
          ) : (
            <table className="mt-3 w-full min-w-[820px] text-sm">
              <thead className="border-y border-ink/10 text-left text-xs uppercase tracking-wide text-ink/50">
                <tr>
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-5 py-3">Keterangan</th>
                  <th className="px-5 py-3">Event</th>
                  <th className="px-5 py-3 text-right">Masuk</th>
                  <th className="px-5 py-3 text-right">Keluar</th>
                  <th className="px-5 py-3">Nota</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/5">
                {rows.map((r) => <Row key={r.id} r={r} event={r.eventSlug ? evTitle(r.eventSlug) : ""} />)}
              </tbody>
              <tfoot className="border-t-2 border-ink/10 font-semibold">
                <tr>
                  <td className="px-5 py-3" colSpan={3}>Total</td>
                  <td className="px-5 py-3 text-right text-emerald-700">{rupiah(sum.income)}</td>
                  <td className="px-5 py-3 text-right text-red-700">{rupiah(sum.expense)}</td>
                  <td className="px-5 py-3" colSpan={2}>Selisih {rupiah(sum.balance)}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </section>
      </div>
    </>
  );
}

function Row({ r, event }: { r: LedgerRow; event: string }) {
  return (
    <tr className={r.auto ? "bg-emerald-50/40" : "hover:bg-sand/60"}>
      <td className="whitespace-nowrap px-5 py-3 text-ink/70">{tanggal(r.date, { month: "short" })}</td>
      <td className="px-5 py-3">
        <span className="block font-medium">{r.note}</span>
        <span className="mt-0.5 flex flex-wrap gap-1">
          <span className={`chip ${r.type === "in" ? "bg-emerald-100 text-emerald-900" : "bg-red-100 text-red-900"}`}>{r.category}</span>
          {r.auto && <span className="chip bg-ink/10 text-ink/60" title="Dihitung dari pendaftar berstatus Lunas">otomatis</span>}
        </span>
      </td>
      <td className="px-5 py-3 text-xs text-ink/60">{event || "Kas umum"}</td>
      <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-emerald-700">{r.type === "in" ? rupiah(r.amount) : ""}</td>
      <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-red-700">{r.type === "out" ? rupiah(r.amount) : ""}</td>
      <td className="px-5 py-3">
        {r.receipt ? (
          <a href={`/api/kas/${r.id}`} target="_blank" rel="noreferrer" className="text-ember hover:underline">📎 Lihat</a>
        ) : (
          <span className="text-ink/30">–</span>
        )}
      </td>
      <td className="px-5 py-3 text-right">
        {r.auto ? (
          <Link href={`/admin?event=${r.eventSlug}`} className="text-xs text-ink/50 hover:underline">Pendaftar →</Link>
        ) : (
          <Link href={`/admin/keuangan/${r.id}`} className="text-sm font-semibold text-ember hover:underline">Edit</Link>
        )}
      </td>
    </tr>
  );
}

function CatList({ title, items, total, color }: { title: string; items: [string, number][]; total: number; color: string }) {
  return (
    <div>
      <h2 className="text-xl font-bold">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-ink/50">Belum ada.</p>
      ) : (
        <ul className="mt-3 space-y-2.5 text-sm">
          {items.map(([cat, amt]) => (
            <li key={cat}>
              <div className="flex justify-between gap-2">
                <span>{cat}</span>
                <span className="font-semibold">{rupiah(amt)}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-ink/5">
                <div className={`h-1.5 rounded-full ${color}`} style={{ width: `${total ? Math.max(2, (amt / total) * 100) : 0}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
