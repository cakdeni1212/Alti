import "server-only";
import type { Store } from "./types";
import { localStore } from "./local";
import { supabaseStore } from "./supabase";

export * from "./types";

export const useSupabase = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

/** Pakai Supabase jika env tersedia, kalau tidak pakai file lokal (.data/) */
export const db: Store = useSupabase ? supabaseStore : localStore;
