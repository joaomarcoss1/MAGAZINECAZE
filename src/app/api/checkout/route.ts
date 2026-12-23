import { createHash } from "node:crypto";
import { z } from "zod";
import { NextResponse, type NextRequest } from "next/server";
import { getProductVariants, getProductsByIds } from "@/lib/catalog/repository";
import { ga4Settings } from "@/lib/analytics/ga4";
import { metaBrowser, metaSettings } from "@/lib/analytics/meta";
import { pixelSettings } from "@/lib/analytics/pixels";
import { consentedVisitor } from "@/lib/consent-server";
import { measuredVisit } from "@/lib/visit-server";
import { checkoutCampaign } from "@/lib/campaign-server";
import { checkoutAffiliate } from "@/lib/affiliate-server";
import { store } from "@/lib/config";
import { checkoutAccess, isCatalogOnly } from "@/lib/env";
import { pixPrice } from "@/lib/format";
import { getCurrentUser } from "@/lib/auth";
import { attachPayment, CheckoutConflict, claimCheckoutPayment, createOrder, findCheckoutOrder, getOrder } from "@/lib/orders/store";
import type { OrderItem } from "@/lib/orders/types";
import { observePaymentResponse, type PaymentTrace } from "@/lib/payments/telemetry";
import { cardCookie, signCardSession } from "@/lib/payments/card-session";
import { isPaymentSimulated, getPaymentProvider } from "@/lib/payments";
import { FreightError, getFreightQuotes, usesCarrierQuotes, type FreightQuote } from "@/lib/shipping/quotes";
import { shippingFor } from "@/lib/shipping";
import { checkoutSchema } from "@/lib/validators";

import { limitRequest } from "@/lib/security/limits";
import { verifyCheckoutChallenge } from "@/lib/security/turnstile";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return observePaymentResponse("checkout", (trace) => checkout(req, trace));
}

async function checkout(req: NextRequest, trace: PaymentTrace) {
  if (isCatalogOnly(process.env)) {
    trace.access = "paused";
    return NextResponse.json({ error: "Novas compras estão temporariamente pausadas." }, { status: 503 });
  }
  const parsed = checkoutSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const fields = z.flattenError(parsed.error).fieldErrors;
    const inputErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      if (issue.path.length > 1) (inputErrors[issue.path.join(".")] ??= []).push(issue.message);
    }
    return NextResponse.json(
      { error: "Dados inválidos", fields: { ...fields, ...inputErrors } },
      { status: 422 },
    );
  }
  const input = parsed.data;
  trace.method = input.method;
  if (input.cardBrick && (input.method !== "card" || !process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY || isPaymentSimulated())) {
    return NextResponse.json({ error: "Cartão na loja indisponível. Escolha o pagamento externo." }, { status: 422 });
  }
  const key = z.uuid().safeParse(req.headers.get("Idempotency-Key"));
  if (!key.success) return NextResponse.json({ error: "Identificador de compra inválido." }, { status: 422 });
  const challenge = await verifyCheckoutChallenge(input.captchaToken);
  if (challenge !== "valid") {
    return NextResponse.json(
      { error: challenge === "invalid" ? "Refaça a verificação de segurança." : "Verificação indisponível. Tente novamente." },
      { status: challenge === "invalid" ? 403 : 503 },
    );
  }

  const user = await getCurrentUser();
  const { captchaToken: _captcha, ...intent } = input;
  void _captcha;
  const digest = createHash("sha256").update(JSON.stringify({ user: user?.id ?? null, ...intent })).digest("hex");

  try {
    const previous = await findCheckoutOrder(key.data, digest);
    if (previous) {
      trace.orderId = previous.id;
      trace.replay = true;
      return await paymentFor(previous, input.cardBrick);
    }
    const access = checkoutAccess(process.env, user, input.customer.email);
    if (access === "paused") {
      trace.access = access;
      return NextResponse.json({ error: "Novas compras estão temporariamente pausadas." }, { status: 503 });
    }
    if (access === "invitation_required") {
      trace.access = access;
      return NextResponse.json({
        error: "Compras por convite. Entre na conta com o e-mail convidado e use esse mesmo e-mail no pedido.",
      }, { status: 403 });
    }
    const domain = input.customer.email.split("@").at(-1);
    const blocked = (process.env.CHECKOUT_BLOCKED_EMAIL_DOMAINS ?? "").toLowerCase().split(",").map((entry) => entry.trim());
    if (domain && blocked.includes(domain)) return NextResponse.json({ error: "Use um endereço de e-mail permanente." }, { status: 422 });
    const limited = await limitRequest(req, "checkout-cpf", input.customer.cpf);
    if (limited) return limited;

    // Preços SEMPRE recalculados no servidor a partir do catálogo — nunca confie no carrinho do navegador.
    const ids = [...new Set(input.items.map((i) => i.id))];
    const [products, variants] = await Promise.all([getProductsByIds(ids), getProductVariants(ids)]);
    const items: OrderItem[] = [];
    for (const line of input.items) {
      const p = products.find((x) => x.id === line.id);
      if (!p) return NextResponse.json({ error: "Um dos produtos não está mais disponível." }, { status: 409 });
      if (p.externalUrl) {
        return NextResponse.json({ error: `${p.title} é vendido por uma loja parceira e não pode ser pago aqui.` }, { status: 409 });
      }
      const quantity = p.type === "fisico" ? line.quantity : 1;
      const options = variants.filter((variant) => variant.product_id === p.id);
      const variant = options.find((row) => row.id === line.variantId);
      if (line.variantId ? !variant || p.type !== "fisico" : p.type === "fisico" && options.length > 0) {
        return NextResponse.json({ error: "Escolha uma opção válida do produto." }, { status: 409 });
      }
      items.push({ productId: p.id, slug: p.slug, type: p.type, quantity, variantId: variant?.id, variantSku: variant?.sku,
        title: variant ? p.title + " — " + variant.label : p.title, unitPriceCents: variant?.price_cents ?? p.priceCents });
    }

    const hasPhysical = items.some((i) => i.type === "fisico");
    if (hasPhysical && !input.address) {
      return NextResponse.json({ error: "Informe o endereço de entrega." }, { status: 422 });
    }

    const subtotal = items.reduce((n, i) => n + i.unitPriceCents * i.quantity, 0);
    let shipping = hasPhysical ? shippingFor(subtotal) : 0;
    let shippingService: FreightQuote | undefined;
    if (hasPhysical && usesCarrierQuotes()) {
      if (!input.freight) throw new CheckoutConflict("Selecione uma opção de frete.");
      const quotes = await getFreightQuotes(input.address!.cep, items.filter((item) => item.type === "fisico"), subtotal);
      const selected = quotes.find((quote) => quote.id === input.freight?.id);
      if (!selected || selected.priceCents !== input.freight.priceCents) {
        throw new CheckoutConflict("O frete mudou. Faça uma nova cotação.");
      }
      shipping = selected.priceCents;
      shippingService = selected;
    }
    const discount = input.method === "pix" ? subtotal - pixPrice(subtotal) : 0;
    const total = subtotal - discount + shipping;
    const pixels = pixelSettings();
    const metaEnabled = Boolean(metaSettings());
    const [affiliate, campaign, visit, marketingVisitor] = await Promise.all([
      checkoutAffiliate(req), checkoutCampaign(req), measuredVisit(req),
      (metaEnabled || pixels?.tiktok) ? consentedVisitor(req, "marketing") : null,
    ]);
    const meta = metaEnabled && marketingVisitor ? metaBrowser(
      marketingVisitor, req.headers.get("user-agent"), req.cookies.get("_fbp")?.value, req.cookies.get("_fbc")?.value,
    ) : undefined;
    const order = await createOrder({
      userId: user?.id ?? null,
      customer: input.customer,
      shippingAddress: hasPhysical ? input.address! : null,
      items,
      subtotalCents: subtotal,
      discountCents: discount,
      shippingCents: shipping,
      shippingService,
      totalCents: total,
      paymentMethod: input.method,
    }, key.data, digest, {
      coupon: input.coupon, affiliate, campaign, visit: visit?.key,
      ga4Visitor: ga4Settings() ? visit?.visitor : undefined, meta,
      browserPixels: marketingVisitor && (pixels?.tiktok || (pixels?.meta && meta))
        ? { visitor: marketingVisitor, meta: Boolean(pixels.meta && meta), tiktok: Boolean(pixels.tiktok) } : undefined,
    });
    trace.orderId = order.id;
    return await paymentFor(order, input.cardBrick);
  } catch (err) {
    if (err instanceof FreightError) return NextResponse.json({ error: "Não foi possível confirmar o frete. " + err.message }, { status: 409 });
    if (err instanceof CheckoutConflict) return NextResponse.json({ error: err.message }, { status: 409 });
    return NextResponse.json(
      { error: `Não foi possível processar o pagamento agora. Tente novamente ou fale com ${store.supportEmail}.` },
      { status: 502 },
    );
  }
}

