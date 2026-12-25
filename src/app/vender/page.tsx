import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { buttonClass } from "@/components/ui/button";
import { SellerForm } from "./seller-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Venda na Magazine Cazé",
  description: "Cadastre sua loja e venda cursos, e-books e produtos para clientes de todo o Nordeste.",
  alternates: { canonical: "/vender" },
};

const steps = [
  { title: "Cadastre a loja", text: "Dados da empresa ou pessoa física, contato e cidade. Leva cerca de cinco minutos." },
  { title: "Aguarde a análise", text: "Conferimos os dados e avisamos o resultado por e-mail." },
  { title: "Publique produtos", text: "Cada produto passa por uma revisão rápida antes de aparecer na loja." },
];

export default async function SellPage() {
  const user = await getCurrentUser();
  const db = user ? await createClient() : null;
  const { data: seller } = db ? await db.rpc("my_seller").maybeSingle<Record<string, string>>() : { data: null };

  return (
    <div className="container-page max-w-4xl py-10">
      <p className="text-sm font-semibold text-brand-700">Venda na Magazine Cazé</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-ink-900 sm:text-4xl">Leve seus produtos para quem estuda e empreende no Nordeste</h1>
      <p className="mt-3 max-w-2xl text-ink-700">
        Cursos, e-books, materiais de estudo e produtos físicos. A Magazine Cazé cuida da vitrine e do atendimento; você cuida do que vende.
      </p>
      <ol className="mt-8 grid gap-4 sm:grid-cols-3">
        {steps.map((step, i) => (
          <li key={step.title} className="rounded-xl bg-white p-5 ring-1 ring-areia-200">
            <span className="text-sm font-semibold text-brand-700">{i + 1}.</span>
            <h2 className="mt-1 font-semibold text-ink-900">{step.title}</h2>
            <p className="mt-1 text-sm text-ink-700">{step.text}</p>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm text-ink-600">
        A comissão por venda é informada na aprovação da loja. As vendas começam quando os pagamentos forem ativados na plataforma; até lá, você já pode montar a loja.
      </p>

      <section className="mt-10 rounded-2xl bg-white p-6 ring-1 ring-areia-200 sm:p-8" aria-labelledby="cadastro">
        <h2 id="cadastro" className="text-xl font-bold text-ink-900">Cadastro da loja</h2>
        {!user ? (
          <div className="mt-3">
            <p className="text-ink-700">Entre ou crie sua conta para cadastrar a loja.</p>
            <Link href="/entrar?next=/vender" className={buttonClass("primary", "md", "mt-4")}>Entrar para começar</Link>
          </div>
        ) : seller && seller.status !== "recusado" ? (
          <div className="mt-3">
            <p className="text-ink-700">Você já tem uma loja cadastrada: <strong>{seller.store_name}</strong>.</p>
            <Link href="/vendedor" className={buttonClass("primary", "md", "mt-4")}>Ir para o painel</Link>
          </div>
        ) : (
          <div className="mt-5">
            {seller?.status === "recusado" && (
              <p className="mb-4 rounded-lg bg-sol-50 p-3 text-sm text-sol-800">
                O cadastro anterior foi recusado{seller.review_note ? `: ${seller.review_note}` : "."} Corrija os dados e envie de novo.
              </p>
            )}
            <SellerForm email={user.email} initial={seller ? {
              storeName: seller.store_name, slug: seller.slug, documentType: seller.document_type, legalName: seller.legal_name,
              contactEmail: seller.contact_email, phone: seller.phone, city: seller.city, state: seller.state, about: seller.about,
            } : undefined} />
          </div>
        )}
      </section>
    </div>
  );
}
