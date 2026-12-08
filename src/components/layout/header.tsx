import Link from "next/link";
import { Headset, UserRound } from "lucide-react";
import { getCategories } from "@/lib/catalog/repository";
import { store } from "@/lib/config";
import { isCatalogOnly } from "@/lib/env";
import { formatBRL } from "@/lib/format";
import { Logo } from "./logo";
import { SearchBar } from "./search-bar";
import { CartButton } from "./cart-button";
import { Icon } from "@/components/ui/icon";

export async function Header() {
  const categories = await getCategories();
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

      <div className="bg-brand-950">
        <div className="container-page flex flex-wrap items-center gap-x-6 gap-y-3 py-3 lg:flex-nowrap">
          <Logo light />
          {!externalOnly && <SearchBar className="order-last w-full lg:order-none lg:flex-1" />}
          {(!externalOnly || store.whatsapp) && <nav aria-label={externalOnly ? "Atendimento" : "Conta e carrinho"} className="ml-auto flex items-center gap-1 lg:ml-0">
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
            {!externalOnly && <Link prefetch={false}
              href="/conta"
              aria-label="Minha conta"
              className="flex items-center gap-2 rounded-xl px-2 py-2 text-white transition hover:bg-white/10"
            >
              <UserRound className="size-6" />
              <span className="hidden text-left text-xs leading-tight sm:block">
                <strong className="text-sm">Minha conta</strong>
              </span>
            </Link>}
            {!catalogOnly && <CartButton />}
          </nav>}
        </div>
      </div>

      <nav className="border-b border-areia-300/65 bg-areia-50" aria-label="Categorias">
        <div className="container-page scrollbar-none flex h-12 items-center gap-2 overflow-x-auto">
          <Link prefetch={false}
            href={externalOnly ? "/#selecao" : "/produtos"}
            className="shrink-0 rounded px-3 py-1.5 text-sm font-semibold text-brand-900 hover:bg-areia-100"
          >
            {externalOnly ? "Seleção da vitrine" : "Catálogo"}
          </Link>
          {externalOnly && <Link prefetch={false} href="/guias" className="shrink-0 rounded px-3 py-1.5 text-sm font-semibold text-brand-900 hover:bg-areia-100">Guias de estudo</Link>}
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
