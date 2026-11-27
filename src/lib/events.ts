import "server-only";
import { cache } from "react";
import { seedEvents, type EventItem } from "@/content/site";
import { db } from "@/lib/db";

/** Isi database dengan data awal event (sekali saja) */
async function ensureSeeded(): Promise<EventItem[]> {
  const list = await db.listEvents();
  if (list !== null) return list;
  for (let i = 0; i < seedEvents.length; i++) await db.saveEvent(seedEvents[i], i);
  const s = await db.getSettings();
  await db.saveSettings({ ...s, eventsInitialized: true });
  return seedEvents;
}

/** Semua event (termasuk draft) — untuk admin */
export const getAllEvents = cache(async () => ensureSeeded());

/** Event yang dipublikasikan — untuk website publik */
export const getPublicEvents = cache(async () =>
  (await ensureSeeded())
    .filter((e) => e.published !== false)
    // PIN timing tidak boleh ikut ke halaman publik
    .map((e) => (e.timing ? { ...e, timing: { ...e.timing, pin: undefined } } : e)),
);

export const getEventBySlug = cache(async (slug: string, includeDrafts = false) => {
  const list = includeDrafts ? await getAllEvents() : await getPublicEvents();
  return list.find((e) => e.slug === slug);
});
