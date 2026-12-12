import { z } from "zod";

export const operationalQueues = {
  payments: "Webhooks de pagamento",
  notifications: "Notificações de pedidos",
  fiscal: "Documentos fiscais",
  fiscal_production: "Documentos fiscais em produção",
  fiscal_sandbox: "Documentos fiscais em homologação",
  suppliers: "Repasses atrasados",
  imports: "Importações de catálogo",
  ga4: "Compras no GA4",
  meta: "Compras na Meta",
};

const total = z.number().int().nonnegative();
export const operationalSnapshot = z.object({
  measured_at: z.string(),
  queues: z.array(z.object({
    name: z.enum(Object.keys(operationalQueues) as (keyof typeof operationalQueues)[]),
    ready: total, attention: total.nullable(), oldest_seconds: total.nullable(),
  })),
  paid_without_published_invoice: total,
});
