import kaldera2026 from "./kaldera-bromo-2026.json";

/** Jalur GPX yang sudah diringkas: [lat, lon, elevasi m, km kumulatif] */
export type Track = { name: string; km: number; gain: number; pts: [number, number, number, number][] };

/** Jalur per event (slug) — dipakai race replay */
export const tracks: Record<string, Track> = {
  "kaldera-bromo-2026": kaldera2026 as Track,
};
