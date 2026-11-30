import type { Metadata } from "next";
import { site } from "@/content/site";
import { getProfile } from "@/lib/profile";
import { PageHero } from "@/components/PageHero";

export const metadata: Metadata = { title: "Profil & Pengurus" };

export default async function ProfilPage() {
  const { about, vision, missions, pengurus } = await getProfile();
  return (
    <>
      <PageHero eyebrow="Profil" title={site.name}>
        {site.longName}
      </PageHero>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-[1fr_1.2fr]">
        <div>
          <p className="eyebrow">Tentang</p>
          <h2 className="mt-2 text-4xl font-bold">Siapa kami</h2>
        </div>
        <p className="leading-relaxed text-ink/75">{about}</p>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-5 pb-16 md:grid-cols-2">
        <div className="card p-7">
          <p className="eyebrow">Visi</p>
          <p className="mt-3 text-lg leading-relaxed">{vision}</p>
        </div>
        <div className="card p-7">
          <p className="eyebrow">Misi</p>
          <ol className="mt-3 space-y-2.5">
            {missions.map((m, i) => (
              <li key={i} className="flex gap-3 text-ink/80">
                <span className="font-display text-xl font-bold leading-6 text-ember">{i + 1}</span>
                <span>{m}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {pengurus.length > 0 && <section className="bg-white">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <p className="eyebrow">Struktur organisasi</p>
          <h2 className="mt-2 text-4xl font-bold">Pengurus cabang</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pengurus.map((p, i) => (
              <div key={i} className="flex items-center gap-4 rounded-2xl border border-ink/10 bg-sand p-4">
                <div className="bg-kaldera font-display flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full text-xl font-bold text-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.photo ? <img src={p.photo} alt={p.name} className="h-full w-full object-cover" /> : p.name
                    .split(" ")
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join("")}
                </div>
                <div>
                  <div className="font-semibold">{p.name}</div>
                  <div className="text-sm text-ink/60">{p.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>}
    </>
  );
}
