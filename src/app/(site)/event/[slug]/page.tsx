import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eventStatus, resultsVisible, sponsorTiers, type Sponsor, type SponsorTier } from "@/content/site";
import { getEventBySlug } from "@/lib/events";
import { getProfile } from "@/lib/profile";
import { rupiah, tanggal, waLink } from "@/lib/format";
import { displayStatus, statusBadge } from "@/components/EventCard";
import { isLow, quotaFor } from "@/lib/quota";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/event/[slug]">): Promise<Metadata> {
  const e = await getEventBySlug((await params).slug);
  return { title: e?.title ?? "Event", description: e?.subtitle };
}

export default async function EventDetail({ params }: PageProps<"/event/[slug]">) {
  const { slug } = await params;
  const e = await getEventBySlug(slug);
  if (!e) notFound();
  const { contact } = await getProfile();
  const st = eventStatus(e);
  const quota = st === "open" ? await quotaFor(e) : null;
  const shown = displayStatus(st, quota?.soldOut);
  const anyWait = Boolean(quota && Object.values(quota.canWait).some(Boolean));

  return (
    <>
      <section className={`${st === "past" ? "bg-ink" : "bg-kaldera"} contour relative text-white`}>
        <div className="mx-auto max-w-6xl px-5 pb-14 pt-8 md:pb-20">
          <Link href="/event" className="text-sm text-white/75 hover:text-white">← Semua event</Link>
          <div className="mt-6">
            <span className={`chip ${shown === "soldout" ? "px-4 py-1.5 text-base" : ""} ${statusBadge[shown].cls}`}>{statusBadge[shown].label}</span>
            {shown === "open" && quota?.almost ? <span className="chip ml-2 bg-amber-300 text-amber-950">🔥 Sisa {quota.almost} slot — buruan!</span> : null}
            {anyWait && <span className="chip ml-2 bg-white/90 px-3 py-1.5 text-sm text-violet-900">Waiting list dibuka</span>}
          </div>
          <h1 className="mt-4 max-w-4xl text-5xl font-extrabold uppercase leading-[0.95] md:text-7xl">{e.title}</h1>
          <p className="mt-4 max-w-2xl text-lg text-white/85">{e.subtitle}</p>
          <dl className="mt-8 grid max-w-3xl gap-5 sm:grid-cols-3">
            <Info k="Tanggal" v={e.date ? tanggal(e.date) : `${e.dateLabel} (tanggal menyusul)`} />
            <Info k="Lokasi" v={e.location} />
            <Info k="Kumpul" v={`${e.gatherTime} · ${e.meetingPoint}`} />
          </dl>
          {resultsVisible(e) && (
            <Link href={`/event/${e.slug}/hasil`} className="btn-light mt-6 mr-3">⏱️ Lihat hasil lomba</Link>
          )}
          {shown === "soldout" && (
            <p className="mt-6 inline-flex flex-wrap items-center gap-2 rounded-full bg-black/25 px-4 py-2 text-sm">
              {anyWait ? (
                <>
                  Kuota sudah penuh 🔥{" "}
                  {quota!.waitingTotal > 0 && <b>{quota!.waitingTotal} orang di waiting list.</b>}{" "}
                  Daftar waiting list — tanpa bayar, slot ditawarkan berurutan jika ada yang batal.
                </>
              ) : (
                "Kuota sudah penuh. Slot bisa terbuka lagi jika ada peserta yang tidak membayar — cek berkala halaman ini."
              )}
            </p>
          )}
          {shown === "open" && e.registration.closesAt && (
            <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-black/25 px-4 py-2 text-sm">
              <span className="h-2 w-2 rounded-full bg-amber-300" />
              Pendaftaran dibuka sampai {tanggal(e.registration.closesAt)}
            </p>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-5 py-12">
        <p className="max-w-3xl text-lg leading-relaxed text-ink/80">{e.description}</p>

        {e.route && (
          <section id="info-rute" className="scroll-mt-24 pt-12">
            <p className="eyebrow">Informasi rute</p>
            <h2 className="mt-2 text-4xl font-bold">{e.route.name}</h2>
            <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,420px)_1fr] md:items-start">
              {e.route.image ? (
                <a href={e.route.image} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl border border-ink/10 bg-ink">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={e.route.image} alt={`Peta rute dan profil elevasi ${e.route.name}`} className="w-full" />
                </a>
              ) : (
                <div className="bg-kaldera contour flex aspect-[4/5] items-center justify-center rounded-2xl text-white/80">Peta rute segera hadir</div>
              )}
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="card p-5">
                    <div className="text-xs uppercase tracking-wider text-ink/55">Jarak</div>
                    <div className="font-display mt-1 text-5xl font-extrabold">{e.route.distance}</div>
                  </div>
                  <div className="card p-5">
                    <div className="text-xs uppercase tracking-wider text-ink/55">Elevasi</div>
                    <div className="font-display mt-1 text-5xl font-extrabold text-ember">{e.route.elevation}</div>
                  </div>
                </div>
                <div className="card p-6">
                  <h3 className="text-2xl font-bold">Titik penting</h3>
                  <ol className="mt-4 space-y-4 border-l-2 border-dusk/25 pl-5">
                    {e.route.checkpoints.map((c) => (
                      <li key={c.name} className="relative">
                        <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-dusk" />
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="font-semibold">{c.name}</span>
                          <span className="font-display text-lg font-bold text-ink/70">KM {c.km}</span>
                        </div>
                        {c.note && <div className="text-sm text-ink/60">{c.note}</div>}
                      </li>
                    ))}
                  </ol>
                </div>
                {e.route.image && <p className="text-sm text-ink/55">Klik gambar untuk melihat peta rute & profil elevasi ukuran penuh.</p>}
              </div>
            </div>
          </section>
        )}

        {/* KATEGORI */}
        <section id="rute" className="scroll-mt-24 pt-12">
          <p className="eyebrow">{st === "open" ? "Langkah 1 dari 3" : "Kategori"}</p>
          <h2 className="mt-2 text-4xl font-bold">{st === "open" ? (e.categories.length > 1 ? "Pilih kategori" : "Kategori & biaya") : "Kategori"}</h2>
          {st === "open" && <p className="mt-1 text-ink/60">{e.categories.length > 1 ? "Pilih jarak, lalu isi data diri di langkah berikutnya." : "Klik daftar, lalu isi data diri di langkah berikutnya."}</p>}
          <div className={`mt-6 grid gap-5 ${e.categories.length > 1 ? "md:grid-cols-2" : "max-w-2xl"}`}>
            {e.categories.map((c) => {
              const left = quota?.left[c.id] ?? c.quota;
              const full = st === "open" && left === 0;
              const low = st === "open" && isLow(left, c.quota);
              return (
                <div key={c.id} className="card relative flex flex-col overflow-hidden">
                  <div className="bg-ink-2 relative px-6 pb-5 pt-6 text-white">
                    <div className="flex items-start justify-between">
                      <span className="text-sm font-semibold text-white/75">{c.name}</span>
                      {full ? (
                        <span className="chip bg-ember text-white">
                          SOLD OUT{quota?.waiting[c.id] ? ` · ${quota.waiting[c.id]} antre` : ""}
                        </span>
                      ) : low ? (
                        <span className="chip bg-amber-300 text-amber-950">🔥 Sisa {left} slot</span>
                      ) : st === "open" ? (
                        <span className="chip bg-white/10 text-white">Sisa {left} slot</span>
                      ) : null}
                    </div>
                    <div className="mt-1 flex items-baseline gap-1">
                      <span className="font-display text-7xl font-extrabold leading-none">{c.distanceKm}</span>
                      <span className="text-xl text-white/70">km</span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/75">
                      <span>↗ {c.elevationM} m elevasi</span>
                      <span>⏱ Cut-off {c.cutoffHours} jam</span>
                      {(c.minAge !== undefined || c.maxAge !== undefined) && (
                        <span>Usia {c.minAge ?? 0}–{c.maxAge ?? "∞"}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col p-6">
                    {c.description && <p className="text-ink/75">{c.description}</p>}
                    {c.facilities.length > 0 && (
                      <>
                        <p className="mt-4 text-sm font-semibold">Fasilitas</p>
                        <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm text-ink/70">
                          {c.facilities.map((f) => (
                            <li key={f} className="flex gap-2"><span className="text-ember">✓</span>{f}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    {st === "open" && (
                      <div className="mt-auto pt-6"><div className="flex items-center justify-between gap-4 border-t border-ink/10 pt-5">
                        <div>
                          <div className="text-xs text-ink/55">{e.wna && c.priceWna !== undefined && c.priceWna !== c.price ? "Biaya WNI" : "Biaya"}</div>
                          <div className="font-display text-3xl font-bold">{rupiah(c.price)}</div>
                          {e.wna && c.priceWna !== undefined && c.priceWna !== c.price && (
                            <div className="text-xs text-ink/55">WNA / foreigner: <b className="text-ink">{rupiah(c.priceWna)}</b></div>
                          )}
                        </div>
                        {full && quota?.canWait[c.id] ? (
                          <Link href={`/event/${e.slug}/daftar?kategori=${c.id}`} className="btn bg-ink px-6 py-3 text-white hover:bg-ink-2">
                            Daftar waiting list →
                          </Link>
                        ) : full ? (
                          <span className="btn bg-sand-2 text-ink/50">Sold out</span>
                        ) : (
                          <Link href={`/event/${e.slug}/daftar?kategori=${c.id}`} className="btn-primary px-6 py-3">
                            {e.categories.length > 1 ? `Pilih ${c.distanceKm}K →` : "Daftar sekarang →"}
                          </Link>
                        )}
                      </div></div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {(e.rundown.length > 0 || e.rules.length > 0) && (
          <section className="grid gap-5 pt-14 md:grid-cols-2">
            {e.rundown.length > 0 && (
              <div className="card p-7">
                <h2 className="text-3xl font-bold">Rundown</h2>
                <ol className="mt-5 space-y-4 border-l-2 border-ember/30 pl-5">
                  {e.rundown.map((r) => (
                    <li key={r.time} className="relative">
                      <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-ember" />
                      <div className="font-display text-xl font-bold">{r.time}</div>
                      <div className="text-sm text-ink/70">{r.activity}</div>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {e.rules.length > 0 && (
              <div className="card p-7">
                <h2 className="text-3xl font-bold">Ketentuan peserta</h2>
                <ul className="mt-5 space-y-3 text-sm text-ink/75">
                  {e.rules.map((r) => (
                    <li key={r} className="flex gap-3"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ember" />{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {e.sponsors && e.sponsors.length > 0 && <Sponsors list={e.sponsors} />}

        {e.faq.length > 0 && (
          <section className="pt-14">
            <h2 className="text-4xl font-bold">Pertanyaan umum</h2>
            <div className="mt-6 divide-y divide-ink/10 rounded-2xl border border-ink/10 bg-white">
              {e.faq.map((f) => (
                <details key={f.q} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer items-center justify-between gap-4 font-semibold">
                    {f.q}
                    <span className="text-xl text-ember transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-ink/70">{f.a}</p>
                </details>
              ))}
            </div>
            <p className="mt-5 text-sm text-ink/60">
              Masih ada pertanyaan?{" "}
              <a href={waLink(contact.whatsapp, `Halo panitia, saya mau tanya tentang ${e.title}`)} target="_blank" rel="noreferrer" className="font-semibold text-ember hover:underline">
                Chat panitia via WhatsApp
              </a>
            </p>
          </section>
        )}
      </div>
    </>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return (
    <div className="border-l-2 border-white/40 pl-4">
      <dt className="text-xs uppercase tracking-wider text-white/65">{k}</dt>
      <dd className="mt-1 font-medium">{v}</dd>
    </div>
  );
}

function Sponsors({ list }: { list: Sponsor[] }) {
  const groups = (Object.keys(sponsorTiers) as SponsorTier[])
    .map((tier) => ({ tier, items: list.filter((sp) => sp.tier === tier) }))
    .filter((g) => g.items.length > 0);
  return (
    <section id="sponsor" className="scroll-mt-24 pt-14">
      <p className="eyebrow">Terima kasih</p>
      <h2 className="mt-2 text-4xl font-bold">Didukung oleh</h2>
      <div className="mt-6 space-y-8 rounded-2xl border border-ink/10 bg-white p-6 sm:p-8">
        {groups.map(({ tier, items }) => (
          <div key={tier}>
            <h3 className="text-center text-xs font-semibold uppercase tracking-[0.2em] text-ink/50">{sponsorTiers[tier]}</h3>
            <ul className="mt-4 flex flex-wrap items-center justify-center gap-x-10 gap-y-6">
              {items.map((sp, i) => {
                const big = tier === "utama";
                const inner = sp.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={sp.logo}
                    alt={sp.name}
                    title={sp.name}
                    className={`${big ? "h-20 max-w-[220px]" : tier === "sponsor" ? "h-14 max-w-[170px]" : "h-10 max-w-[130px]"} w-auto object-contain`}
                  />
                ) : (
                  <span className={`font-display font-bold text-ink/70 ${big ? "text-2xl" : "text-lg"}`}>{sp.name}</span>
                );
                return (
                  <li key={`${sp.name}-${i}`}>
                    {sp.url ? (
                      <a href={sp.url} target="_blank" rel="noreferrer noopener" className="block transition hover:opacity-75">{inner}</a>
                    ) : (
                      inner
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
