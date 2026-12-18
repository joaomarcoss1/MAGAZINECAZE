export const returnKinds = { exchange: "Troca", return: "Devolução", cancel: "Cancelamento" } as const;

export const returnStates = {
  requested: "Em análise", approved: "Cancelamento aprovado", authorized: "Postagem autorizada", received: "Produto recebido pela loja", exchanged: "Troca concluída",
} as const;

export type OrderReturn = {
  id: string;
  order_id: string;
  kind: keyof typeof returnKinds;
  status: keyof typeof returnStates;
  reason: string;
  requested_at: string;
  return_code: string | null;
  reverse_started_at: string | null;
  reverse_label_id: string | null;
};
