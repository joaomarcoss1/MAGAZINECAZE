import { z } from "zod";

export const fiscalKinds = { nfe: "NF-e", nfse: "NFS-e municipal", nfsen: "NFS-e Nacional" } as const;
export const fiscalKind = z.enum(["nfe", "nfse", "nfsen"]);
export type FiscalKind = z.infer<typeof fiscalKind>;

function normalizedCnpj(value: unknown) {
  return typeof value === "string" ? value.replace(/[./\s-]/g, "").toUpperCase() : "";
}

export function focusSandboxSettings() {
  const token = process.env.FOCUS_NFE_HOMOLOG_TOKEN?.trim();
  const account = normalizedCnpj(process.env.FOCUS_NFE_HOMOLOG_CNPJ);
  return token && /^[A-Z0-9]{12}\d{2}$/.test(account) ? { token, account } : null;
}

export function reviewedFiscalPayload(kind: FiscalKind, value: unknown, account: string) {
  const payload = z.record(z.string(), z.unknown()).safeParse(value);
  if (!payload.success) return null;
  const fields = payload.data;
  const issuer = kind === "nfe" ? fields.cnpj_emitente : kind === "nfsen" ? fields.cnpj_prestador :
    z.object({ cnpj: z.string() }).safeParse(fields.prestador).data?.cnpj;
  return normalizedCnpj(issuer) === account ? fields : null;
}

type Status = "processing" | "authorized" | "rejected" | "cancelled" | "review";
type FocusResult = { status: Status; number: string | null };

export function normalizeFiscalResult(value: unknown): FocusResult {
  const parsed = z.object({ status: z.string(), numero: z.union([z.string(), z.number()]).nullish() }).safeParse(value);
  if (!parsed.success) return { status: "review", number: null };
  const { status, numero } = parsed.data;
  const number = numero === undefined || numero === null ? null : String(numero).slice(0, 40);
  switch (status) {
    case "autorizado": return { status: "authorized", number };
    case "processando_autorizacao": return { status: "processing", number: null };
    case "erro_autorizacao":
    case "denegado": return { status: "rejected", number: null };
    case "cancelado": return { status: "cancelled", number };
    default: return { status: "review", number: null };
  }
}

export async function focusSandboxRequest(token: string, kind: FiscalKind, id: string, payload?: Record<string, unknown>) {
  const reference = z.uuid().parse(id).replaceAll("-", "");
  const url = "https://homologacao.focusnfe.com.br/v2/" + kind + (payload ? "?ref=" : "/") + reference;
  const response = await fetch(url, {
    method: payload ? "POST" : "GET", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(4000),
    headers: {
      Authorization: "Basic " + Buffer.from(token + ":").toString("base64"),
      "Content-Type": "application/json", Accept: "application/json",
    },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  if (!payload && response.status === 404) return null;
  if (payload && [400, 415, 422].includes(response.status)) return { status: "rejected", number: null } as const;
  if (!response.ok) throw new Error("A Focus NFe não confirmou a operação.");
  return normalizeFiscalResult(await response.json());
}

export const fiscalCancellationReason = z.string().trim().min(15).max(255);

export async function requestFiscalCancellation(token: string, kind: FiscalKind, id: string, reason: string) {
  const reference = z.uuid().parse(id).replaceAll("-", "");
  const response = await fetch("https://homologacao.focusnfe.com.br/v2/" + kind + "/" + reference, {
    method: "DELETE", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(4000),
    headers: { Authorization: "Basic " + Buffer.from(token + ":").toString("base64"),
      "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ justificativa: fiscalCancellationReason.parse(reason) }),
  });
  const answer = z.object({ status: z.string() }).safeParse(await response.json().catch(() => null));
  if (response.ok && answer.data?.status === "cancelado") return "cancelled";
  if (response.status < 500 && answer.data?.status === "erro_cancelamento") return "rejected";
  return "checking";
}
