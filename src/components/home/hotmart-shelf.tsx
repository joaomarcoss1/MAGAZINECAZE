import Image from "next/image";
import Link from "next/link";
import { BookOpen, Briefcase, Church, Headphones, Laptop, Library, Mail, ShieldCheck, Smartphone, Sparkles, TrendingUp } from "lucide-react";
import { hotmartEbookPriceCents, hotmartEbooks, type HotmartEbook } from "@/lib/catalog/hotmart-ebooks";
import { formatBRL } from "@/lib/format";

const price = formatBRL(hotmartEbookPriceCents);

/** Faixa animada com o recado principal, no estilo das grandes lojas. Duplicada para o loop não ter emenda. */
export function PromoTicker() {
  const items = ["Lançamentos de dezembro", price + " cada e-book", "PDF para ler no celular", "Pagamento seguro pela Hotmart", "Acesso enviado ao seu e-mail"];
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center gap-8 pr-8">
      {items.map((item) => (
        <li key={item} className="flex items-center gap-2 whitespace-nowrap"><Sparkles className="size-3.5 text-caja-300" aria-hidden />{item}</li>
      ))}
    </ul>
  );
  return (
    <div className="promo-ticker overflow-hidden rounded-xl bg-brand-900 py-2 text-xs font-bold text-white sm:text-sm">
      <div className="promo-ticker-track flex w-max">{row(false)}{row(true)}</div>
    </div>
  );
}

const shortcuts = [
  { href: "#lancamentos", label: "Lançamentos", Icon: Sparkles, tone: "bg-coral-50 text-coral-600" },
  { href: "/ebook/construir-riquezas-1-organize", label: "Finanças", Icon: TrendingUp, tone: "bg-emerald-50 text-emerald-700" },
  { href: "/ebook/construindo-futuros-guia-de-profissoes", label: "Carreira", Icon: Briefcase, tone: "bg-indigo-50 text-indigo-700" },
  { href: "/ebook/eu-sou-do-amado", label: "Fé e família", Icon: Church, tone: "bg-rose-50 text-rose-700" },
  { href: "/colecao-vendas", label: "Vendas", Icon: BookOpen, tone: "bg-amber-50 text-amber-700" },
  { href: "/selecao?categoria=informatica", label: "Informática", Icon: Laptop, tone: "bg-sky-50 text-sky-700" },
  { href: "/selecao?categoria=audio", label: "Áudio", Icon: Headphones, tone: "bg-violet-50 text-violet-700" },
  { href: "/selecao?categoria=livros", label: "Livros", Icon: Library, tone: "bg-orange-50 text-orange-700" },
] as const;

/** Atalhos redondos logo abaixo do banner (padrão Shopee/Mercado Livre). */
export function QuickShortcuts() {
  return (
    <nav aria-label="Atalhos" className="rounded-2xl border border-areia-300 bg-white p-3 sm:p-4">
      <ul className="scrollbar-none flex gap-1 overflow-x-auto sm:grid sm:grid-cols-8 sm:gap-2">
        {shortcuts.map(({ href, label, Icon, tone }) => (
          <li key={label} className="shrink-0">
            <Link prefetch={false} href={href} className="storefront-action group flex w-[4.6rem] flex-col items-center gap-1.5 rounded-xl p-1.5 text-center text-[11px] font-semibold text-brand-950 hover:bg-areia-50 sm:w-full sm:text-xs">
              <span className={"grid size-11 place-items-center rounded-full transition-transform group-hover:-translate-y-0.5 sm:size-12 " + tone}>
                <Icon className="size-5" aria-hidden />
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function HotmartEbookCard({ book, heading: Heading = "h3" }: { book: HotmartEbook; heading?: "h2" | "h3" }) {
  return (
    <li className="storefront-card group relative flex min-w-0 flex-col overflow-hidden rounded-2xl bg-white shadow-card">
      <span className="absolute left-2 top-2 z-10 rounded-md bg-coral-600 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">Novo</span>
      <Link prefetch={false} href={"/ebook/" + book.slug} tabIndex={-1} aria-hidden className="block bg-areia-100 px-3 pb-3 pt-5">
        <Image src={book.image} alt="" width={440} height={632}
          sizes="(min-width: 1280px) 120px, (min-width: 768px) 14vw, 30vw"
          className="storefront-product-image mx-auto aspect-[440/632] w-[58%] rounded shadow-[0_10px_22px_-12px_rgba(7,21,40,.55)]" />
      </Link>
      <div className="flex flex-1 flex-col p-3">
        <p className="truncate text-[11px] font-semibold text-brand-700">{book.area}</p>
        <Heading className="mt-0.5 line-clamp-2 min-h-[2.5em] text-sm font-bold leading-tight text-brand-950">
          <Link prefetch={false} href={"/ebook/" + book.slug} className="hover:underline">{book.title}</Link>
        </Heading>
        <p className="mt-1 text-[11px] text-ink-500">PDF · {book.pages} páginas</p>
        <p className="mt-2 text-lg font-extrabold leading-none text-brand-950">{price}</p>
        {book.bonus && <p className="mt-1 line-clamp-1 text-[11px] font-semibold text-emerald-700">{book.bonus}</p>}
        <a href={book.checkoutUrl} rel="noopener" aria-label={"Comprar agora: " + book.title + " na Hotmart"}
          className="storefront-action mt-3 inline-flex min-h-10 items-center justify-center rounded-lg bg-sol-700 px-3 text-xs font-extrabold text-white hover:bg-sol-800 sm:text-sm">
          Comprar agora
        </a>
      </div>
    </li>
  );
}

/** Vitrine dos e-books à venda. */
export function HotmartShelf() {
  return (
    <section id="lancamentos" aria-labelledby="lancamentos-titulo" className="scroll-mt-40 rounded-3xl border border-areia-300 bg-white/95 p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-coral-600">Coleção Alyson Barbosa</p>
          <h2 id="lancamentos-titulo" className="text-2xl font-extrabold tracking-tight text-brand-950 sm:text-3xl">Lançamentos de dezembro</h2>
          <p className="mt-1 text-sm text-ink-700">{hotmartEbooks.length} e-books liberados · {price} cada · compre só o que quiser</p>
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {hotmartEbooks.map((book) => <HotmartEbookCard key={book.slug} book={book} />)}
      </ul>
      <TrustBar className="mt-5" />
    </section>
  );
}

export function TrustBar({ className = "" }: { className?: string }) {
  const items = [
    { Icon: ShieldCheck, title: "Pagamento pela Hotmart", text: "Você conclui a compra no checkout seguro dela" },
    { Icon: Mail, title: "Acesso por e-mail", text: "Enviado após a confirmação do pagamento" },
    { Icon: Smartphone, title: "PDF para qualquer tela", text: "Leia no celular, tablet ou computador" },
  ];
  return (
    <ul className={"grid gap-2 sm:grid-cols-3 " + className}>
      {items.map(({ Icon, title, text }) => (
        <li key={title} className="flex items-center gap-3 rounded-xl bg-areia-50 px-3 py-2.5">
          <Icon className="size-5 shrink-0 text-brand-700" aria-hidden />
          <span className="min-w-0 text-xs leading-snug text-ink-700"><strong className="block text-sm text-brand-950">{title}</strong>{text}</span>
        </li>
      ))}
    </ul>
  );
}
