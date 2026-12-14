import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CalendarCheck, Check, ListChecks, Target } from "lucide-react";
import { guideEntries } from "@/lib/catalog/guides";

export const metadata: Metadata = {
  title: "Guias de estudo e Veritas UniClass",
  description: "Conheça o Veritas UniClass, compare os planos previstos e confira os guias do Magazine Cazé para ENEM e concursos.",
  alternates: { canonical: "/guias" },
};

const veritas = "https://veritas-uniclass.vercel.app";

const plans = [
  { name: "Gratuito", price: "R$ 0", benefits: ["20 questões por dia", "Aulas demonstrativas", "Simulado diagnóstico"] },
  { name: "Essencial", price: "R$ 39,90", monthly: true, benefits: ["Questões ilimitadas", "Todos os cursos e apostilas", "Simulados semanais"] },
  { name: "Pro", price: "R$ 59,90", monthly: true, benefits: ["Tudo do Essencial", "Certificados", "Revisão espaçada", "Radar de editais"] },
  { name: "Elite", price: "R$ 89,90", monthly: true, benefits: ["Tudo do Pro", "Simulados nacionais com ranking", "Mentoria mensal"] },
];

const resources = [
  { title: "Rotina adaptável", detail: "Organize a semana com base no edital e no seu tempo disponível.", Icon: CalendarCheck },
  { title: "Evolução por assunto", detail: "Veja em quais temas você precisa concentrar a revisão.", Icon: Target },
  { title: "Questões comentadas", detail: "Pratique com filtros por banca, órgão e assunto.", Icon: ListChecks },
];

export default function GuidesPage() {
  return (
    <div className="container-page space-y-8 py-8 sm:space-y-10 sm:py-10">
      <h1 className="text-3xl font-extrabold text-brand-950 sm:text-4xl">Guias de estudo</h1>
      <section id="veritas" aria-labelledby="veritas-heading" className="storefront-campaign rounded-3xl p-5 text-white sm:p-8 lg:p-10">
        <div className="flex items-center gap-3">
          <Image src="/veritas/monograma.png" alt="" width={56} height={56} className="size-12 rounded-xl border border-white/15 sm:size-14" />
          <h2 id="veritas-heading" className="text-2xl font-extrabold sm:text-4xl">Veritas UniClass</h2>
        </div>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-brand-100 sm:text-lg">
          Plataforma de estudos para concursos, ENEM e cursos livres. Organize sua rotina, resolva questões e acompanhe sua evolução em uma só área do aluno.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a href={veritas + "/cadastro"} className="storefront-action inline-flex min-h-11 items-center gap-2 rounded-xl bg-caja-200 px-4 text-sm font-bold text-brand-950 hover:bg-caja-300">
            Começar grátis no Veritas <ArrowUpRight aria-hidden className="size-4" />
          </a>
          <a href={veritas} className="storefront-action inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/30 px-4 text-sm font-semibold text-white hover:bg-white/10">
            Conhecer a plataforma <ArrowUpRight aria-hidden className="size-4" />
          </a>
        </div>
        <ul className="mt-7 grid gap-3 md:grid-cols-3">
          {resources.map(({ title, detail, Icon }) => (
            <li key={title} className="rounded-2xl border border-white/15 bg-white/5 p-4">
              <Icon aria-hidden className="mb-2 size-5 text-caja-200" />
              <h3 className="text-sm font-extrabold">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-brand-100">{detail}</p>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="veritas-planos" className="rounded-3xl border border-areia-300 bg-white/95 p-5 shadow-card sm:p-8">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="veritas-planos" className="text-2xl font-extrabold text-brand-950 sm:text-3xl">Planos do Veritas</h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-700">O Veritas oferece acesso completo durante o lançamento. Os preços abaixo são os previstos para quando as assinaturas forem ativadas.</p>
          </div>
          <a href={veritas + "/financeiro"} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand-200 px-4 text-sm font-bold text-brand-800 hover:bg-brand-50">
            Consultar no Veritas <ArrowUpRight aria-hidden className="size-4" />
          </a>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => (
            <li key={plan.name} className={plan.name === "Pro" ? "rounded-2xl border border-caja-500 bg-caja-100 p-5" : "rounded-2xl border border-areia-200 bg-areia-50 p-5"}>
              <h3 className="font-extrabold text-brand-950">{plan.name}</h3>
              <p className="mb-4 mt-2 text-2xl font-extrabold text-brand-950">{plan.price}{plan.monthly && <span className="text-sm font-medium text-ink-700">/mês</span>}</p>
              <ul className="space-y-2">
                {plan.benefits.map((benefit) => (
                  <li key={benefit} className="flex gap-2 text-sm text-ink-700"><Check aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-700" />{benefit}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="guias-caze">
        <h2 id="guias-caze" className="mb-4 text-2xl font-extrabold text-brand-950">Guias do Magazine Cazé</h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {guideEntries.map((guide) => (
            <li key={guide.slug} className="rounded-2xl border border-areia-200 bg-white">
              <Link href={"/guias/" + guide.slug} className="block space-y-2 rounded-2xl p-6 hover:bg-brand-50">
                <h3 className="text-xl font-extrabold text-brand-800">{guide.title}</h3>
                <p className="text-ink-700">{guide.description}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
