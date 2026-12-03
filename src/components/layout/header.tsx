import Link from "next/link";
import { Flame, MapPin, Package, Headset, UserRound } from "lucide-react";
import { getCategories } from "@/lib/catalog/repository";
import { store } from "@/lib/config";
import { formatBRL } from "@/lib/format";
import { Logo } from "./logo";
import { SearchBar } from "./search-bar";
import { CartButton } from "./cart-button";
import { WishlistLink } from "./wishlist-link";
import { CategoryMenu } from "./category-menu";
import { HeaderShell } from "./header-shell";

const promos = [
  `☀ ${store.pixDiscountPercent}% OFF em tudo no Pix`,
  `💳 Parcele em até ${store.maxInstallments}x sem juros`,
  process.env.NEXT_PUBLIC_FREIGHT_MODE === "melhor-envio"
    ? "🚚 Consulte o frete pelo seu CEP"
    : `🚚 Frete grátis acima de ${formatBRL(store.freeShippingFromCents)}`,
  "⚡ Acesso imediato aos produtos digitais",
  "🛡️ 7 dias de garantia em todas as compras",
];

export async function Header() {
  const categories = await getCategories();

  const top = (
    <div className="bg-brand-950 text-xs text-brand-100">
      <div className="container-page flex h-8 items-center justify-between gap-4">
        <span className="hidden items-center gap-1.5 md:flex">
          <MapPin className="size-3.5 text-caja-300" /> Entregamos em todo o Brasil
        </span>
        <div className="relative h-full flex-1 overflow-hidden md:max-w-lg">
          <div className="flex h-full w-max animate-marquee items-center gap-12 whitespace-nowrap font-medium">
            {[...promos, ...promos].map((p, i) => (
              <span key={i}>{p}</span>
            ))}
          </div>
        </div>
        <nav className="hidden items-center gap-4 md:flex">
          <Link href="/conta" className="flex items-center gap-1 hover:text-white"><Package className="size-3.5" /> Meus pedidos</Link>
          <Link href="/ajuda/entrega-digital" className="hover:text-white">Ajuda</Link>
          {store.whatsapp && (
            <a href={`https://wa.me/${store.whatsapp}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-white">
              <Headset className="size-3.5" /> Atendimento
            </a>
          )}
        </nav>
      </div>
    </div>
  );

  const main = (
    <div className="container-page flex flex-wrap items-center gap-x-5 gap-y-2.5 py-2.5 lg:flex-nowrap">
      <Logo light />
      <SearchBar categories={categories} className="order-last w-full lg:order-none lg:flex-1" />
      <nav className="ml-auto flex items-center gap-0.5 lg:ml-0">
        <Link href="/conta" className="group flex items-center gap-2 rounded-xl px-2 py-1.5 text-white transition hover:bg-white/10">
          <UserRound className="size-6 transition-transform group-hover:scale-110" />
          <span className="hidden text-left text-xs leading-tight xl:block">
            Olá! Entre ou
            <br />
            <strong className="text-sm">cadastre-se</strong>
          </span>
        </Link>
        <WishlistLink />
        <CartButton />
      </nav>
    </div>
  );

  const nav = (
    <nav className="hidden border-b border-areia-200 bg-white lg:block" aria-label="Categorias">
      <div className="container-page flex h-11 items-center gap-1">
        <CategoryMenu categories={categories} />
        <span className="mx-2 h-5 w-px bg-areia-200" />
        <Link href="/produtos?ordem=mais-vendidos" className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-bold text-sol-600 transition hover:bg-sol-50">
          <Flame className="size-4 fill-sol-500" /> Ofertas do dia
        </Link>
        {[
          ["/categoria/enem-vestibulares", "ENEM 2027"],
          ["/categoria/concursos", "Concursos"],
          ["/categoria/profissionalizantes", "Cursos"],
          ["/categoria/ebooks", "E-books"],
          ["/categoria/livros", "Livros"],
          ["/categoria/achadinhos", "Achadinhos"],
          ["/produtos?ordem=novidades", "Novidades"],
        ].map(([href, label]) => (
          <Link key={href} href={href} className="relative rounded-lg px-3 py-1.5 text-sm font-medium text-ink-700 transition hover:text-brand-800 after:absolute after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-sol-500 after:transition-transform hover:after:scale-x-100">
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );

  return <HeaderShell top={top} main={main} nav={nav} />;
}
