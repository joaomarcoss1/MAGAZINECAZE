import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { store } from "@/lib/config";

/**
 * Páginas institucionais. ATENÇÃO: textos-base de referência —
 * revise com um(a) advogado(a) antes de publicar.
 */
const pages: Record<string, { title: string; body: string[] }> = {
  sobre: {
    title: "Sobre a Magazine Cazé",
    body: [
      `A ${store.name} nasceu no Nordeste com uma missão simples: levar conhecimento e oportunidades a quem quer crescer, com preço justo e atendimento de gente como a gente.`,
      "Reunimos preparatórios para ENEM e concursos, cursos profissionalizantes, e-books e sistemas para pequenos negócios, além de produtos físicos selecionados.",
    ],
  },
  termos: {
    title: "Termos de uso",
    body: [
      "Ao comprar na loja, você recebe uma licença pessoal e intransferível de uso dos produtos digitais. É proibido compartilhar, revender ou distribuir o conteúdo.",
      "Os preços e as condições de pagamento podem mudar sem aviso, mas o valor confirmado no seu pedido é sempre respeitado.",
      "Os arquivos digitais podem receber uma identificação do comprador (marca d’água) para proteger os direitos autorais.",
    ],
  },
  privacidade: {
    title: "Política de privacidade (LGPD)",
    body: [
      "O cadastro e o checkout coletam dados para identificar o titular, processar o pedido, entregar os produtos e atender obrigações fiscais aplicáveis.",
      "Os pagamentos são processados pelo Mercado Pago. Não armazenamos dados de cartão de crédito.",
      "Usamos armazenamento local para lembrar o carrinho e a sua escolha de cookies. Cookies necessários mantêm a sessão e ajudam a proteger o checkout.",
      "O menu Gerenciar cookies, no rodapé, permite revisar ou retirar a permissão para métricas e marketing. Com a permissão para métricas, contamos visitas, etapas do carrinho e compras por blocos de até 30 minutos e medimos o desempenho das páginas públicas com a Vercel. Quando configurado, o Google Analytics recebe visualizações de produtos, adições ao carrinho, inícios de checkout e compras confirmadas com os itens, valores e um identificador técnico. Quando configurado, o Sentry recebe dados técnicos de erros do navegador com essa permissão. Com a permissão de marketing, cookies guardam a indicação de afiliado e a origem da campanha por até 30 dias. Quando configurada, a Meta recebe o registro de compras confirmadas com os itens, o valor, um identificador técnico e dados do navegador, incluindo identificadores de campanha disponíveis. Se os pixels estiverem configurados, a Meta e o TikTok também recebem eventos de produtos, carrinho, início de checkout e compras confirmadas. Esses serviços podem usar cookies e informações técnicas para atribuir campanhas. Registramos a decisão e a versão do aviso.",
      `Você pode pedir acesso, correção ou exclusão dos seus dados a qualquer momento pelo e-mail ${store.supportEmail}.`,
    ],
  },
  atendimento: {
    title: "Atendimento",
    body: ["Envie o número do pedido e descreva como podemos ajudar. Para acompanhar uma solicitação, use Minha conta."],
  },
  "trocas-e-reembolso": {
    title: "Trocas e reembolso",
    body: [
      "Em Minha conta, abra o menu de atendimento do pedido para solicitar cancelamento, troca ou devolução.",
      "O pedido mostra o protocolo, a situação da solicitação e o código de postagem, quando disponível. Para dúvidas ou atendimento fora desse fluxo, fale com a loja.",
    ],
  },
  "entrega-digital": {
    title: "Como recebo meu produto?",
    body: [
      "Pagou com Pix? O acesso é liberado em segundos. No cartão, assim que a operadora aprova.",
      "Os links de download e de acesso aos cursos aparecem na página do pedido e em Minha conta → Meus produtos.",
      "Para produtos físicos, consulte o prazo no checkout e acompanhe a postagem em Meus pedidos.",
    ],
  },
};

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return Object.keys(pages).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = pages[(await params).slug];
  return p ? { title: p.title } : {};
}

export default async function HelpPage({ params }: Props) {
  const { slug } = await params;
  const page = pages[slug];
  if (!page) notFound();
  return (
    <div className="container-page max-w-3xl py-12">
      <h1 className="text-4xl font-extrabold">{page.title}</h1>
      <div className="mt-8 space-y-5 rounded-3xl border border-areia-200 bg-white p-8 leading-relaxed text-ink-700">
        {["termos", "privacidade", "trocas-e-reembolso"].includes(slug) &&
          <p className="text-sm font-semibold text-ink-600">Texto de referência em revisão.</p>}
        {page.body.map((p, i) => <p key={i}>{p}</p>)}
        {slug === "privacidade" && <Link href="/conta/dados" className="font-semibold underline">Consultar e exportar meus dados</Link>}
        {slug === "privacidade" && store.privacyOfficer && store.privacyEmail &&
          <p>Encarregado de dados pessoais {store.privacyOfficer} · <a href={"mailto:" + store.privacyEmail} className="underline">{store.privacyEmail}</a></p>}
        <p className="border-t border-areia-200 pt-5 text-sm text-ink-500">
          Dúvidas? Fale com a gente: <a href={`mailto:${store.supportEmail}`} className="font-semibold text-brand-600">{store.supportEmail}</a>
        </p>
      </div>
    </div>
  );
}
