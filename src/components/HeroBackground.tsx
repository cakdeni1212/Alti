"use client";

import { useEffect, useState } from "react";

type Photo = { src: string; credit: string; creditUrl?: string };

/** Foto samar di belakang warna banner, bergantian bila lebih dari satu */
export function HeroBackground({ photos, opacity, interval }: { photos: Photo[]; opacity: number; interval: number }) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (photos.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setActive((i) => (i + 1) % photos.length), interval * 1000);
    return () => clearInterval(t);
  }, [photos.length, interval]);

  if (photos.length === 0) return null;
  const current = photos[active];

  return (
    <>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        {photos.map((p, i) => (
          <div
            key={p.src}
            className="absolute inset-0 bg-cover bg-center transition-opacity duration-[1500ms] ease-in-out"
            style={{ backgroundImage: `url("${p.src}")`, opacity: i === active ? opacity : 0 }}
          />
        ))}
      </div>
      {current.credit && (
        <div className="absolute bottom-24 right-4 z-10 text-[10px] text-white/55 md:bottom-28">
          {current.creditUrl ? (
            <a href={current.creditUrl} target="_blank" rel="noreferrer" className="hover:text-white">{current.credit}</a>
          ) : (
            current.credit
          )}
        </div>
      )}
    </>
  );
}
