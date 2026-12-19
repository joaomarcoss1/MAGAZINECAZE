import type { Order } from "../../src/lib/orders/types";

export const orderFixture: Order = {
  id: "46358cdc-ad4c-47e7-a703-326660abf94d", number: "CZ-TESTE", userId: null,
  status: "pending", paymentMethod: "pix", paymentId: null, pix: null, checkoutUrl: null,
  createdAt: "2026-11-29T12:00:00.000Z", reservationEndsAt: "2026-11-29T12:30:00.000Z", paidAt: null,
  customer: { name: "Pessoa de Teste", email: "fixture@example.com", cpf: "52998224725", phone: "85912345678" },
  shippingAddress: { cep: "60000000", street: "Rua do Teste", number: "10", complement: "", district: "Centro", city: "Fortaleza", state: "CE" },
  items: [{
    productId: "c8b8249c-95b7-4139-b528-7b2ade5e4cc9", slug: "fixture", title: "Produto de teste",
    type: "fisico", quantity: 2, unitPriceCents: 1200,
  }],
  subtotalCents: 2400, shippingCents: 900, discountCents: 300, totalCents: 3000,
};
