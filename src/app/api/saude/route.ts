import { NextResponse } from "next/server";
import { createPublicClient } from "@/lib/supabase/server";
import { redisCredentials } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * Saúde da aplicação para monitores externos (UptimeRobot, Better Stack).
 * Responde 200 quando o banco atende; 503 quando não. Não expõe segredos nem detalhes internos.
 */
export async function GET() {
  const startedAt = Date.now();
  const db = createPublicClient();
  let database: "ok" | "falha" | "nao_configurado" = "nao_configurado";
  if (db) {
    const { error } = await db.from("categories").select("slug", { head: true, count: "exact" }).limit(1)
      .abortSignal(AbortSignal.timeout(3000));
    database = error ? "falha" : "ok";
  }
  const { url, token } = redisCredentials(process.env);
  const healthy = database !== "falha";
  return NextResponse.json({
    status: healthy ? "ok" : "degradado",
    banco: database,
    limite_de_requisicoes: url && token ? "configurado" : "nao_configurado",
    revisao: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    tempo_ms: Date.now() - startedAt,
  }, { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
