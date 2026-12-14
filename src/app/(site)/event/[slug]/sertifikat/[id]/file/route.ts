import { getEventBySlug } from "@/lib/events";
import { certFileResponse, crewCert } from "@/lib/cert-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Unduh sertifikat panitia yang dibuat di server */
export async function GET(req: Request, ctx: RouteContext<"/event/[slug]/sertifikat/[id]/file">) {
  const { slug, id } = await ctx.params;
  const event = await getEventBySlug(slug);
  const job = event && crewCert(event, id);
  if (!job) return new Response("Sertifikat tidak ditemukan", { status: 404 });
  return certFileResponse(job, req);
}
