import "server-only";
import type { Store } from "./types";
import { localStore } from "./local";
import { supabaseStore } from "./supabase";

export * from "./types";

export const useSupabase = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

const MISSING =
  "Database belum tersambung: SUPABASE_URL dan/atau SUPABASE_SERVICE_ROLE_KEY belum diisi di Vercel → Settings → Environment Variables (lalu Redeploy).";

/** Di Vercel, mode lokal tidak bisa dipakai (file tidak bisa ditulis) — beri pesan jelas */
const missingStore = new Proxy({} as Store, {
  get(_t, prop) {
    if (prop === "kind") return "local";
    return () => {
      console.error(MISSING);
      throw new Error(MISSING);
    };
  },
});

/** Pakai Supabase jika env tersedia, kalau tidak pakai file lokal (.data/) */
export const db: Store = useSupabase ? supabaseStore : process.env.VERCEL ? missingStore : localStore;
