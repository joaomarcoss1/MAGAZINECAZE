/**
 * E-books da Coleção Alyson Barbosa já à venda na Hotmart.
 * O pagamento e a entrega (acesso por e-mail) são feitos pela Hotmart; aqui só mostramos e levamos ao checkout.
 * Fonte: colecao-alyson-barbosa.vercel.app (Coleção de Dezembro).
 */
export const hotmartEbookPriceCents = 1999;

export type HotmartEbook = {
  slug: string;
  volume: number;
  title: string;
  kicker: string;
  pitch: string;
  pages: number;
  area: "Finanças pessoais" | "Carreira" | "Fé e família";
  image: string;
  checkoutUrl: `https://pay.hotmart.com/${string}`;
  bonus?: string;
};

export const hotmartEbooks: readonly HotmartEbook[] = [
  {
    slug: "construir-riquezas-1-organize",
    volume: 116,
    title: "Construir Riquezas I: Organize",
    kicker: "Trilogia Construir Riquezas · I",
    pitch: "Orçamento, reserva de emergência, saída das dívidas e hábitos que sustentam a prosperidade.",
    pages: 106,
    area: "Finanças pessoais",
    image: "/ebooks/alyson/vol-116.webp",
    checkoutUrl: "https://pay.hotmart.com/X109055755M",
  },
  {
    slug: "construir-riquezas-2-multiplique",
    volume: 117,
    title: "Construir Riquezas II: Multiplique",
    kicker: "Trilogia Construir Riquezas · II",
    pitch: "Juros compostos, renda fixa, ações, fundos imobiliários, proteção, aposentadoria e renda extra.",
    pages: 108,
    area: "Finanças pessoais",
    image: "/ebooks/alyson/vol-117.webp",
    checkoutUrl: "https://pay.hotmart.com/J109055892Q",
  },
  {
    slug: "construir-riquezas-3-prospere-a-dois",
    volume: 118,
    title: "Construir Riquezas III: Prospere a Dois",
    kicker: "Trilogia Construir Riquezas · III",
    pitch: "Casamento, casa própria, filhos, generosidade, independência financeira e legado.",
    pages: 108,
    area: "Finanças pessoais",
    image: "/ebooks/alyson/vol-118.webp",
    checkoutUrl: "https://pay.hotmart.com/S109055936Y",
  },
  {
    slug: "construindo-futuros-guia-de-profissoes",
    volume: 119,
    title: "Construindo Futuros: Guia de profissões para jovens",
    kicker: "Carreira · Guia de profissões",
    pitch: "Diálogos, testes vocacionais e simulações salariais em 10 áreas, para escolher a profissão.",
    pages: 111,
    area: "Carreira",
    image: "/ebooks/alyson/vol-119.webp",
    checkoutUrl: "https://pay.hotmart.com/L109055994O",
  },
  {
    slug: "superacao-no-ministerio-pastoral",
    volume: 120,
    title: "Superação no Ministério Pastoral",
    kicker: "Para pastores e líderes",
    pitch: "Renove a vida de oração, fortaleça a liderança e conduza um ministério frutífero.",
    pages: 105,
    area: "Fé e família",
    image: "/ebooks/alyson/vol-120.webp",
    checkoutUrl: "https://pay.hotmart.com/J108176332T",
    bonus: "Inclui bônus exclusivos",
  },
  {
    slug: "eu-sou-do-amado",
    volume: 121,
    title: "Eu Sou do Amado",
    kicker: "Para casais cristãos",
    pitch: "Amor, desejo e intimidade no casamento cristão, do jeito que Deus planejou.",
    pages: 117,
    area: "Fé e família",
    image: "/ebooks/alyson/vol-121.webp",
    checkoutUrl: "https://pay.hotmart.com/K108270831X",
    bonus: "Bônus: plano de 30 dias para o casal",
  },
];

export const hotmartEbookBySlug = (slug: string) => hotmartEbooks.find((book) => book.slug === slug);
