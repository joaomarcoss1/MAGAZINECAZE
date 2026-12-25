"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Field, inputClass } from "@/components/ui/input";
import { buttonClass } from "@/components/ui/button";
import { brazilianStates, type FormState } from "@/lib/marketplace/sellers";
import { slugify } from "@/lib/format";
import { applyAsSeller } from "../vendedor/actions";

export function SellerForm({ email, initial }: { email: string; initial?: Record<string, string> }) {
  const [state, action, pending] = useActionState<FormState, FormData>(applyAsSeller, {});
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial?.slug));
  const [documentType, setDocumentType] = useState(initial?.documentType ?? "cnpj");
  const f = state.fields ?? {};

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      {state.error && <p role="alert" className="rounded-lg bg-coral-50 p-3 text-sm text-coral-600 sm:col-span-2">{state.error}</p>}
      <Field label="Nome da loja" name="storeName" required maxLength={60} defaultValue={initial?.storeName} error={f.storeName}
        onChange={(e) => { if (!slugTouched) setSlug(slugify(e.target.value).slice(0, 48)); }} />
      <Field label="Endereço da loja" name="slug" required value={slug} error={f.slug}
        hint={slug ? `magazinecaze.com.br/loja/${slug}` : "Letras minúsculas, números e hífen."}
        onChange={(e) => { setSlugTouched(true); setSlug(e.target.value.toLowerCase()); }} />
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 text-sm font-medium text-ink-700">Você vende como</legend>
        <div className="flex gap-4 text-sm">
          {(["cnpj", "cpf"] as const).map((type) => (
            <label key={type} className="flex items-center gap-2">
              <input type="radio" name="documentType" value={type} checked={documentType === type} onChange={() => setDocumentType(type)} />
              {type === "cnpj" ? "Empresa (CNPJ)" : "Pessoa física (CPF)"}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label={documentType === "cnpj" ? "CNPJ" : "CPF"} name="document" required inputMode="numeric" error={f.document} />
      <Field label={documentType === "cnpj" ? "Razão social" : "Nome completo"} name="legalName" required maxLength={120} error={f.legalName} defaultValue={initial?.legalName} />
      <Field label="E-mail de contato" name="contactEmail" type="email" required defaultValue={initial?.contactEmail ?? email} error={f.contactEmail} />
      <Field label="Telefone com DDD" name="phone" required inputMode="tel" error={f.phone} defaultValue={initial?.phone} />
      <Field label="Cidade" name="city" required maxLength={80} error={f.city} defaultValue={initial?.city} />
      <div>
        <label htmlFor="state" className="mb-1.5 block text-sm font-medium text-ink-700">Estado</label>
        <select id="state" name="state" required defaultValue={initial?.state ?? ""} className={inputClass} aria-invalid={Boolean(f.state)}>
          <option value="" disabled>Escolha</option>
          {brazilianStates.map((uf) => <option key={uf}>{uf}</option>)}
        </select>
        {f.state && <span className="mt-1 block text-xs text-coral-600">{f.state}</span>}
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="about" className="mb-1.5 block text-sm font-medium text-ink-700">Sobre a loja (opcional)</label>
        <textarea id="about" name="about" maxLength={600} rows={3} defaultValue={initial?.about} className={inputClass + " h-auto py-2.5"} />
      </div>
      <label className="flex items-start gap-2 text-sm text-ink-700 sm:col-span-2">
        <input type="checkbox" name="terms" className="mt-1" />
        <span>Li e aceito os <Link href="/ajuda/termos" className="underline">termos de uso</Link> e a <Link href="/ajuda/privacidade" className="underline">política de privacidade</Link>. Declaro que os dados são verdadeiros.</span>
      </label>
      {f.terms && <p className="-mt-2 text-xs text-coral-600 sm:col-span-2">{f.terms}</p>}
      <button disabled={pending} className={buttonClass("primary", "lg", "sm:col-span-2 sm:w-fit")}>{pending ? "Enviando…" : "Enviar cadastro"}</button>
    </form>
  );
}
