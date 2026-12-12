"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CreditCard, Loader2, Lock, MapPin, QrCode, UserRound } from "lucide-react";
import { cartLineKey, cartHasPhysical, cartSavings, cartSubtotal, useCart } from "@/store/cart";
import { StorefrontSignal } from "@/components/layout/storefront-signal";
import { store } from "@/lib/config";
import { cn, formatBRL, installments, pixPrice } from "@/lib/format";
import { FreightOptions, type SelectedFreight } from "./freight-options";
import { shippingFor } from "@/lib/shipping";
import type { SavedAddress } from "@/lib/account/addresses";
import { Field, inputClass } from "@/components/ui/input";
import { Button, ButtonLink } from "@/components/ui/button";
import { ProductCover } from "@/components/product/product-cover";
import { OrderSummary } from "@/components/cart/order-summary";
import { useHydrated } from "@/components/cart/use-hydrated";
import { maskCEP, maskCPF, maskPhone } from "./masks";

import { Turnstile, challengeEnabled } from "@/components/security/turnstile";

type Errors = Record<string, string[] | undefined>;

function Step({ n, title, icon: I, children }: { n: number; title: string; icon: typeof UserRound; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-areia-200 bg-white p-6 shadow-[var(--shadow-card)]">
      <h2 className="mb-5 flex items-center gap-3 text-lg font-extrabold">
        <span className="flex size-8 items-center justify-center rounded-full bg-brand-700 text-sm text-white">{n}</span>
        {title}
        <I className="ml-auto size-5 text-ink-400" />
      </h2>
      {children}
    </section>
  );
}

