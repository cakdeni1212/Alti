import type { Metadata } from "next";
import { gallery } from "@/content/site";
import { PageHero } from "@/components/PageHero";
import { getProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "Galeri" };

export default async function GaleriPage() {
  const { contact } = await getProfile();
  return (
    <>
      <PageHero eyebrow="Galeri" title="Momen di jalur">
        Dokumentasi latihan bersama dan event ALTI Kabupaten Probolinggo.
      </PageHero>
      <section className="mx-auto max-w-6xl px-5 py-12">
        {gallery.length === 0 ? (
          <div className="card flex flex-col items-center gap-3 p-12 text-center">
            <span className="text-4xl">📸</span>
            <p className="font-display text-2xl font-bold">Foto segera hadir</p>
            <p className="max-w-md text-ink/60">
              Sementara itu, lihat dokumentasi terbaru kami di Instagram.
            </p>
            <a href={`https://instagram.com/${contact.instagram}`} target="_blank" rel="noreferrer" className="btn-primary mt-2">
              @{contact.instagram}
            </a>
          </div>
        ) : (
          <div className="columns-2 gap-3 md:columns-3 lg:columns-4">
            {gallery.map((g) => (
              <figure key={g.src} className="mb-3 break-inside-avoid overflow-hidden rounded-xl bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.src} alt={g.caption} loading="lazy" className="w-full" />
                {g.caption && <figcaption className="px-3 py-2 text-xs text-ink/60">{g.caption}</figcaption>}
              </figure>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
