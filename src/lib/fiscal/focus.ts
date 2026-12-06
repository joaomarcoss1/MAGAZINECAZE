import { z } from "zod";
import { isProduction } from "../env";
import { isValidCPF, onlyDigits } from "../validators";

export const fiscalKinds = { nfe: "NF-e", nfse: "NFS-e municipal", nfsen: "NFS-e Nacional" } as const;
export const fiscalKind = z.enum(["nfe", "nfse", "nfsen"]);
export type FiscalKind = z.infer<typeof fiscalKind>;
export type FiscalEnvironment = "sandbox" | "production";
const fiscalOrigins: Record<FiscalEnvironment, string> = {
  sandbox: "https://homologacao.focusnfe.com.br", production: "https://api.focusnfe.com.br",
};

function normalizedCnpj(value: unknown) {
  return typeof value === "string" ? value.replace(/[./\s-]/g, "").toUpperCase() : "";
}

export function focusSandboxSettings(env = process.env) {
  const token = env.FOCUS_NFE_HOMOLOG_TOKEN?.trim();
  const account = normalizedCnpj(env.FOCUS_NFE_HOMOLOG_CNPJ);
  return token && /^[A-Z0-9]{12}\d{2}$/.test(account) ? { token, account } : null;
}

export function focusSettings(env = process.env): { token: string; account: string; environment: FiscalEnvironment } | null {
  if (!env.FOCUS_NFE_MODE || env.FOCUS_NFE_MODE === "sandbox") {
    const sandbox = focusSandboxSettings(env);
    return sandbox && { ...sandbox, environment: "sandbox" };
  }
  const live = env.VERCEL_ENV ? env.VERCEL_ENV === "production" : isProduction(env);
  if (env.FOCUS_NFE_MODE !== "production" || !live) return null;
  const token = env.FOCUS_NFE_PRODUCTION_TOKEN?.trim();
  const account = normalizedCnpj(env.FOCUS_NFE_PRODUCTION_CNPJ);
  return token && /^[A-Z0-9]{12}\d{2}$/.test(account) && account === normalizedCnpj(env.NEXT_PUBLIC_COMPANY_CNPJ)
    ? { token, account, environment: "production" } : null;
}

export function reviewedFiscalPayload(kind: FiscalKind, value: unknown, account: string) {
  const payload = z.record(z.string(), z.unknown()).safeParse(value);
  if (!payload.success) return null;
  const fields = payload.data;
  const issuer = kind === "nfe" ? fields.cnpj_emitente : kind === "nfsen" ? fields.cnpj_prestador :
    z.object({ cnpj: z.string() }).safeParse(fields.prestador).data?.cnpj;
  return normalizedCnpj(issuer) === account ? fields : null;
}

export function fiscalPayloadMatchesBuyer(kind: FiscalKind, payload: Record<string, unknown>, cpf: unknown) {
  const target = kind === "nfe" ? payload.cpf_destinatario : kind === "nfsen" ? payload.cpf_tomador :
    z.object({ cpf: z.string() }).safeParse(payload.tomador).data?.cpf;
  return typeof target === "string" && typeof cpf === "string" && isValidCPF(cpf) && onlyDigits(target) === onlyDigits(cpf);
}

type Status = "processing" | "authorized" | "rejected" | "cancelled" | "review";
type FocusResult = { status: Status; number: string | null };

export function maySubmitFiscal(environment: FiscalEnvironment, orderStatus: string, documentStatus: string, providerStatus?: Status) {
  if (orderStatus !== "paid") return false;
  if (providerStatus === "rejected") return documentStatus === "queued";
  if (providerStatus) return false;
  return documentStatus === "queued" || (environment === "sandbox" && documentStatus === "processing");
}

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
  return focusRequest("sandbox", token, kind, id, payload);
}

export async function focusRequest(
  environment: FiscalEnvironment, token: string, kind: FiscalKind, id: string, payload?: Record<string, unknown>,
  identity?: { account: string; number: string | null },
) {
  const reference = z.uuid().parse(id).replaceAll("-", "");
  const url = fiscalOrigins[environment] + "/v2/" + kind + (payload ? "?ref=" : "/") + reference;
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
  const answer: unknown = await response.json();
  const result = normalizeFiscalResult(answer);
  if (identity) {
    const reported = z.object({ ref: z.string(), cnpj_emitente: z.string() }).safeParse(answer);
    if (!reported.success || reported.data.ref !== reference || normalizedCnpj(reported.data.cnpj_emitente) !== identity.account ||
      (identity.number !== null && result.number !== identity.number)) throw new Error("Identidade do documento fiscal divergente.");
  }
  return result;
}

export const fiscalCancellationReason = z.string().trim().min(15).max(255);

export async function requestFiscalCancellation(environment: FiscalEnvironment, token: string, kind: FiscalKind, id: string, reason: string) {
  const reference = z.uuid().parse(id).replaceAll("-", "");
  const response = await fetch(fiscalOrigins[environment] + "/v2/" + kind + "/" + reference, {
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
