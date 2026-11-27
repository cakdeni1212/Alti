export function PageHero({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <section className="bg-kaldera contour relative text-white">
      <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/75">{eyebrow}</p>
        <h1 className="mt-2 max-w-3xl text-5xl font-extrabold uppercase leading-[0.95] md:text-6xl">{title}</h1>
        {children && <div className="mt-4 max-w-2xl text-white/85">{children}</div>}
      </div>
    </section>
  );
}
