export const editorialDepartments = {
  audio: "Áudio",
  informatica: "Informática",
  estudos: "Estudos",
} as const;

export type EditorialDepartment = keyof typeof editorialDepartments;

export const editorialProducts = [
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
] as const satisfies readonly {
  title: string;
  description: string;
  vendor: string;
  department: EditorialDepartment;
  image: string;
  href: string;
}[];

export type EditorialProduct = typeof editorialProducts[number];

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
