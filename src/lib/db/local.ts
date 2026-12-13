import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import {
  defaultSettings,
  OFFERED_KEY,
  type RegStatus,
  type Registration,
  type Store,
  type TimingRecord,
} from "./types";
import type { EventItem } from "@/content/site";
import type { Athlete } from "@/lib/athlete";
import type { Transaction } from "@/lib/finance";

/**
 * Penyimpanan lokal untuk development (tanpa Supabase).
 * Data disimpan di folder .data/ — JANGAN dipakai di production/Vercel.
 */
const DIR = path.join(process.cwd(), ".data");
const FILE = path.join(DIR, "registrations.json");
const UPLOADS = path.join(DIR, "uploads");

let queue: Promise<unknown> = Promise.resolve();
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

async function readAll(): Promise<Registration[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8"));
  } catch {
    return [];
  }
}

async function writeAll(rows: Registration[]) {
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(rows, null, 2));
}

const extOf = (type: string) =>
  ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" })[type] ?? "bin";

const typeOf = (p: string) =>
  ({ jpg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" })[
    p.split(".").pop() ?? ""
  ] ?? "application/octet-stream";

const SETTINGS = path.join(DIR, "settings.json");
const MEDIA = path.join(DIR, "media");

const EVENTS = path.join(DIR, "events.json");

type EventRow = { slug: string; sort: number; data: EventItem };

async function readEvents(): Promise<EventRow[] | null> {
  try {
    return JSON.parse(await fs.readFile(EVENTS, "utf8"));
  } catch {
    return null;
  }
}

const TIMING = path.join(DIR, "timing.json");

async function readTiming(): Promise<TimingRecord[]> {
  try {
    return JSON.parse(await fs.readFile(TIMING, "utf8"));
  } catch {
    return [];
  }
}

const ATHLETES = path.join(DIR, "athletes.json");

async function readAthletes(): Promise<Athlete[]> {
  try {
    return JSON.parse(await fs.readFile(ATHLETES, "utf8"));
  } catch {
    return [];
  }
}

const FINANCE = path.join(DIR, "finance.json");

async function readFinance(): Promise<Transaction[]> {
  try {
    return JSON.parse(await fs.readFile(FINANCE, "utf8"));
  } catch {
    return [];
  }
}

async function writeFinance(rows: Transaction[]) {
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(FINANCE, JSON.stringify(rows, null, 2));
}

async function patchReg(code: string, patch: Partial<Registration>) {
  const rows = await readAll();
  const row = rows.find((r) => r.code === code);
  if (!row) throw new Error("Pendaftaran tidak ditemukan");
  Object.assign(row, patch);
  await writeAll(rows);
}

export const localStore: Store = {
  kind: "local",

  updateRegistration: (code, patch) => locked(() => patchReg(code, patch)),

  setBib: (code, bib) => locked(() => patchReg(code, { bib })),
  setRaceStatus: (code, race_status) => locked(() => patchReg(code, { race_status })),

  addTiming: (recs) =>
    locked(async () => {
      const rows = await readTiming();
      const seen = new Set(rows.map((r) => r.client_id));
      let n = 0;
      for (const r of recs) {
        if (seen.has(r.client_id)) continue;
        seen.add(r.client_id);
        rows.push({ ...r, id: randomUUID(), created_at: new Date().toISOString() });
        n++;
      }
      await fs.mkdir(DIR, { recursive: true });
      await fs.writeFile(TIMING, JSON.stringify(rows, null, 2));
      return n;
    }),

  async listTiming(slug) {
    return (await readTiming()).filter((r) => r.event_slug === slug);
  },

  deleteTiming: (id) =>
    locked(async () => {
      const rows = (await readTiming()).filter((r) => r.id !== id);
      await fs.writeFile(TIMING, JSON.stringify(rows, null, 2));
    }),

  async listEvents() {
    const rows = await readEvents();
    return rows ? rows.sort((a, b) => a.sort - b.sort).map((r) => r.data) : null;
  },

  saveEvent: (e, sort) =>
    locked(async () => {
      const rows = (await readEvents()) ?? [];
      const i = rows.findIndex((r) => r.slug === e.slug);
      if (i >= 0) rows[i] = { slug: e.slug, sort: sort ?? rows[i].sort, data: e };
      else rows.push({ slug: e.slug, sort: sort ?? (rows.length ? Math.min(...rows.map((r) => r.sort)) - 1 : 0), data: e });
      await fs.mkdir(DIR, { recursive: true });
      await fs.writeFile(EVENTS, JSON.stringify(rows, null, 2));
    }),

  deleteEvent: (slug) =>
    locked(async () => {
      const rows = ((await readEvents()) ?? []).filter((r) => r.slug !== slug);
      await fs.mkdir(DIR, { recursive: true });
      await fs.writeFile(EVENTS, JSON.stringify(rows, null, 2));
    }),

  async getSettings() {
    try {
      const s = JSON.parse(await fs.readFile(SETTINGS, "utf8"));
      return { ...defaultSettings, ...s, hero: { ...defaultSettings.hero, ...s.hero } };
    } catch {
      return structuredClone(defaultSettings);
    }
  },

  saveSettings: (s) =>
    locked(async () => {
      await fs.mkdir(DIR, { recursive: true });
      await fs.writeFile(SETTINGS, JSON.stringify(s, null, 2));
    }),

  async saveMedia(file) {
    await fs.mkdir(MEDIA, { recursive: true });
    const name = `${Date.now()}-${randomUUID().slice(0, 8)}.${extOf(file.type)}`;
    await fs.writeFile(path.join(MEDIA, name), Buffer.from(await file.arrayBuffer()));
    return name;
  },

  async readMedia(name) {
    try {
      const safe = path.basename(name);
      const buf = await fs.readFile(path.join(MEDIA, safe));
      return {
        body: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer,
        contentType: typeOf(safe),
      };
    } catch {
      return null;
    }
  },

  async deleteMedia(name) {
    await fs.rm(path.join(MEDIA, path.basename(name)), { force: true });
  },

  create: (r) =>
    locked(async () => {
      const rows = await readAll();
      const row: Registration = {
        ...r,
        id: randomUUID(),
        status: r.status ?? "pending",
        bib: null,
        race_status: null,
        proof_path: null,
        proof_uploaded_at: null,
        admin_note: "",
        verified_at: null,
        created_at: new Date().toISOString(),
      };
      rows.push(row);
      await writeAll(rows);
      return row;
    }),

  async getByCode(code) {
    return (await readAll()).find((r) => r.code === code) ?? null;
  },

  async list(eventSlug) {
    const rows = await readAll();
    return rows
      .filter((r) => !eventSlug || r.event_slug === eventSlug)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async countActive(eventSlug) {
    const out: Record<string, number> = {};
    for (const r of await readAll()) {
      if (r.event_slug === eventSlug && r.status !== "rejected") {
        out[r.category_id] = (out[r.category_id] ?? 0) + 1;
      }
    }
    return out;
  },

  async existsActive(eventSlug, email, phone) {
    return (await readAll()).some(
      (r) =>
        r.event_slug === eventSlug &&
        r.status !== "rejected" &&
        (r.email.toLowerCase() === email.toLowerCase() || r.phone === phone),
    );
  },

  saveProof: (code, file) =>
    locked(async () => {
      const rows = await readAll();
      const row = rows.find((r) => r.code === code);
      if (!row) throw new Error("Pendaftaran tidak ditemukan");
      await fs.mkdir(UPLOADS, { recursive: true });
      const name = `${code}-${Date.now()}.${extOf(file.type)}`;
      await fs.writeFile(path.join(UPLOADS, name), Buffer.from(await file.arrayBuffer()));
      row.proof_path = name;
      row.proof_uploaded_at = new Date().toISOString();
      if (row.status === "pending" || row.status === "rejected") row.status = "uploaded";
      await writeAll(rows);
    }),

  async readProof(p) {
    try {
      const safe = path.basename(p);
      const buf = await fs.readFile(path.join(UPLOADS, safe));
      return {
        body: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer,
        contentType: typeOf(safe),
      };
    } catch {
      return null;
    }
  },

  setStatus: (code, status: RegStatus, note) =>
    locked(async () => {
      const rows = await readAll();
      const row = rows.find((r) => r.code === code);
      if (!row) throw new Error("Pendaftaran tidak ditemukan");
      row.status = status;
      if (note !== undefined) row.admin_note = note;
      row.verified_at = status === "paid" ? new Date().toISOString() : null;
      await writeAll(rows);
    }),

  offerSlot: (code) =>
    locked(async () => {
      const rows = await readAll();
      const row = rows.find((r) => r.code === code);
      if (!row) throw new Error("Pendaftaran tidak ditemukan");
      row.status = "pending";
      row.answers = { ...row.answers, [OFFERED_KEY]: new Date().toISOString() };
      await writeAll(rows);
    }),

  deleteRegistration: (code) =>
    locked(async () => {
      const rows = await readAll();
      const row = rows.find((r) => r.code === code);
      if (!row) return;
      if (row.proof_path) await fs.rm(path.join(UPLOADS, path.basename(row.proof_path)), { force: true });
      await writeAll(rows.filter((r) => r.code !== code));
    }),

  async listAthletes() {
    return readAthletes();
  },

  async getAthlete(slug) {
    return (await readAthletes()).find((a) => a.slug === slug) ?? null;
  },

  saveAthlete: (a) =>
    locked(async () => {
      const rows = await readAthletes();
      const i = rows.findIndex((r) => r.slug === a.slug);
      if (i >= 0) rows[i] = a;
      else rows.push(a);
      await fs.mkdir(DIR, { recursive: true });
      await fs.writeFile(ATHLETES, JSON.stringify(rows, null, 2));
    }),

  deleteAthlete: (slug) =>
    locked(async () => {
      const rows = (await readAthletes()).filter((r) => r.slug !== slug);
      await fs.mkdir(DIR, { recursive: true });
      await fs.writeFile(ATHLETES, JSON.stringify(rows, null, 2));
    }),

  async listFinance() {
    return readFinance();
  },

  async getFinance(id) {
    return (await readFinance()).find((t) => t.id === id) ?? null;
  },

  saveFinance: (t) =>
    locked(async () => {
      const rows = await readFinance();
      const i = rows.findIndex((r) => r.id === t.id);
      if (i >= 0) rows[i] = t;
      else rows.push(t);
      await writeFinance(rows);
    }),

  deleteFinance: (id) =>
    locked(async () => {
      await writeFinance((await readFinance()).filter((r) => r.id !== id));
    }),

  async saveReceipt(file) {
    await fs.mkdir(UPLOADS, { recursive: true });
    const name = `kas-${randomUUID()}.${extOf(file.type)}`;
    await fs.writeFile(path.join(UPLOADS, name), Buffer.from(await file.arrayBuffer()));
    return name;
  },

  async deleteReceipt(p) {
    await fs.rm(path.join(UPLOADS, path.basename(p)), { force: true });
  },
};
