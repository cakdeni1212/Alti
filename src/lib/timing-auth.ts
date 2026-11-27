import "server-only";
import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "crypto";
import type { EventItem } from "@/content/site";
import { isAdmin } from "@/lib/auth";

const cookieName = (slug: string) => `alti_timing_${slug.replace(/[^a-z0-9-]/g, "")}`;

function sig(slug: string, pin: string) {
  const secret = process.env.ADMIN_SECRET || process.env.ADMIN_PASSWORD || "dev";
  return createHmac("sha256", secret).update(`${slug}:${pin}`).digest("base64url");
}

/** Login petugas scan pakai PIN event */
export async function timingLogin(event: EventItem, pin: string) {
  const expected = event.timing?.pin;
  if (!expected) return false;
  const a = Buffer.from(pin.trim());
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  (await cookies()).set(cookieName(event.slug), sig(event.slug, expected), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 36,
  });
  return true;
}

/** Admin atau petugas dengan PIN yang benar */
export async function canTime(event: EventItem) {
  if (await isAdmin()) return true;
  const pin = event.timing?.pin;
  if (!pin) return false;
  const v = (await cookies()).get(cookieName(event.slug))?.value;
  if (!v) return false;
  const a = Buffer.from(v);
  const b = Buffer.from(sig(event.slug, pin));
  return a.length === b.length && timingSafeEqual(a, b);
}
