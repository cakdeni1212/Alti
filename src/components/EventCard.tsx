import Link from "next/link";
import { eventStatus, type EventItem } from "@/content/site";
import { tanggal } from "@/lib/format";

export const statusBadge = {
  open: { label: "Pendaftaran dibuka", cls: "bg-emerald-400/90 text-emerald-950" },
  upcoming: { label: "Segera", cls: "bg-amber-300 text-amber-950" },
  closed: { label: "Pendaftaran ditutup", cls: "bg-white/85 text-ink" },
  past: { label: "Selesai", cls: "bg-white/85 text-ink" },
  soldout: { label: "SOLD OUT", cls: "bg-ember text-white shadow-lg shadow-ember/30" },
} as const;

/** Status untuk tampilan: pendaftaran dibuka tapi semua kategori penuh → SOLD OUT */
export const displayStatus = (st: keyof typeof statusBadge, soldOut?: boolean) => (st === "open" && soldOut ? "soldout" : st);

function DateBlock({ e }: { e: EventItem }) {
  if (!e.date) {
    const [m, y] = e.dateLabel.split(" ");
    return (
      <div className="rounded-xl bg-black/35 px-3 py-2 text-white backdrop-blur">
        <div className="font-display text-lg font-bold leading-none">{m?.slice(0, 3).toUpperCase()}</div>
        <div className="text-xs">{y}</div>
      </div>
    );
  }
  const d = new Date(e.date + "T00:00:00");
  return (
    <div className="rounded-xl bg-black/35 px-3 py-2 text-white backdrop-blur">
      <div className="font-display text-2xl font-bold leading-none">{d.getDate()}</div>
      <div className="text-xs">{d.toLocaleDateString("id-ID", { month: "short", year: "numeric" })}</div>
    </div>
  );
}

export function EventCard({ e, soldOut, almost, waiting }: { e: EventItem; soldOut?: boolean; almost?: number | null; waiting?: number }) {
  const st = eventStatus(e);
  const shown = displayStatus(st, soldOut);
  const badge = statusBadge[shown];
  return (
    <Link
      href={`/event/${e.slug}`}
      className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-dusk/10"
    >
      <div
        className={`relative h-40 bg-cover bg-center ${e.poster ? "" : st === "past" ? "bg-ink-2 contour" : "bg-kaldera contour"}`}
        style={e.poster ? { backgroundImage: `url("${e.poster}")` } : undefined}
      >
        <span className={`chip absolute right-3 top-3 ${badge.cls}`}>{badge.label}</span>
        {shown === "soldout" && e.registration.waitlist ? (
          <span className="chip absolute right-3 top-11 bg-white text-violet-900">Waiting list{waiting ? ` · ${waiting} antre` : " dibuka"}</span>
        ) : shown === "open" && almost ? (
          <span className="chip absolute right-3 top-11 bg-amber-300 text-amber-950">🔥 Sisa {almost} slot</span>
        ) : null}
        <div className="absolute bottom-3 left-3">
          <DateBlock e={e} />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-2xl font-bold leading-tight group-hover:text-ember">{e.title}</h3>
        <p className="mt-1 text-sm text-ink/60">{e.location}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {e.categories.map((c) => (
            <span key={c.id} className="chip bg-sand-2 text-ink/80">
              {c.distanceKm}K
            </span>
          ))}
        </div>
        <p className="mt-3 line-clamp-2 text-sm text-ink/65">{e.subtitle}</p>
        <div className="mt-auto flex items-center justify-between border-t border-ink/10 pt-4 text-sm">
          <span className="text-ink/55">
            {st === "open" && e.registration.closesAt
              ? `Tutup ${tanggal(e.registration.closesAt, { month: "short" })}`
              : st === "past"
                ? "Event selesai"
                : e.dateLabel}
          </span>
          <span className="font-semibold text-ember">{shown === "open" ? "Daftar →" : "Detail →"}</span>
        </div>
      </div>
    </Link>
  );
}
