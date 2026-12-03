import "server-only";
import { z } from "zod";
import { labelSender } from "./label-data";

export function labelsEnabled() {
  return process.env.MELHOR_ENVIO_LABELS === "1" && process.env.NEXT_PUBLIC_FREIGHT_MODE === "melhor-envio";
}

export function labelHost(sandbox: boolean) {
  return sandbox ? "https://sandbox.melhorenvio.com.br" : "https://melhorenvio.com.br";
}

export function configuredSender() {
  if (!process.env.MELHOR_ENVIO_TOKEN || !process.env.MELHOR_ENVIO_USER_AGENT) {
    throw new Error("Configure o token e a identificação da integração do Melhor Envio.");
  }
  try {
    const sender = labelSender.parse(JSON.parse(process.env.MELHOR_ENVIO_LABEL_SENDER ?? ""));
    if (sender.postal_code === process.env.MELHOR_ENVIO_ORIGIN_CEP) return sender;
  } catch {}
  throw new Error("Configure os dados fiscais e o CEP de origem do remetente.");
}

export class LabelProviderError extends Error {
  constructor(readonly status: number) {
    super("O Melhor Envio não confirmou a operação.");
  }
}

export async function labelApi(sandbox: boolean, path: string, body?: object) {
  const token = process.env.MELHOR_ENVIO_TOKEN;
  const agent = process.env.MELHOR_ENVIO_USER_AGENT;
  if (!token || !agent || sandbox !== (process.env.MELHOR_ENVIO_SANDBOX !== "0")) {
    throw new LabelProviderError(0);
  }
  const response = await fetch(labelHost(sandbox) + "/api/v2/me" + path, {
    method: body ? "POST" : "GET", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
    headers: { Authorization: "Bearer " + token, "User-Agent": agent, Accept: "application/json", "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => null);
  if (!response?.ok) throw new LabelProviderError(response?.status ?? 0);
  return response.json().catch(() => null) as Promise<unknown>;
}

export const labelId = z.uuid();
export const remoteLabel = z.object({
  id: labelId,
  status: z.string().optional(),
  generated_at: z.string().nullish(),
  tracking: z.string().nullish(),
  tags: z.array(z.object({ tag: z.string() })).nullish(),
});

export async function readLabel(sandbox: boolean, id: string) {
  try {
    return remoteLabel.parse(await labelApi(sandbox, "/orders/" + id));
  } catch (error) {
    if (!(error instanceof LabelProviderError) || error.status !== 404) throw error;
    return remoteLabel.parse(await labelApi(sandbox, "/cart/" + id));
  }
}
