export const editorialDepartments = {
  audio: "Áudio",
  informatica: "Informática",
  estudos: "Estudos",
  livros: "Livros",
} as const;

export type EditorialDepartment = keyof typeof editorialDepartments;

export type EditorialProduct = {
  title: string;
  description: string;
  vendor: string;
  department: EditorialDepartment;
  image: string;
  href: string;
  retailer?: "Amazon" | "KaBuM!" | "Editora Sextante";
};

export const editorialProducts: readonly EditorialProduct[] = [
  {
    title: "JBL Tune 520BT",
    description: "Fone Bluetooth dobrável para acompanhar aulas e leituras.",
    vendor: "JBL",
    department: "audio",
    image: "/editorial/jbl-tune-520bt.webp",
    href: "https://www.jbl.com.br/TUNE520BT.html",
  },
  {
    title: "Logitech C270",
    description: "Webcam HD 720p com microfone integrado para videoaulas.",
    vendor: "Logitech",
    department: "informatica",
    image: "/editorial/logitech-c270.webp",
    href: "https://www.logitech.com/pt-br/shop/p/c270-hd-webcam",
  },
  {
    title: "Casio fx-82MS-2",
    description: "Calculadora científica para exercícios de matemática e ciências.",
    vendor: "Casio",
    department: "estudos",
    image: "/editorial/casio-fx82ms-2.webp",
    href: "https://www.casio.com/br/scientific-calculators/product.FX-82MS-2/",
  },
  {
    title: "Kindle 11ª geração (16 GB)",
    description: "Leitor digital de 6 polegadas com luz frontal e carregamento USB-C.",
    vendor: "Amazon",
    department: "estudos",
    image: "/editorial/kindle-11-geracao.webp",
    href: "https://www.amazon.com.br/kindle-16gb-preto/dp/B0CP31L73X",
    retailer: "Amazon",
  },
  {
    title: "Echo Dot 5ª geração",
    description: "Caixa de som inteligente com Alexa para música, alarmes e lembretes.",
    vendor: "Amazon",
    department: "audio",
    image: "/editorial/echo-dot-5-geracao.webp",
    href: "https://www.kabum.com.br/produto/460471",
    retailer: "KaBuM!",
  },
  {
    title: "SSD Kingston A400 480 GB",
    description: "SSD SATA de 2,5 polegadas para notebooks e desktops compatíveis.",
    vendor: "Kingston",
    department: "informatica",
    image: "/editorial/ssd-kingston-a400-480gb.webp",
    href: "https://www.kabum.com.br/produto/85198",
    retailer: "KaBuM!",
  },
  {
    title: "Kingston DataTraveler Exodia 64 GB",
    description: "Pen drive USB com tampa protetora e argola para chaveiro.",
    vendor: "Kingston",
    department: "informatica",
    image: "/editorial/pen-drive-kingston-64gb.webp",
    href: "https://www.kabum.com.br/produto/383321",
    retailer: "KaBuM!",
  },
  {
    title: "Logitech M170",
    description: "Mouse sem fio ambidestro com receptor USB.",
    vendor: "Logitech",
    department: "informatica",
    image: "/editorial/mouse-logitech-m170.webp",
    href: "https://www.logitech.com/pt-br/shop/p/m170-wireless-mouse.910-006864",
  },
  {
    title: "Mochila Lenovo 15,6 polegadas",
    description: "Mochila em poliéster com compartimento para notebook e bolso frontal.",
    vendor: "Lenovo",
    department: "estudos",
    image: "/editorial/mochila-notebook-lenovo.webp",
    href: "https://www.kabum.com.br/produto/298700",
    retailer: "KaBuM!",
  },
  {
    title: "Stanley Quencher ProTour 1,18 L",
    description: "Copo térmico com alça e tampa com canudo.",
    vendor: "Stanley",
    department: "estudos",
    image: "/editorial/copo-termico-stanley.webp",
    href: "https://www.kabum.com.br/produto/1012160/copo-termico-quencher-protour-stanley-ash-fade-1-18l-8661",
    retailer: "KaBuM!",
  },
  {
    title: "Luminária B-Max BM-F1019",
    description: "Luminária de mesa LED bivolt com haste articulada.",
    vendor: "B-Max",
    department: "estudos",
    image: "/editorial/luminaria-mesa-led.webp",
    href: "https://www.kabum.com.br/produto/1072535",
    retailer: "KaBuM!",
  },
  {
    title: "O Homem Mais Rico da Babilônia",
    description: "Parábolas sobre poupança, dívidas e planejamento financeiro.",
    vendor: "George S. Clason",
    department: "livros",
    image: "/editorial/livro-homem-mais-rico-babilonia.webp",
    href: "https://www.amazon.com.br/dp/8595081530",
    retailer: "Amazon",
  },
  {
    title: "Como Fazer Amigos e Influenciar Pessoas",
    description: "Um clássico sobre comunicação e relações interpessoais.",
    vendor: "Dale Carnegie",
    department: "livros",
    image: "/editorial/livro-como-fazer-amigos.webp",
    href: "https://sextante.com.br/products/como-fazer-amigos-e-influenciar-pessoas",
    retailer: "Editora Sextante",
  },
  {
    title: "Essencialismo",
    description: "Estratégias para priorizar o essencial e lidar com o excesso de compromissos.",
    vendor: "Greg McKeown",
    department: "livros",
    image: "/editorial/livro-essencialismo.webp",
    href: "https://www.amazon.com.br/dp/8543102146",
    retailer: "Amazon",
  },
  {
    title: "Mais Esperto que o Diabo",
    description: "Livro sobre medo, hábitos e decisões pessoais.",
    vendor: "Napoleon Hill",
    department: "livros",
    image: "/editorial/livro-mais-esperto-que-o-diabo.webp",
    href: "https://www.amazon.com.br/dp/8568014003",
    retailer: "Amazon",
  },
];

export function editorialDepartment(value: string | undefined): EditorialDepartment | undefined {
  return value && Object.hasOwn(editorialDepartments, value) ? value as EditorialDepartment : undefined;
}

const searchable = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function findEditorialProducts(query: string, department?: EditorialDepartment) {
  const terms = searchable(query).split(/\s+/).filter(Boolean);
  return editorialProducts.filter((product) => {
    if (department && product.department !== department) return false;
    const text = searchable([product.title, product.description, product.vendor, editorialDepartments[product.department]].join(" "));
    return terms.every((term) => text.includes(term));
  });
}
