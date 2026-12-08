import { ArrowUpRight, Calculator, Headphones, Video } from "lucide-react";

const selection = [
  {
    title: "JBL Tune 520BT",
    description: "Fone sem fio para ouvir aulas e estudar.",
    vendor: "JBL",
    href: "https://www.jbl.com.br/TUNE520BT.html",
    icon: Headphones,
  },
  {
    title: "Logitech C270",
    description: "Webcam HD 720p com microfone integrado para videoaulas.",
    vendor: "Logitech",
    href: "https://www.logitech.com/pt-br/shop/p/c270-hd-webcam",
    icon: Video,
  },
  {
    title: "Casio fx-82MS-2",
    description: "Calculadora científica para exercícios de matemática e ciências.",
    vendor: "Casio",
    href: "https://www.casio.com/br/scientific-calculators/product.FX-82MS-2/",
    icon: Calculator,
  },
];

export function EditorialSelection() {
  return (
    <section id="selecao" aria-labelledby="selection-title">
      <div className="mb-6">
        <h2 id="selection-title" className="font-serif text-3xl font-normal sm:text-4xl">Seleção para estudar e trabalhar</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-700">Consulte os detalhes e a disponibilidade no site de cada fabricante.</p>
      </div>
      <ul className="grid gap-3 md:grid-cols-3">
        {selection.map(({ title, description, vendor, href, icon: Icon }) => (
          <li key={title} className="flex flex-col rounded-2xl border border-areia-300/80 bg-white p-5 sm:p-6">
            <span className="mb-5 flex size-11 items-center justify-center rounded-full bg-areia-100 text-brand-800">
              <Icon className="size-5" aria-hidden />
            </span>
            <h3 className="text-lg font-bold">{title}</h3>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-700">{description}</p>
            <a href={href} className="mt-5 inline-flex w-fit items-center gap-2 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline">
              Ver no site da {vendor} <ArrowUpRight className="size-4" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
