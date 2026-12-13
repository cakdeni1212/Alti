import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  defaultSettings,
  OFFERED_KEY,
  type RegStatus,
  type Registration,
  type SiteSettings,
  type Store,
  type TimingRecord,
} from "./types";
import type { EventItem } from "@/content/site";
import type { Athlete } from "@/lib/athlete";
import type { Transaction } from "@/lib/finance";

const BUCKET = "bukti-transfer";
const ATHLETES = "athletes";
const FINANCE = "finance";
const TABLE = "registrations";

let client: SupabaseClient | null = null;
function sb() {
  if (!client) {
    client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    });
  }
  return client;
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

const extOf = (type: string) =>
  ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" })[type] ?? "bin";

const MEDIA_BUCKET = "media";

export const supabaseStore: Store = {
  kind: "supabase",

  async setBib(code, bib) {
    check(await sb().from(TABLE).update({ bib }).eq("code", code));
  },

  async setRaceStatus(code, race_status) {
    check(await sb().from(TABLE).update({ race_status }).eq("code", code));
  },

  async addTiming(recs) {
    if (recs.length === 0) return 0;
    const res = await sb()
      .from("timing_records")
      .upsert(recs, { onConflict: "client_id", ignoreDuplicates: true })
      .select("id");
    return (check(res) as unknown[] | null)?.length ?? 0;
  },

  async listTiming(slug) {
    return check(
      await sb().from("timing_records").select().eq("event_slug", slug).order("time_ms").limit(20000),
    ) as TimingRecord[];
  },

  async deleteTiming(id) {
    check(await sb().from("timing_records").delete().eq("id", id));
  },

  async listEvents() {
    const rows = check(await sb().from("events").select("data, sort").order("sort", { ascending: true })) as {
      data: EventItem;
    }[];
    if (rows.length > 0) return rows.map((r) => r.data);
    // Tabel kosong: bedakan "belum pernah diisi" dan "semua event dihapus"
    const s = await this.getSettings();
    return s.eventsInitialized ? [] : null;
  },

  async saveEvent(e, sort) {
    const existing = check(await sb().from("events").select("sort").eq("slug", e.slug).maybeSingle()) as {
      sort: number;
    } | null;
    let order = sort ?? existing?.sort;
    if (order === undefined) {
      const first = check(await sb().from("events").select("sort").order("sort").limit(1)) as { sort: number }[];
      order = first.length ? first[0].sort - 1 : 0;
    }
    check(
      await sb()
        .from("events")
        .upsert({ slug: e.slug, sort: order, data: e, updated_at: new Date().toISOString() }),
    );
  },

  async deleteEvent(slug) {
    check(await sb().from("events").delete().eq("slug", slug));
  },

  async getSettings() {
    const row = check(await sb().from("site_settings").select("value").eq("key", "site").maybeSingle()) as {
      value: Partial<SiteSettings>;
    } | null;
    const s = row?.value ?? {};
    return { ...defaultSettings, ...s, hero: { ...defaultSettings.hero, ...s.hero } };
  },

  async saveSettings(s) {
    check(
      await sb()
        .from("site_settings")
        .upsert({ key: "site", value: s, updated_at: new Date().toISOString() }),
    );
  },

  async saveMedia(file) {
    const name = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${extOf(file.type)}`;
    const up = await sb().storage.from(MEDIA_BUCKET).upload(name, file, {
      contentType: file.type,
      cacheControl: "31536000",
    });
    if (up.error) throw new Error(up.error.message);
    return name;
  },

  async readMedia(name) {
    return { redirect: sb().storage.from(MEDIA_BUCKET).getPublicUrl(name).data.publicUrl };
  },

  async deleteMedia(name) {
    await sb().storage.from(MEDIA_BUCKET).remove([name]);
  },

  async create(r) {
    return check(await sb().from(TABLE).insert(r).select().single()) as Registration;
  },

  async getByCode(code) {
    return check(await sb().from(TABLE).select().eq("code", code).maybeSingle()) as Registration | null;
  },

  async list(eventSlug) {
    let q = sb().from(TABLE).select().order("created_at", { ascending: false }).limit(5000);
    if (eventSlug) q = q.eq("event_slug", eventSlug);
    return check(await q) as Registration[];
  },

  async countActive(eventSlug) {
    const rows = check(
      await sb().from(TABLE).select("category_id").eq("event_slug", eventSlug).neq("status", "rejected"),
    ) as { category_id: string }[];
    const out: Record<string, number> = {};
    for (const r of rows) out[r.category_id] = (out[r.category_id] ?? 0) + 1;
    return out;
  },

  async existsActive(eventSlug, email, phone) {
    const rows = check(
      await sb()
        .from(TABLE)
        .select("id")
        .eq("event_slug", eventSlug)
        .neq("status", "rejected")
        .or(`email.eq.${email.toLowerCase().replace(/[,()"]/g, "")},phone.eq.${phone}`)
        .limit(1),
    ) as unknown[];
    return rows.length > 0;
  },

  async saveProof(code, file) {
    const row = await this.getByCode(code);
    if (!row) throw new Error("Pendaftaran tidak ditemukan");
    const name = `${row.event_slug}/${code}-${Date.now()}.${extOf(file.type)}`;
    const up = await sb().storage.from(BUCKET).upload(name, file, { contentType: file.type });
    if (up.error) throw new Error(up.error.message);
    const status: RegStatus = row.status === "pending" || row.status === "rejected" ? "uploaded" : row.status;
    check(
      await sb()
        .from(TABLE)
        .update({ proof_path: name, proof_uploaded_at: new Date().toISOString(), status })
        .eq("code", code),
    );
  },

  async readProof(p) {
    const res = await sb().storage.from(BUCKET).download(p);
    if (res.error || !res.data) return null;
    return { body: await res.data.arrayBuffer(), contentType: res.data.type || "application/octet-stream" };
  },

  async updateRegistration(code, patch) {
    check(await sb().from(TABLE).update(patch).eq("code", code));
  },

  async setStatus(code, status, note) {
    const patch: Record<string, unknown> = {
      status,
      verified_at: status === "paid" ? new Date().toISOString() : null,
    };
    if (note !== undefined) patch.admin_note = note;
    check(await sb().from(TABLE).update(patch).eq("code", code));
  },

  async offerSlot(code) {
    const row = await this.getByCode(code);
    if (!row) throw new Error("Pendaftaran tidak ditemukan");
    const answers = { ...row.answers, [OFFERED_KEY]: new Date().toISOString() };
    check(await sb().from(TABLE).update({ status: "pending", answers }).eq("code", code));
  },

  async deleteRegistration(code) {
    const row = await this.getByCode(code);
    if (!row) return;
    // hapus juga semua versi bukti transfer peserta ini di storage
    const listed = await sb().storage.from(BUCKET).list(row.event_slug, { search: `${code}-`, limit: 100 });
    const files = (listed.data ?? []).map((f) => `${row.event_slug}/${f.name}`);
    if (row.proof_path && !files.includes(row.proof_path)) files.push(row.proof_path);
    if (files.length) await sb().storage.from(BUCKET).remove(files);
    check(await sb().from(TABLE).delete().eq("code", code));
  },

  async listAthletes() {
    const rows = check(await sb().from(ATHLETES).select("data").limit(5000)) as { data: Athlete }[];
    return rows.map((r) => r.data);
  },

  async getAthlete(slug) {
    const row = check(await sb().from(ATHLETES).select("data").eq("slug", slug).maybeSingle()) as { data: Athlete } | null;
    return row?.data ?? null;
  },

  async saveAthlete(a) {
    check(await sb().from(ATHLETES).upsert({ slug: a.slug, data: a, updated_at: new Date().toISOString() }));
  },

  async deleteAthlete(slug) {
    check(await sb().from(ATHLETES).delete().eq("slug", slug));
  },

  async listFinance() {
    const rows = check(await sb().from(FINANCE).select("data").limit(10000)) as { data: Transaction }[];
    return rows.map((r) => r.data);
  },

  async getFinance(id) {
    const row = check(await sb().from(FINANCE).select("data").eq("id", id).maybeSingle()) as { data: Transaction } | null;
    return row?.data ?? null;
  },

  async saveFinance(t) {
    check(await sb().from(FINANCE).upsert({ id: t.id, data: t, updated_at: new Date().toISOString() }));
  },

  async deleteFinance(id) {
    check(await sb().from(FINANCE).delete().eq("id", id));
  },

  async saveReceipt(file) {
    // bucket privat yang sama dengan bukti transfer peserta
    const name = `keuangan/${crypto.randomUUID()}.${extOf(file.type)}`;
    const up = await sb().storage.from(BUCKET).upload(name, file, { contentType: file.type });
    if (up.error) throw new Error(up.error.message);
    return name;
  },

  async deleteReceipt(p) {
    await sb().storage.from(BUCKET).remove([p]);
  },
};
