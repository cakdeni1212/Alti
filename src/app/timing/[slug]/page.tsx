import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getEventBySlug } from "@/lib/events";
import { canTime } from "@/lib/timing-auth";
import { db } from "@/lib/db";
import { bibPrefix } from "@/lib/bib";
import { Logo } from "@/components/Logo";
import { TimingLogin } from "./TimingLogin";
import { Scanner } from "./Scanner";

export const metadata: Metadata = { title: "Scan Timing", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function TimingPage({ params }: PageProps<"/timing/[slug]">) {
  const { slug } = await params;
  const event = await getEventBySlug(slug, true);
  if (!event) notFound();

  if (!(await canTime(event))) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink px-5">
        <div className="w-full max-w-sm">
          <div className="mb-6 flex justify-center"><Logo light size="lg" /></div>
          <div className="card p-6">
            <p className="eyebrow">Petugas timing</p>
            <h1 className="mt-1 text-3xl font-bold leading-tight">{event.title}</h1>
            <TimingLogin slug={event.slug} hasPin={Boolean(event.timing?.pin)} />
          </div>
        </div>
      </div>
    );
  }

  const regs = (await db.list(event.slug)).filter((r) => r.status === "paid" && r.bib);
  const points = [
    { id: "start", label: "Start" },
    ...(event.timing?.checkpoints ?? []).map((c) => ({ id: `cp:${c.id}`, label: `CP ${c.name}${c.km ? ` (KM ${c.km})` : ""}` })),
    { id: "finish", label: "Finish" },
  ];

  return (
    <Scanner
      slug={event.slug}
      title={event.title}
      prefix={bibPrefix(event)}
      points={points}
      categories={event.categories.map((c) => ({ id: c.id, name: c.name }))}
      roster={regs.map((r) => ({ bib: r.bib!, name: r.full_name, category: event.categories.find((c) => c.id === r.category_id)?.name ?? "" }))}
    />
  );
}
