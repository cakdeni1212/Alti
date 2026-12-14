import { getEventBySlug } from "@/lib/events";
import { certFileResponse, participantCert } from "@/lib/cert-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Unduh sertifikat peserta yang dibuat di server (untuk HP yang gagal membuat file sendiri) */
export async function GET(req: Request, ctx: RouteContext<"/event/[slug]/hasil/[bib]/file">) {
  const { slug, bib } = await ctx.params;
  const event = await getEventBySlug(slug);
  const job = event && (await participantCert(event, bib));
  if (!job) return new Response("Sertifikat tidak ditemukan", { status: 404 });
  return certFileResponse(job, req);
}
