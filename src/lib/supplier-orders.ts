import type { Order } from "@/lib/orders/types";

export const supplierItemLabels = { pending: "Aguardando repasse", forwarded: "Repassado", shipped: "Postado", delivered: "Entregue" } as const;

export type SupplierOrderItem = {
  order_item_id: number;
  order_id: string;
  supplier_name: string;
  channel: "email" | "api" | "spreadsheet";
  recipient_email: string | null;
  supplier_sku: string;
  variant_sku: string | null;
  quantity: number;
  unit_cost_cents: number;
  due_at: string;
  status: keyof typeof supplierItemLabels;
  tracking_code: string | null;
  attempts: number;
};

export function supplierOrderFields(order: Order, item: SupplierOrderItem): [string, string | number][] {
  const address = order.shippingAddress;
  if (!address) throw new Error("Endereço de entrega indisponível.");
  return [
    ["Pedido", order.number], ["Item", item.order_item_id], ["SKU do fornecedor", item.supplier_sku],
    ["SKU da variação na loja", item.variant_sku ?? ""], ["Quantidade", item.quantity],
    ["Custo unitário (centavos)", item.unit_cost_cents],
    ["Destinatário", order.customer.name], ["Telefone", order.customer.phone], ["Rua", address.street],
    ["Número", address.number], ["Complemento", address.complement], ["Bairro", address.district],
    ["Cidade", address.city], ["UF", address.state], ["CEP", address.cep],
  ];
}
