import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { fiscalFilesBucket, type CustomerInvoice } from "@/lib/fiscal/customer-invoices";
import { limitRequest } from "@/lib/security/limits";
import { createAdminClient } from "@/lib/supabase/server";

const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export async function GET(request: Request, ctx: { params: Promise<{ id: string; format: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401, headers });
  const limited = await limitRequest(request, "privacy");
  if (limited) return limited;
  const { id, format } = await ctx.params;
  if (!z.uuid().safeParse(id).success || (format !== "pdf" && format !== "xml")) return new Response(null, { status: 404, headers });
  const db = createAdminClient();
  if (!db) return new Response(null, { status: 503, headers });
  const result = await db.rpc("customer_invoice_files", { p_user: user.id, p_invoice: id });
  if (result.error) return new Response(null, { status: 503, headers });
  const invoice = (result.data as CustomerInvoice[] | null)?.[0];
  if (!invoice) return new Response(null, { status: 404, headers });
  const path = format === "pdf" ? invoice.pdf_path : invoice.xml_path;
  const signed = await db.storage.from(fiscalFilesBucket).createSignedUrl(path, 120, { download: "nota-" + invoice.number + "." + format });
  if (signed.error) return new Response(null, { status: 503, headers });
  return NextResponse.redirect(signed.data.signedUrl, { headers });
}
