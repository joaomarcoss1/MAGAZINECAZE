"use client";

import { useActionState, useState } from "react";
import { Field, inputClass } from "@/components/ui/input";
import { buttonClass } from "@/components/ui/button";
import type { FormState } from "@/lib/marketplace/sellers";
import { saveSellerProduct } from "./actions";

export type SellerProductValues = {
  id?: string; title?: string; subtitle?: string; description?: string; type?: string; categorySlug?: string;
  price?: string; compareAt?: string; stock?: string; highlights?: string; imageUrl?: string | null;
};

const typeLabel = { fisico: "Produto físico", ebook: "E-book", curso: "Curso" } as const;

export function SellerProductForm({ categories, initial }: { categories: { slug: string; name: string }[]; initial?: SellerProductValues }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSellerProduct, {});
  const [type, setType] = useState(initial?.type ?? "fisico");
  const f = state.fields ?? {};
  const textarea = inputClass + " h-auto py-2.5";

  return (
    <form action={action} className="grid gap-4" noValidate>
      {initial?.id && <input type="hidden" name="id" value={initial.id} />}
      {state.error && <p role="alert" className="rounded-lg bg-coral-50 p-3 text-sm text-coral-600">{state.error}</p>}
      <Field label="Nome do produto" name="title" required maxLength={120} defaultValue={initial?.title} error={f.title} />
      <Field label="Resumo em uma linha (opcional)" name="subtitle" maxLength={160} defaultValue={initial?.subtitle} error={f.subtitle} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="type" className="mb-1.5 block text-sm font-medium text-ink-700">Tipo</label>
          <select id="type" name="type" value={type} onChange={(e) => setType(e.target.value)} className={inputClass}>
            {Object.entries(typeLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="categorySlug" className="mb-1.5 block text-sm font-medium text-ink-700">Categoria</label>
          <select id="categorySlug" name="categorySlug" defaultValue={initial?.categorySlug ?? ""} className={inputClass} aria-invalid={Boolean(f.categorySlug)}>
            <option value="" disabled>Escolha</option>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
          {f.categorySlug && <span className="mt-1 block text-xs text-coral-600">{f.categorySlug}</span>}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Preço (R$)" name="price" required inputMode="decimal" placeholder="49,90" defaultValue={initial?.price} error={f.price} />
        <Field label="Preço “de” (opcional)" name="compareAt" inputMode="decimal" defaultValue={initial?.compareAt} error={f.compareAt}
          hint="Só se o produto já foi vendido por esse valor." />
        {type === "fisico" && <Field label="Estoque" name="stock" inputMode="numeric" defaultValue={initial?.stock} error={f.stock} hint="Deixe vazio se não controla." />}
      </div>
      <div>
        <label htmlFor="description" className="mb-1.5 block text-sm font-medium text-ink-700">Descrição</label>
        <textarea id="description" name="description" rows={6} maxLength={5000} defaultValue={initial?.description} className={textarea}
          aria-invalid={Boolean(f.description)} />
        {f.description && <span className="mt-1 block text-xs text-coral-600">{f.description}</span>}
      </div>
      <div>
        <label htmlFor="highlights" className="mb-1.5 block text-sm font-medium text-ink-700">Destaques (um por linha, até 8)</label>
        <textarea id="highlights" name="highlights" rows={4} defaultValue={initial?.highlights} className={textarea} />
      </div>
      <div>
        <label htmlFor="image" className="mb-1.5 block text-sm font-medium text-ink-700">Foto principal (JPEG, PNG ou WebP, até 2 MB)</label>
        <input id="image" name="image" type="file" accept="image/jpeg,image/png,image/webp" className="text-sm" />
        {initial?.imageUrl && <p className="mt-1 text-xs text-ink-600">Já existe uma foto. Envie outra só se quiser trocar.</p>}
        <p className="mt-1 text-xs text-ink-600">Use uma foto do produto real, sem texto promocional por cima.</p>
      </div>
      <p className="rounded-lg bg-areia-100 p-3 text-sm text-ink-700">
        Ao enviar, o produto entra na fila de revisão e fica fora do ar até ser aprovado. Editar um produto publicado também o envia para revisão.
      </p>
      <button disabled={pending} className={buttonClass("primary", "lg", "w-fit")}>{pending ? "Enviando…" : "Enviar para revisão"}</button>
    </form>
  );
}
