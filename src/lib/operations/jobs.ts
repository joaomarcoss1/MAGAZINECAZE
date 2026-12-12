export const operationalJobs = {
  payments: "Webhooks de pagamento",
  reconcile: "Reconciliação de pedidos",
  notifications: "Notificações de pedidos",
  fiscal: "Documentos fiscais",
  suppliers: "Repasses por e-mail",
  imports: "Importação de catálogo",
  ga4: "Envio de compras ao GA4",
  meta: "Envio de compras à Meta",
} as const;

export type OperationalJob = keyof typeof operationalJobs;

export type JobHealth = {
  job: OperationalJob;
  finished_at: string;
  succeeded_at: string | null;
  duration_ms: number;
  http_status: number;
  failures_in_a_row: number;
};