export function CheckoutForm() {
  const hydrated = useHydrated();
  const router = useRouter();
  const { items, clear } = useCart();
  const [method, setMethod] = useState<"pix" | "card">("pix");
  const [captchaToken, setCaptchaToken] = useState<string>();
  const [cardBrick, setCardBrick] = useState(false);
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [pixReminder, setPixReminder] = useState(false);
  const [freight, setFreight] = useState<{ key: string; option: SelectedFreight }>();
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [coupon, setCoupon] = useState("");
  const request = useRef<{ payload: string; key: string } | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [c, setC] = useState({ name: "", email: "", cpf: "", phone: "" });
  const [a, setA] = useState({ cep: "", street: "", number: "", complement: "", district: "", city: "", state: "" });

  const [signedIn, setSignedIn] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddress, setSelectedAddress] = useState("");
  useEffect(() => {
    if (!error) return;
    const target = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?? form.current?.querySelector<HTMLElement>("[data-checkout-error]");
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }, [error, errors]);

  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return;
    const controller = new AbortController();
    void fetch("/api/checkout/perfil", { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((profile) => {
        if (!profile || controller.signal.aborted) return;
        setSignedIn(true);
        setSavedAddresses(profile.savedAddresses ?? []);
        setC((value) => ({
          name: value.name || profile.name, email: value.email || profile.email,
          cpf: value.cpf || maskCPF(profile.cpf), phone: value.phone || maskPhone(profile.phone),
        }));
        if (profile.address) {
          setA((value) => Object.values(value).some(Boolean) ? value : { ...profile.address, cep: maskCEP(profile.address.cep) });
        }
      }).catch(() => {});
    return () => controller.abort();
  }, []);

  if (!hydrated) return <div className="h-96 animate-pulse rounded-2xl bg-areia-100" />;
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-areia-300 bg-white py-16 text-center">
        <p className="font-bold">Seu carrinho está vazio.</p>
        <ButtonLink prefetch={false} href="/produtos" variant="buy" className="mt-4">Ver produtos</ButtonLink>
      </div>
    );
  }

  const physical = cartHasPhysical(items);
  const subtotal = cartSubtotal(items);
  const carrier = physical && process.env.NEXT_PUBLIC_FREIGHT_MODE === "melhor-envio";
  const lines = items.map(({ id, variantId, quantity }) => ({ id, variantId, quantity }));
  const freightKey = JSON.stringify([a.cep, lines, quoteAttempt]);
  const selected = freight?.key === freightKey ? freight.option : undefined;
  const shipping = carrier ? selected?.priceCents ?? 0 : physical ? shippingFor(subtotal) : 0;
  const total = (method === "pix" ? pixPrice(subtotal) : subtotal) + shipping;
  const [local, domain] = c.email.toLowerCase().trim().split("@");
  const corrected = new Map([["gmal.com", "gmail.com"], ["gmial.com", "gmail.com"], ["hotmal.com", "hotmail.com"], ["outlok.com", "outlook.com"]]).get(domain);
  const err = (k: string) => errors[k]?.[0];

  async function lookupCep(cep: string) {
    const digits = cep.replace(/\D/g, "");
    if (digits.length !== 8) return;
    try {
      const r = await fetch(`/api/cep/${digits}`);
      const d = await r.json();
      if (r.ok) setA((s) => s.cep.replace(/\D/g, "") === digits ? { ...s, street: d.street || s.street, district: d.district || s.district, city: d.city, state: d.state } : s);
    } catch {
      /* preenchimento manual */
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    setErrors({});
    try {
      const payload = { items: items.map((i) => ({ id: i.id, variantId: i.variantId, quantity: i.quantity })),
        customer: { ...c, whatsappConsent, pixReminder: method === "pix" && pixReminder ? true : undefined }, freight: carrier && selected ? { id: selected.id, priceCents: selected.priceCents } : undefined, address: physical ? a : undefined, method, cardBrick: method === "card" && cardBrick ? true : undefined, coupon: coupon.trim() || undefined };
      const snapshot = JSON.stringify(payload);
      if (request.current?.payload !== snapshot) request.current = { payload: snapshot, key: crypto.randomUUID() };
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": request.current.key },
        body: JSON.stringify({ ...payload, captchaToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (carrier && res.status === 409 && /frete/i.test(data.error ?? "")) setQuoteAttempt((old) => old + 1);
        setError(data.error ?? "Não foi possível finalizar.");
        if (data.fields) {
          const flat: Errors = {};
          for (const [k, v] of Object.entries(data.fields as Record<string, unknown>)) {
            if (Array.isArray(v)) flat[k] = v as string[];
          }
          setErrors(flat);
        }
        return;
      }
      try {
        const saved = JSON.parse(localStorage.getItem("caze-orders") ?? "[]") as string[];
        localStorage.setItem("caze-orders", JSON.stringify([data.orderId, ...saved].slice(0, 50)));
      } catch {}
      clear();
      if (/^https?:/.test(data.redirect)) window.location.href = data.redirect;
      else router.push(data.redirect);
    } catch {
      setError("Falha de conexão. Verifique sua internet e tente novamente.");
    } finally {
      setCaptchaToken(undefined);
      setAttempt((value) => value + 1);
      setLoading(false);
    }
  }

  return (
    <form ref={form} onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_400px]" noValidate>
      <StorefrontSignal event="begin_checkout" items={lines} />
      <div className="space-y-5">
        <p role="alert" tabIndex={-1} data-checkout-error
          className={error ? "rounded-lg bg-coral-50 p-3 text-sm text-coral-600" : "sr-only"}>{error}</p>
        <Step n={1} title="Seus dados" icon={UserRound}>
          <div className="grid gap-4 sm:grid-cols-2">
            {!signedIn && process.env.NEXT_PUBLIC_SUPABASE_URL && <p className="text-sm sm:col-span-2">Compre como convidado ou <Link prefetch={false} className="font-semibold underline" href="/entrar?next=/checkout">entre na sua conta</Link>.</p>}
            <Field label="Nome completo" autoComplete="name" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} error={err("customer.name")} className="sm:col-span-2" required />
            <Field label="E-mail" type="email" autoComplete="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} error={err("customer.email")} hint="Você recebe o acesso neste e-mail" required />
            {local && corrected && <button type="button" className="text-left text-sm text-brand-700 underline sm:col-span-2" onClick={() => setC({ ...c, email: local + "@" + corrected })}>Você quis dizer {local}@{corrected}?</button>}
            <Field label="Celular (WhatsApp)" inputMode="tel" autoComplete="tel" value={c.phone} onChange={(e) => setC({ ...c, phone: maskPhone(e.target.value) })} error={err("customer.phone")} required />
            <Field label="CPF" inputMode="numeric" value={c.cpf} onChange={(e) => setC({ ...c, cpf: maskCPF(e.target.value) })} error={err("customer.cpf")} hint="Necessário para a nota fiscal" required />
          </div>
        </Step>

        {physical && (
          <Step n={2} title="Endereço de entrega" icon={MapPin}>
            {savedAddresses.length > 0 && (
              <label className="mb-4 block text-sm font-semibold">
                Preencher com endereço salvo
                <select className={inputClass} value={selectedAddress} onChange={(event) => {
                  setSelectedAddress(event.target.value);
                  const address = savedAddresses.find((entry) => entry.id === event.target.value);
                  if (address) {
                    const { cep, street, number, complement, district, city, state } = address;
                    setA({ cep: maskCEP(cep), street, number, complement, district, city, state });
                    setQuoteAttempt((value) => value + 1);
                  }
                }}>
                  <option value="">Selecione um endereço</option>
                  {savedAddresses.map((address) => <option key={address.id} value={address.id}>{address.label}</option>)}
                </select>
              </label>
            )}
            <div className="grid gap-4 sm:grid-cols-6">
              <Field label="CEP" inputMode="numeric" autoComplete="postal-code" value={a.cep} onChange={(e) => { const v = maskCEP(e.target.value); setA({ ...a, cep: v }); lookupCep(v); }} error={err("address.cep")} className="sm:col-span-2" required />
              <Field label="Rua" autoComplete="address-line1" value={a.street} onChange={(e) => setA({ ...a, street: e.target.value })} error={err("address.street")} className="sm:col-span-4" required />
              <Field label="Número" value={a.number} onChange={(e) => setA({ ...a, number: e.target.value })} error={err("address.number")} className="sm:col-span-2" required />
              <Field label="Complemento" value={a.complement} onChange={(e) => setA({ ...a, complement: e.target.value })} error={err("address.complement")} className="sm:col-span-4" />
              <Field label="Bairro" value={a.district} onChange={(e) => setA({ ...a, district: e.target.value })} error={err("address.district")} className="sm:col-span-2" required />
              <Field label="Cidade" value={a.city} onChange={(e) => setA({ ...a, city: e.target.value })} error={err("address.city")} className="sm:col-span-3" required />
              <Field label="UF" maxLength={2} value={a.state} onChange={(e) => setA({ ...a, state: e.target.value.toUpperCase() })} error={err("address.state")} className="sm:col-span-1" required />
            </div>
          </Step>
        )}

        <Step n={physical ? 3 : 2} title="Pagamento" icon={Lock}>
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="sr-only">Forma de pagamento</legend>
            {([
              { id: "pix", icon: QrCode, title: "Pix", desc: `${store.pixDiscountPercent}% OFF · aprovação na hora`, price: formatBRL(pixPrice(subtotal) + shipping) },
              { id: "card", icon: CreditCard, title: "Cartão de crédito", desc: `Até ${installments(subtotal + shipping).count}x. Confira as condições no pagamento.`, price: formatBRL(subtotal + shipping) },
            ] as const).map((m) => (
              <label
                key={m.id}
                className={cn(
                  "relative flex cursor-pointer gap-3 rounded-xl border-2 p-4 transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-700",
                  method === m.id ? "border-brand-500 bg-brand-50" : "border-areia-200 hover:border-brand-200",
                )}
              >
                <input type="radio" name="method" value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)} className="sr-only" />
                <m.icon className={cn("size-6 shrink-0", m.id === "pix" ? "text-mandacaru-500" : "text-brand-500")} />
                <span>
                  <span className="block font-bold">{m.title}</span>
                  <span className="block text-xs text-ink-500">{m.desc}</span>
                  <span className="mt-1 block font-display font-extrabold">{m.price}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <p className="mt-4 text-xs text-ink-500">
            {method === "pix"
              ? "Após confirmar, mostramos o QR Code e o código copia e cola. O acesso é liberado assim que o pagamento é aprovado."
              : "Você será levado ao ambiente seguro do Mercado Pago para digitar os dados do cartão. Não armazenamos dados de cartão."}
          </p>
        </Step>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-40 lg:self-start">
        <OrderSummary subtotal={subtotal} savings={cartSavings(items)} shipping={physical && (!carrier || selected) ? shipping : null}
          paymentMethod={method} shippingPending={carrier && !selected}>
          <ul className="mb-5 space-y-3 border-b border-areia-200 pb-5">
            {items.map((i) => (
              <li key={cartLineKey(i)} className="flex items-center gap-3 text-sm">
                <ProductCover product={i} size="thumb" className="size-12 shrink-0 rounded-lg" />
                <span className="line-clamp-2 flex-1">{i.quantity > 1 && `${i.quantity}× `}{i.title}</span>
                <span className="font-semibold">{formatBRL(i.priceCents * i.quantity)}</span>
              </li>
            ))}
          </ul>
          {method === "card" && process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY && (
            <label className="flex gap-2 text-sm">
              <input type="checkbox" checked={cardBrick} onChange={(event) => setCardBrick(event.target.checked)} />
              Pagar com cartão sem sair da loja
            </label>
          )}
          {method === "pix" && process.env.NEXT_PUBLIC_SUPABASE_URL && <label className="flex gap-2 text-sm">
            <input type="checkbox" checked={pixReminder} onChange={(event) => setPixReminder(event.target.checked)} />
            Receber um lembrete por e-mail antes de o Pix vencer.
          </label>}
          {process.env.NEXT_PUBLIC_ORDER_WHATSAPP_ENABLED === "1" && <label className="flex gap-2 text-sm">
            <input type="checkbox" checked={whatsappConsent} onChange={(event) => setWhatsappConsent(event.target.checked)} />
            Receber lembrete do Pix e atualizações de envio deste pedido por WhatsApp.
          </label>}
          {carrier && <FreightOptions key={freightKey} items={lines} cep={a.cep}
            onSelect={(option) => setFreight({ key: freightKey, option })} />}
          <Field label="Cupom (opcional)" value={coupon} maxLength={40} onChange={(event) => setCoupon(event.target.value)} error={err("coupon")} hint="O valor final com cupom aparece no pedido ou na tela de pagamento." />
          <Turnstile action="checkout" onToken={setCaptchaToken} attempt={attempt} />
          <Button type="submit" variant={method === "pix" ? "pix" : "buy"} size="lg" className="w-full" disabled={loading || (carrier && !selected) || (challengeEnabled && !captchaToken)}>
            {loading ? <Loader2 className="size-5 animate-spin" /> : <Lock className="size-4" />}
            {coupon.trim() ? "Continuar com cupom" : method === "pix" ? `Pagar ${formatBRL(total)} com Pix` : `Pagar ${formatBRL(total)} no cartão`}
          </Button>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-ink-500">
            Ao finalizar, você concorda com os <Link prefetch={false} href="/ajuda/termos" className="underline">Termos de uso</Link> e a{" "}
            <Link prefetch={false} href="/ajuda/privacidade" className="underline">Política de privacidade</Link>.
          </p>
        </OrderSummary>
      </aside>
    </form>
  );
}