async function paymentFor(order: import("@/lib/orders/types").Order, brick?: boolean) {
  const redirect = `/pedido/${order.id}`;
  if (brick && order.status === "pending" && !order.checkoutUrl) {
    const credential = signCardSession(order.id);
    if (!credential) return NextResponse.json({ error: "Cartão na loja indisponível." }, { status: 503 });
    const response = NextResponse.json({ orderId: order.id, redirect: redirect + "/cartao" });
    response.cookies.set(cardCookie, credential, { httpOnly: true, secure: process.env.NODE_ENV === "production",
      sameSite: "strict", path: "/", maxAge: 1800 });
    return response;
  }
  if (order.status === "paid" || order.pix || order.checkoutUrl) {
    return NextResponse.json({ orderId: order.id, redirect: order.status === "pending" ? order.checkoutUrl ?? redirect : redirect });
  }
  if (order.status !== "pending") return NextResponse.json({ error: "Esta tentativa foi encerrada. Abra o pedido para consultar a situação.", redirect }, { status: 409 });
  if (!(await claimCheckoutPayment(order.id))) {
    const fresh = await getOrder(order.id);
    if (fresh && (fresh.paymentId || fresh.status !== "pending")) return NextResponse.json({ orderId: order.id, redirect: fresh.checkoutUrl ?? redirect });
    return NextResponse.json({ error: "Pagamento em preparação. Aguarde e tente novamente." }, { status: 409 });
  }
  const provider = getPaymentProvider();
  if (order.paymentMethod === "pix") {
    const pix = await provider.createPix(order);
    await attachPayment(order.id, { paymentId: pix.paymentId, pix });
    return NextResponse.json({ orderId: order.id, redirect });
  }
  const card = await provider.createCardCheckout(order);
  await attachPayment(order.id, { paymentId: card.paymentId, checkoutUrl: card.checkoutUrl });
  return NextResponse.json({ orderId: order.id, redirect: card.checkoutUrl });
}
