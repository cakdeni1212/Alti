import type { Metadata } from "next";
import Link from "next/link";
import { eventStatus, type EventStatus } from "@/content/site";
import { getPublicEvents } from "@/lib/events";
import { EventCard } from "@/components/EventCard";
import { quotaFor } from "@/lib/quota";
import { PageHero } from "@/components/PageHero";

export const metadata: Metadata = { title: "Event" };

const filters: { key: string; label: string; match: (s: EventStatus) => boolean }[] = [
  { key: "semua", label: "Semua", match: () => true },
  { key: "buka", label: "Pendaftaran dibuka", match: (s) => s === "open" },
  { key: "segera", label: "Segera", match: (s) => s === "upcoming" || s === "closed" },
  { key: "selesai", label: "Selesai", match: (s) => s === "past" },
];

export default async function EventPage({ searchParams }: PageProps<"/event">) {
  const { f } = await searchParams;
  const active = filters.find((x) => x.key === f) ?? filters[0];
  const events = await getPublicEvents();
  const list = events
    .filter((e) => active.match(eventStatus(e)))
    .sort((a, b) => {
      const pa = eventStatus(a) === "past" ? 1 : 0;
      const pb = eventStatus(b) === "past" ? 1 : 0;
      return pa - pb || (b.date ?? "9999").localeCompare(a.date ?? "9999");
    });
  const openCount = events.filter((e) => eventStatus(e) === "open").length;
  const quotas = new Map(
    await Promise.all(list.filter((e) => eventStatus(e) === "open").map(async (e) => [e.slug, await quotaFor(e)] as const)),
  );

  return (
    <>
      <PageHero eyebrow="Agenda" title="Event & Latber">
        {events.length} event · {openCount} sedang buka pendaftaran
      </PageHero>
      <section className="mx-auto max-w-6xl px-5 py-12">
        <div className="flex flex-wrap gap-2">
          {filters.map((x) => (
            <Link
              key={x.key}
              href={x.key === "semua" ? "/event" : `/event?f=${x.key}`}
              className={`chip px-4 py-2 text-sm ${
                active.key === x.key ? "bg-ink text-white" : "bg-white text-ink/70 ring-1 ring-ink/10 hover:text-ink"
              }`}
            >
              {x.label}
            </Link>
          ))}
        </div>
        {list.length === 0 ? (
          <p className="card mt-8 p-10 text-center text-ink/60">Belum ada event di kategori ini.</p>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((e) => (
              <EventCard key={e.slug} e={e} soldOut={quotas.get(e.slug)?.soldOut} almost={quotas.get(e.slug)?.almost} waiting={quotas.get(e.slug)?.waitingTotal} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
