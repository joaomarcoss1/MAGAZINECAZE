import type { Metadata } from "next";
import Link from "next/link";
import { store } from "@/lib/config";
import { supportWhatsApp } from "@/lib/support";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { isEditorialOnly } from "@/lib/env";

export const metadata: Metadata = { title: "Central de ajuda", alternates: { canonical: "/ajuda" } };

const questions = [
  { title: "Como acompanho meu pedido e o rastreio?", body: "Abra Meus pedidos em Minha conta. Quando a transportadora disponibilizar um código, ele aparece no detalhe do pedido.", href: "/conta", link: "Ver meus pedidos" },
  { title: "Onde encontro meu curso, e-book ou sistema?", body: "Entre com o mesmo e-mail da compra. Após a aprovação do pagamento, os itens digitais aparecem em Meus produtos.", href: "/conta", link: "Ver meus produtos" },
  { title: "Onde encontro a nota fiscal?", body: "Quando a loja disponibilizar a nota, você pode baixar o PDF e o XML na área de notas fiscais da conta.", href: "/conta/notas", link: "Ver notas fiscais" },
  { title: "Como solicito cancelamento, troca ou devolução?", body: "Em Meus pedidos, abra as opções de atendimento do pedido. A solicitação e o protocolo ficam disponíveis na conta.", href: "/ajuda/trocas-e-reembolso", link: "Ver trocas e reembolso" },
  { title: "Esqueci minha senha. Como acesso a conta?", body: "Na tela de entrada, selecione Esqueci minha senha e informe o e-mail do cadastro para receber o link.", href: "/entrar", link: "Ir para a tela de entrada" },
  { title: "Como uso uma licença de software?", body: "Abra Licenças na sua conta para obter a chave e ver quantos dispositivos estão registrados. Use a chave no aplicativo do produto.", href: "/conta/licencas", link: "Ver minhas licenças" },
  { title: "O Pix expirou. Como pago agora?", body: "Confira o estado em Meus pedidos. Se o pagamento expirou, monte um novo pedido para gerar outro Pix.", href: "/conta", link: "Ver meus pedidos" },
];

const searchable = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export default async function HelpCenter({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  if (isEditorialOnly(process.env)) {
    return (
      <section className="container-page max-w-3xl space-y-4 py-12">
        <h1 className="text-3xl font-extrabold">Sobre a vitrine Magazine Cazé</h1>
        <p>Explore nossa seleção de produtos para estudar e trabalhar. Disponibilidade, preços e condições dos produtos de parceiros são informados nos sites de cada vendedor.</p>
        <p>O acesso à conta e as compras diretas na Magazine Cazé estão temporariamente pausados.</p>
        <Link href="/selecao" className="font-semibold text-brand-700 underline">Ver seleção de parceiros</Link>
      </section>
    );
  }
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const terms = searchable(query).split(/\s+/).filter(Boolean);
  const found = questions.filter(({ title, body }) => {
    const text = searchable(title + " " + body);
    return terms.every((term) => text.includes(term));
  });
  const whatsapp = supportWhatsApp(store.whatsapp);

  return (
    <div className="container-page max-w-3xl space-y-6 py-12">
      <h1 className="text-3xl font-extrabold">Central de ajuda</h1>
      <form action="/ajuda" className="flex flex-wrap items-end gap-3">
        <Field type="search" name="q" label="Buscar nas perguntas" defaultValue={query} maxLength={100} className="min-w-56 flex-1" />
        <Button type="submit">Buscar</Button>
        {query && <Link href="/ajuda" className="self-center text-sm font-semibold underline">Limpar busca</Link>}
      </form>

      <section aria-labelledby="help-questions" className="space-y-3">
        <h2 id="help-questions" className="text-xl font-extrabold">Perguntas frequentes</h2>
        {found.length === 0 && <p role="status">Nenhuma pergunta encontrada.</p>}
        {found.map(({ title, body, href, link }) => (
          <details key={title} className="rounded-xl border border-areia-200 bg-white p-4">
            <summary className="cursor-pointer font-semibold">{title}</summary>
            <p className="mb-2 mt-3 text-sm text-ink-700">{body}</p>
            <Link href={href} className="text-sm font-semibold underline">{link}</Link>
          </details>
        ))}
      </section>

      <section className="space-y-3 rounded-xl border border-areia-200 bg-white p-5">
        <h2 className="text-lg font-bold">Fale com a loja</h2>
        <div className="flex flex-wrap gap-4 text-sm">
          <a href={"mailto:" + store.supportEmail} className="font-semibold underline">Enviar e-mail</a>
          {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Abrir WhatsApp</a>}
        </div>
      </section>
    </div>
  );
}
