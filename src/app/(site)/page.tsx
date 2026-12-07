import Link from "next/link";
import { defaultHeroPhoto, eventStatus, gallery, site } from "@/content/site";
import { getPublicEvents } from "@/lib/events";
import { db } from "@/lib/db";
import { HeroBackground } from "@/components/HeroBackground";
import { EventCard } from "@/components/EventCard";
import { quotaFor, type Quota } from "@/lib/quota";
import { rupiah } from "@/lib/format";
import { getProfile } from "@/lib/profile";
import { getPublicAthletes } from "@/lib/athletes";
import { AthleteCard } from "./atlet/AthleteList";

// singkat agar status kuota (SOLD OUT / sisa slot) cepat ter-update
export const revalidate = 60;

export default async function Home() {
  const settings = await db.getSettings();
  const { about } = await getProfile();
  const heroPhotos = settings.hero.photos.length
    ? settings.hero.photos.map((p) => ({ src: `/api/media/${p.name}`, credit: p.credit }))
    : [defaultHeroPhoto];
  const events = await getPublicEvents();
  const featured =
    events.find((e) => eventStatus(e) === "open") ?? events.find((e) => eventStatus(e) !== "past") ?? events[0];
  const minPrice = featured?.categories.length ? Math.min(...featured.categories.map((c) => c.price)) : 0;
  const upcoming = events.filter((e) => eventStatus(e) !== "past").slice(0, 3);
  const past = events.filter((e) => eventStatus(e) === "past");
  const shownEvents = [...upcoming, ...past].slice(0, 3);
  const quotas = new Map<string, Quota>();
  for (const e of new Set([featured, ...shownEvents].filter(Boolean)))
    if (e && eventStatus(e) === "open") quotas.set(e.slug, await quotaFor(e));
  const fq = featured ? quotas.get(featured.slug) : undefined;
  const featuredOpen = featured && eventStatus(featured) === "open" && !fq?.soldOut;
  const topAthletes = (await getPublicAthletes()).slice(0, 6);

  return (
    <>
      {/* HERO */}
      <section className="contour overflow-hidden bg-kaldera text-white">
        <HeroBackground photos={heroPhotos} opacity={settings.hero.opacity} interval={settings.hero.interval} />
        <svg className="absolute bottom-0 left-0 w-full text-sand" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden>
          <path fill="currentColor" d="M0 120V80l120-30 140 40 180-70 160 60 140-50 200 70 160-40 180 30 160-20V120z" />
        </svg>
        <div className="relative mx-auto max-w-6xl px-5 pb-32 pt-16 md:pb-40 md:pt-24">
          {!featured ? (
            <>
              <p className="chip bg-white/15 text-white backdrop-blur">Asosiasi Lari Trail Indonesia</p>
              <h1 className="mt-5 max-w-3xl text-5xl font-extrabold uppercase leading-[0.95] md:text-7xl">{site.name}</h1>
              <p className="mt-5 max-w-xl text-base text-white/85 md:text-lg">{site.tagline}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/event" className="btn-light px-6 py-3 text-base">Lihat event</Link>
                <Link href="/profil" className="btn-ghost-light px-6 py-3 text-base">Tentang kami</Link>
              </div>
            </>
          ) : (
            <>
            <p className="flex flex-wrap items-center gap-2">
              {fq?.soldOut ? (
                <span className="chip bg-ember px-3 py-1.5 text-sm text-white shadow-lg shadow-black/20">SOLD OUT · {featured.dateLabel}</span>
              ) : (
                <span className="chip bg-white/15 text-white backdrop-blur">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                  {eventStatus(featured) === "open" ? "Pendaftaran dibuka" : "Segera hadir"} · {featured.dateLabel}
                </span>
              )}
              {featuredOpen && fq?.almost ? <span className="chip bg-amber-300 text-amber-950">🔥 Sisa {fq.almost} slot</span> : null}
              {fq?.soldOut && featured.registration.waitlist && (
                <span className="chip bg-white/90 text-violet-900">Waiting list dibuka{fq.waitingTotal ? ` · ${fq.waitingTotal} antre` : ""}</span>
              )}
            </p>
            <h1 className="mt-5 max-w-3xl text-5xl font-extrabold uppercase leading-[0.95] md:text-7xl">
              {featured.title}
            </h1>
            <p className="mt-5 max-w-xl text-base text-white/85 md:text-lg">{featured.subtitle}. {featured.location}.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={`/event/${featured.slug}`} className="btn-light px-6 py-3 text-base">
                {featuredOpen ? "Daftar sekarang" : fq?.soldOut && featured.registration.waitlist ? "Daftar waiting list" : "Lihat event"}
              </Link>
              <Link href={`/event/${featured.slug}#${featured.route ? "info-rute" : "rute"}`} className="btn-ghost-light px-6 py-3 text-base">
                {featured.route ? "Lihat rute" : "Lihat kategori"}
              </Link>
            </div>
            <dl className="mt-12 grid max-w-2xl grid-cols-3 gap-4 border-t border-white/20 pt-6">
              <div>
                <dt className="text-xs uppercase tracking-wider text-white/65">Kategori</dt>
                <dd className="font-display text-3xl font-bold">
                  {featured.categories.map((c) => `${c.distanceKm}K`).join(" · ")}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-white/65">{featured.categories.length > 1 ? "Mulai dari" : "Biaya"}</dt>
                <dd className="font-display text-3xl font-bold">{rupiah(minPrice)}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wider text-white/65">Elevasi</dt>
                <dd className="font-display text-3xl font-bold">{featured.route?.elevation ?? `${featured.categories[0]?.elevationM ?? 0} m+`}</dd>
              </div>
            </dl>
            </>
          )}
        </div>
      </section>

      {/* TENTANG */}
      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-2 md:py-20">
        <div>
          <p className="eyebrow">Tentang kami</p>
          <h2 className="mt-2 text-4xl font-bold md:text-5xl">
            Komunitas trail run di kaki <span className="text-kaldera">Bromo</span>
          </h2>
        </div>
        <div className="text-ink/75">
          <p className="leading-relaxed">{about}</p>
          <Link href="/profil" className="mt-5 inline-block font-semibold text-ember hover:underline">
            Kenali ALTI Probolinggo →
          </Link>
        </div>
      </section>

      {/* EVENT */}
      <section className="mx-auto max-w-6xl px-5 pb-16">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Agenda</p>
            <h2 className="mt-2 text-4xl font-bold">Event & latihan bersama</h2>
          </div>
          <Link href="/event" className="hidden text-sm font-semibold text-ember hover:underline sm:block">
            Semua event →
          </Link>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shownEvents.map((e) => (
            <EventCard key={e.slug} e={e} soldOut={quotas.get(e.slug)?.soldOut} almost={quotas.get(e.slug)?.almost} waiting={quotas.get(e.slug)?.waitingTotal} />
          ))}
        </div>
      </section>

      {/* ATLET */}
      {topAthletes.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 pb-16">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Database atlet</p>
              <h2 className="mt-2 text-4xl font-bold">Atlet Probolinggo</h2>
              <p className="mt-1 text-sm text-ink/60">Peringkat berdasarkan poin ITRA.</p>
            </div>
            <Link href="/atlet" className="hidden text-sm font-semibold text-ember hover:underline sm:block">
              Semua atlet →
            </Link>
          </div>
          <div className="mt-6 grid gap-3 md:grid-cols-2">
            {topAthletes.map((a, i) => (
              <AthleteCard key={a.slug} a={a} rank={i + 1} />
            ))}
          </div>
          <Link href="/atlet" className="btn-ghost mt-5 sm:hidden">Semua atlet →</Link>
        </section>
      )}

      {/* KENAPA IKUT */}
      <section className="bg-ink text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:grid-cols-3">
          {[
            { t: "Jalur ikonik", d: "Lingkar kaldera Bromo dengan panorama lautan pasir, Bromo, dan Batok sepanjang rute." },
            { t: "Aman & terkoordinasi", d: "Briefing keselamatan, sweeper, dan asuransi dari TNBTS untuk setiap peserta." },
            { t: "Jaga alam", d: "Kami menerapkan Leave No Trace — tidak ada sampah tertinggal di jalur." },
          ].map((x) => (
            <div key={x.t} className="border-l-2 border-ember pl-5">
              <h3 className="text-2xl font-bold">{x.t}</h3>
              <p className="mt-2 text-sm text-white/70">{x.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* GALERI */}
      {gallery.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 py-16">
          <p className="eyebrow">Galeri</p>
          <h2 className="mt-2 text-4xl font-bold">Momen di jalur</h2>
          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
            {gallery.slice(0, 8).map((g) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={g.src} src={g.src} alt={g.caption} className="aspect-square w-full rounded-xl object-cover" />
            ))}
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="bg-kaldera contour relative overflow-hidden rounded-3xl px-8 py-12 text-white md:px-12">
          <h2 className="max-w-xl text-4xl font-bold md:text-5xl">Sudah siap mubeng kaldera bareng kita?</h2>
          <p className="mt-3 max-w-lg text-white/85">Kuota terbatas. Amankan slot kamu sekarang, bayar, lalu upload bukti transfer.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {featured && <Link href={`/event/${featured.slug}`} className="btn-light">Daftar sekarang</Link>}
            <Link href="/cek" className="btn-ghost-light">Sudah daftar? Cek status</Link>
          </div>
        </div>
      </section>
    </>
  );
}
