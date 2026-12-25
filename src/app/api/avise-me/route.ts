import type { NextRequest } from "next/server";
import { z } from "zod";
import { authenticationOrigin } from "@/lib/security/authentication-origin";
import { limitRequest } from "@/lib/security/limits";
import { createClient } from "@/lib/supabase/server";

const body = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  source: z.enum(["carrinho", "checkout", "produto"]),
  // Campo isca: pessoas não veem; robôs costumam preencher.
  site: z.string().max(0).optional(),
}).strict();

const noStore = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  if (!authenticationOrigin(request)) return Response.json({ error: "Origem inválida." }, { status: 403, headers: noStore });
  const input = body.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ error: "Informe um e-mail válido." }, { status: 422, headers: noStore });
  const limited = await limitRequest(request, "avise-me", input.data.email);
  if (limited) return limited;
  const db = await createClient();
  if (!db) return Response.json({ error: "Cadastro indisponível no momento." }, { status: 503, headers: noStore });
  const { error } = await db.rpc("join_launch_waitlist", { p_email: input.data.email, p_source: input.data.source });
  if (error) return Response.json({ error: "Não foi possível registrar agora. Tente de novo em instantes." }, { status: 503, headers: noStore });
  return Response.json({ ok: true }, { headers: noStore });
}
