import Link from "next/link";
import { Headset, Search, UserRound } from "lucide-react";
import { editorialDepartments } from "@/lib/catalog/editorial";
import { getCategories } from "@/lib/catalog/repository";
import { store } from "@/lib/config";
import { isCatalogOnly, isEditorialOnly } from "@/lib/env";
import { formatBRL } from "@/lib/format";
import { Logo } from "./logo";
import { SearchBar } from "./search-bar";
import { CartButton } from "./cart-button";
import { WishlistLink } from "./wishlist-link";
import { Icon } from "@/components/ui/icon";

export async function Header() {
  const editorialOnly = isEditorialOnly(process.env);
  const categories = editorialOnly ? [] : await getCategories();
  const catalogOnly = isCatalogOnly(process.env);
  const externalOnly = catalogOnly && categories.length === 0;
  return (
    <header className="sticky top-0 z-40">
      {!catalogOnly && <div className="bg-brand-950 text-center text-xs font-medium text-brand-100">
        <div className="container-page flex h-8 items-center justify-center gap-2">
          <span className="text-caja-300">☀</span>
          <span>
            <strong className="text-white">{store.pixDiscountPercent}% OFF no Pix</strong> · Parcele em até{" "}
            {store.maxInstallments}x no cartão
            {process.env.NEXT_PUBLIC_FREIGHT_MODE === "melhor-envio"
              ? " · Consulte o frete por CEP"
              : " · Frete grátis acima de " + formatBRL(store.freeShippingFromCents)}
          </span>
        </div>
      </div>}

      <div className="border-b border-caja-300/45 bg-brand-950">
        <div className="container-page flex flex-wrap items-center gap-x-3 gap-y-3 sm:gap-x-6 py-3 lg:flex-nowrap">
          <Logo light />
          {externalOnly ? (
            <form action="/selecao" role="search" aria-label="Pesquisa da vitrine"
              className="order-last flex w-full items-center storefront-search rounded-xl bg-white p-1 lg:order-none lg:flex-1">
              <input type="search" name="q" aria-label="Buscar na seleção externa" maxLength={100}
                placeholder="Busque por produto, marca ou categoria"
                className="min-h-10 min-w-0 flex-1 rounded-lg px-3 text-sm text-ink-900 placeholder:text-ink-500" />
              <button type="submit" aria-label="Pesquisar" className="storefront-action grid size-10 shrink-0 place-items-center rounded-lg bg-caja-200 text-brand-950 transition hover:bg-caja-300">
                <Search className="size-5" aria-hidden />
              </button>
            </form>
          ) : <SearchBar categories={categories} className="order-last w-full lg:order-none lg:flex-1" />}
          <nav aria-label="Conta e carrinho" className="ml-auto flex items-center gap-2 lg:ml-0">
            {store.whatsapp && <a
              href={`https://wa.me/${store.whatsapp}`}
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-2 rounded-xl px-2 py-2 text-white transition hover:bg-white/10 xl:flex"
            >
              <Headset className="size-6" />
              <span className="text-left text-xs leading-tight">
                Atendimento
                <br />
                <strong className="text-sm">WhatsApp</strong>
              </span>
            </a>}
            <Link prefetch={false}
              href={externalOnly ? "/entrar" : "/conta"}
              aria-label="Minha conta"
              className="storefront-action flex min-h-11 items-center gap-1.5 rounded-xl border border-caja-200/70 px-2.5 text-white hover:bg-white/10 sm:px-3"
            >
              <UserRound className="size-5" aria-hidden />
              <span className="hidden text-left text-xs leading-tight min-[380px]:block">
                <strong className="text-sm">Conta</strong>
              </span>
            </Link>
            {!externalOnly && <WishlistLink />}
            <CartButton paused={editorialOnly} />
          </nav>
        </div>
      </div>

      <nav className="border-b border-areia-300/80 bg-areia-50/95 shadow-[0_5px_20px_-15px_#132943] backdrop-blur" aria-label="Categorias">
        <div className="container-page scrollbar-none flex h-12 items-center gap-2 overflow-x-auto">
          <Link prefetch={false}
            href={externalOnly ? "/selecao" : "/produtos"}
            className="storefront-action shrink-0 rounded-full bg-brand-100 px-3 py-1.5 text-sm font-semibold text-brand-900 hover:bg-brand-200"
          >
            {externalOnly ? "Seleção da vitrine" : "Catálogo"}
          </Link>
          {externalOnly && Object.entries(editorialDepartments).map(([slug, name]) => (
            <Link key={slug} data-department={slug} prefetch={false} href={"/selecao?categoria=" + slug}
              className="storefront-action storefront-filter shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold">
              {name}
            </Link>
          ))}
          <Link prefetch={false} href="/guias" className="shrink-0 rounded px-3 py-1.5 text-sm font-semibold text-brand-900 hover:bg-areia-100">Guias de estudo</Link>
          {!externalOnly && <Link prefetch={false} href="/selecao" className="storefront-action shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold text-brand-900 hover:bg-areia-100">Seleção de parceiros</Link>}
          <Link prefetch={false} href="/colecao-vendas" className="shrink-0 rounded-full px-3 py-1.5 text-sm font-bold text-brand-900 hover:bg-areia-100">E-books da coleção</Link>
          {categories.map((c) => (
            <Link prefetch={false}
              key={c.slug}
              href={`/categoria/${c.slug}`}
              className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-ink-700 hover:bg-brand-50 hover:text-brand-800"
            >
              <Icon name={c.icon} className="size-4 text-brand-500" />
              {c.name}
            </Link>
          ))}
        </div>
      </nav>
    </header>
  );
}
