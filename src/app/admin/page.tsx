import Link from "next/link";
import { getCategory, citizenOf } from "@/content/site";
import { getAllEvents } from "@/lib/events";
import { db, statusLabel, type RegStatus } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { holdsSlot, isExpired, payHours, quotaFrom, waitlistPosition } from "@/lib/quota";
import { rupiah, tanggalJam } from "@/lib/format";
import { AdminBar } from "./AdminBar";
import { EventSelect } from "./EventSelect";

export const dynamic = "force-dynamic";

const statusStyle: Record<RegStatus, string> = {
  pending: "bg-amber-100 text-amber-900",
  uploaded: "bg-sky-100 text-sky-900",
  paid: "bg-emerald-100 text-emerald-900",
  rejected: "bg-red-100 text-red-900",
  waitlist: "bg-violet-100 text-violet-900",
};

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  await requireAdmin();
  const sp = await searchParams;
  const events = await getAllEvents();
  if (events.length === 0) {
    return (
      <>
        <AdminBar />
        <div className="mx-auto max-w-xl px-5 py-20 text-center">
          <h1 className="text-4xl font-bold">Belum ada event</h1>
          <p className="mt-2 text-ink/60">Buat event pertama untuk mulai menerima pendaftaran.</p>
          <Link href="/admin/event/baru" className="btn-primary mt-6">+ Tambah event</Link>
        </div>
      </>
    );
  }
  const openEvents = events.filter((e) => e.registration.open);
  const event =
    (typeof sp.event === "string" && events.find((e) => e.slug === sp.event)) || openEvents[0] || events[0];
  const slug = event.slug;
  const status = typeof sp.status === "string" ? sp.status : "";
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";

  const all = await db.list(slug);
  const expiredOf = (r: (typeof all)[number]) => isExpired(r, event);
  const rows = all.filter(
    (r) =>
      (!status ||
        (status === "expired" ? expiredOf(r) : status === "pending" ? r.status === "pending" && !expiredOf(r) : r.status === status)) &&
      (!q || [r.full_name, r.code, r.phone, r.email, r.bib_name, r.city].some((x) => x.toLowerCase().includes(q))),
  );

  // waiting list: tampilkan sesuai urutan antrean (paling awal di atas)
  if (status === "waitlist") rows.reverse();
  const by = (s: RegStatus) => all.filter((r) => r.status === s && !(s === "pending" && expiredOf(r))).length;
  const expiredCount = all.filter(expiredOf).length;
  const quota = quotaFrom(event, all);
  const fullCats = event.categories.filter((c) => quota.free[c.id] === 0);
  // slot kosong padahal ada antrean → panitia perlu menawarkan
  const offerable = event.categories.filter((c) => quota.free[c.id] > 0 && (quota.waiting[c.id] ?? 0) > 0);
  const paidTotal = all.filter((r) => r.status === "paid").reduce((n, r) => n + r.amount, 0);

  const qs = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ event: slug, ...(status && { status }), ...(q && { q }), ...patch });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    return `/admin?${p}`;
  };

  return (
    <>
      <AdminBar />
      <div className="mx-auto max-w-7xl px-5 py-8">
        {typeof sp.dihapus === "string" && (
          <p role="status" className="mb-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 ring-1 ring-emerald-200">
            Data peserta &quot;{sp.dihapus}&quot; sudah dihapus.
          </p>
        )}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Pendaftar</p>
            <EventSelect value={slug} options={events.map((e) => ({ slug: e.slug, title: e.title }))} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/admin/hasil?event=${slug}`} className="btn-ghost">⏱️ Hasil lomba</Link>
            <Link href={`/admin/event/${slug}`} className="btn-ghost">Edit event</Link>
            <a href={`/admin/export?event=${slug}`} className="btn-primary">⬇ Export Excel (CSV)</a>
          </div>
        </div>

        {offerable.length > 0 && (
          <p className="mt-6 rounded-xl bg-violet-50 px-4 py-3 text-sm font-medium text-violet-950 ring-1 ring-violet-200">
            🔔 Ada slot kosong:{" "}
            {offerable.map((c) => `${c.name} ${quota.free[c.id]} slot (${quota.waiting[c.id]} antre)`).join(", ")}.{" "}
            <Link href={qs({ status: "waitlist" })} className="underline">Buka waiting list</Link> → klik antrean teratas → &quot;Tawarkan slot&quot;.
          </p>
        )}
        {fullCats.length > 0 && (
          <p className="mt-6 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 ring-1 ring-emerald-200">
            🎉 {quota.soldOut ? "SOLD OUT! Semua kategori sudah penuh" : `Kuota ${fullCats.map((c) => c.name).join(", ")} sudah penuh`}
            {quota.soldOut ? " — website otomatis menampilkan SOLD OUT." : "."}
            {by("pending") > 0 && ` Masih ada ${by("pending")} pendaftar belum bayar; slotnya kembali terbuka jika lewat batas waktu bayar.`}
          </p>
        )}

        {/* STAT */}
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
          <Stat label={quota.waitingTotal ? `Total peminat (${quota.waitingTotal} antre)` : "Total pendaftar"} value={all.length} href={quota.waitingTotal ? qs({ status: "waitlist" }) : undefined} />
          <Stat label="Perlu diverifikasi" value={by("uploaded")} accent="text-sky-700" href={qs({ status: "uploaded" })} />
          <Stat label={payHours(event) ? `Belum bayar (< ${payHours(event)} jam)` : "Belum bayar"} value={by("pending")} accent="text-amber-700" href={qs({ status: "pending" })} />
          <Stat label="Lunas" value={by("paid")} accent="text-emerald-700" href={qs({ status: "paid" })} />
          <Stat label="Dana masuk" value={rupiah(paidTotal)} />
        </div>

        {/* KUOTA */}
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {event.categories.map((c) => {
            const active = all.filter((r) => r.category_id === c.id && holdsSlot(r, event)).length;
            const paid = all.filter((r) => r.category_id === c.id && r.status === "paid").length;
            const pct = c.quota ? Math.min(100, (active / c.quota) * 100) : 0;
            const paidPct = c.quota ? Math.min(100, (paid / c.quota) * 100) : 0;
            return (
              <div key={c.id} className="card p-4">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">{c.name}</span>
                  <span className="text-ink/60">
                    {active >= c.quota && <b className="mr-1 text-emerald-700">PENUH ·</b>}
                    {active} / {c.quota} slot · {paid} lunas
                  </span>
                </div>
                <div className="relative mt-2 h-2 overflow-hidden rounded-full bg-sand-2">
                  <div className="absolute inset-y-0 left-0 bg-dusk/35" style={{ width: `${pct}%` }} />
                  <div className="absolute inset-y-0 left-0 bg-dusk" style={{ width: `${paidPct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        {/* FILTER */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {[
            { k: "", l: "Semua" },
            ...(["uploaded", "pending", "paid", "rejected"] as RegStatus[]).map((s) => ({ k: s, l: statusLabel[s] })),
            ...(quota.waitingTotal || status === "waitlist" ? [{ k: "waitlist", l: `Waiting list (${quota.waitingTotal})` }] : []),
            ...(expiredCount ? [{ k: "expired", l: `Lewat batas bayar (${expiredCount})` }] : []),
          ].map((f) => (
            <Link
              key={f.k}
              href={qs({ status: f.k })}
              className={`chip px-3 py-1.5 text-sm ${status === f.k ? "bg-ink text-white" : "bg-white text-ink/70 ring-1 ring-ink/10"}`}
            >
              {f.l}
            </Link>
          ))}
          <form className="ml-auto flex gap-2">
            <input type="hidden" name="event" value={slug} />
            {status && <input type="hidden" name="status" value={status} />}
            <input name="q" defaultValue={q} placeholder="Cari nama, kode, HP…" className="input w-56 py-2" />
            <button className="btn-ghost py-2">Cari</button>
          </form>
        </div>

        {/* TABEL */}
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="border-b border-ink/10 bg-sand/60 text-left text-xs uppercase tracking-wider text-ink/55">
              <tr>
                <th className="px-4 py-3">BIB</th>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Nama</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Jersey</th>
                <th className="px-4 py-3">Nominal</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Daftar</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/5">
              {rows.length === 0 && (
                <tr><td colSpan={9} className="px-4 py-10 text-center text-ink/50">Belum ada data.</td></tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-sand/50">
                  <td className="whitespace-nowrap px-4 py-3 font-display text-lg font-bold">{r.bib ?? <span className="text-sm font-normal text-ink/35">—</span>}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{r.code}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium">
                      {r.full_name}
                      {citizenOf(r.answers).wn === "WNA" && <span className="chip ml-2 bg-dusk/10 px-1.5 py-0.5 text-[10px] text-dusk">WNA · {citizenOf(r.answers).country}</span>}
                    </div>
                    <div className="text-xs text-ink/50">{r.city} · {r.phone}</div>
                  </td>
                  <td className="px-4 py-3">{getCategory(event, r.category_id)?.name ?? r.category_id}</td>
                  <td className="px-4 py-3">{r.jersey_size || "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium">{rupiah(r.amount)}</td>
                  <td className="whitespace-nowrap px-4 py-3">{expiredOf(r) ? (
                    <span className="chip bg-ink/10 text-ink/60" title="Tidak upload bukti sampai batas waktu — slot sudah dilepas">Lewat batas bayar</span>
                  ) : (
                    <span className={`chip ${statusStyle[r.status]}`}>
                      {statusLabel[r.status]}
                      {r.status === "waitlist" && ` #${waitlistPosition(r, all)}`}
                    </span>
                  )}</td>
                  <td className="px-4 py-3 text-xs text-ink/55">{tanggalJam(r.created_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/admin/${r.code}`} className="font-semibold text-ember hover:underline">
                      {r.status === "uploaded" ? "Verifikasi →" : "Detail →"}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-ink/45">Menampilkan {rows.length} dari {all.length} pendaftar.</p>
      </div>
    </>
  );
}

function Stat({ label, value, accent = "", href }: { label: string; value: string | number; accent?: string; href?: string }) {
  const body = (
    <>
      <div className="text-xs text-ink/55">{label}</div>
      <div className={`font-display mt-1 text-3xl font-bold ${accent}`}>{value}</div>
    </>
  );
  return href ? (
    <Link href={href} className="card p-4 transition hover:border-ink/25">{body}</Link>
  ) : (
    <div className="card p-4">{body}</div>
  );
}
