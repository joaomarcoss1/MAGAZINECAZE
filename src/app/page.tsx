import { getCategories, getProducts } from "@/lib/catalog/repository";
import { JsonLd } from "@/components/ui/json-ld";
import { store } from "@/lib/config";
import { isCatalogOnly, isEditorialOnly } from "@/lib/env";
import { DealCarousel } from "@/components/home/deal-carousel";
import { HotmartShelf, PromoTicker, QuickShortcuts } from "@/components/home/hotmart-shelf";
import { hotmartEbookPriceCents, hotmartEbooks } from "@/lib/catalog/hotmart-ebooks";
import { formatBRL } from "@/lib/format";
import { CategoryTiles } from "@/components/home/category-tiles";
import { Benefits } from "@/components/home/benefits";
import { EditorialLayout } from "@/components/home/editorial-departments";
import { SalesEbookSpotlight } from "@/components/home/sales-ebook-spotlight";
import { EditorialSelection } from "@/components/home/editorial-selection";
import { FlashDeals } from "@/components/home/flash-deals";
import { TabbedProducts } from "@/components/home/tabbed-products";
import { ProductRail } from "@/components/product/product-card";
import { SectionTitle } from "@/components/ui/section-title";

export const revalidate = 300;

export default async function HomePage() {
  const editorialOnly = isEditorialOnly(process.env);
  const [categories, bestSellers, newest, ebooks] = await Promise.all([
    editorialOnly ? [] : getCategories(),
    editorialOnly ? [] : getProducts({ sort: "mais-vendidos", limit: 40 }),
    editorialOnly ? [] : getProducts({ sort: "novidades", limit: 4 }),
    editorialOnly ? [] : getProducts({ category: "ebooks", sort: "mais-vendidos", limit: 4 }),
  ]);

  const ownProducts = bestSellers.filter((product) => !product.externalUrl);
  const rankedProducts = ownProducts.filter((product) => product.soldCount > 0);
  const deals = ownProducts
    .filter((p) => p.compareAtCents && p.compareAtCents > p.priceCents)
    .sort((a, b) => (b.compareAtCents! - b.priceCents) / b.compareAtCents! - (a.compareAtCents! - a.priceCents) / a.compareAtCents!)
    .slice(0, 10);
  const tabs = [
    { key: "todos", label: "Todos", items: rankedProducts.slice(0, 8) },
    ...categories.map((c) => ({ key: c.slug, label: c.name, items: rankedProducts.filter((p) => p.categorySlug === c.slug).slice(0, 5) })),
  ].filter((t) => t.items.length > 0).slice(0, 6);

  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "Organization", "@id": new URL("/#loja", store.url).href,
        name: store.name, url: store.url, ...(!editorialOnly && { email: store.supportEmail }),
        ...(store.legalName && { legalName: store.legalName }),
      }} />
      <HomeShell storefront={newest.length > 0}>
        <div className="space-y-3">
          <DealCarousel books={hotmartEbooks} price={formatBRL(hotmartEbookPriceCents)} />
          <PromoTicker />
        </div>
        <QuickShortcuts />
        <HotmartShelf />
        <SalesEbookSpotlight />
        {newest.length > 0 && !isCatalogOnly(process.env) && <Benefits />}

        {categories.length > 0 && <section>
          <SectionTitle title="Navegue por categoria" />
          <CategoryTiles categories={categories} />
        </section>}

        {deals.length > 0 && <FlashDeals products={deals} />}

        {tabs.length > 0 && (
          <section>
            <SectionTitle title="Mais vendidos" href="/produtos?ordem=mais-vendidos" />
            <TabbedProducts tabs={tabs.map((t) => ({ key: t.key, label: t.label, count: t.items.length, content: <ProductRail products={t.items} /> }))} />
          </section>
        )}

        {newest.length > 0 && <section>
          <SectionTitle title="Novidades na loja" href="/produtos?ordem=novidades" />
          <ProductRail products={newest} />
        </section>}

        {ebooks.length > 0 && <section>
          <SectionTitle title="E-books" href="/categoria/ebooks" />
          <ProductRail products={ebooks} />
        </section>}

        <EditorialSelection />
      </HomeShell>
    </>
  );
}

/** Loja com catálogo próprio: página larga e limpa. Vitrine editorial: mantém a lateral de departamentos. */
function HomeShell({ storefront, children }: { storefront: boolean; children: React.ReactNode }) {
  if (!storefront) return <EditorialLayout>{children}</EditorialLayout>;
  return <div className="container-page space-y-10 py-6 sm:space-y-14 sm:py-8">{children}</div>;
}
