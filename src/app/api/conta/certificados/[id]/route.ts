import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { certificatePdf, type CourseCertificate } from "@/lib/courses/certificate";
import { limitRequest } from "@/lib/security/limits";
import { createAdminClient } from "@/lib/supabase/server";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401, headers });
  const limited = await limitRequest(request, "download");
  if (limited) return limited;
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return new Response(null, { status: 404, headers });
  const db = createAdminClient();
  if (!db) return new Response(null, { status: 503, headers });
  const { data, error } = await db.rpc("course_certificate_for_user", { p_user: user.id, p_certificate: id.data });
  if (error) return new Response(null, { status: 503, headers });
  const record = (data as CourseCertificate[] | null)?.[0];
  if (!record) return new Response(null, { status: 404, headers });
  const bytes = await certificatePdf(record);
  return new Response(bytes, { headers: { ...headers, "Content-Type": "application/pdf",
    "Content-Disposition": 'attachment; filename="certificado-' + id.data + '.pdf"' } });
}
