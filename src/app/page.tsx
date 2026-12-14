import { getCategories, getProducts } from "@/lib/catalog/repository";
import { JsonLd } from "@/components/ui/json-ld";
import { store } from "@/lib/config";
import { isCatalogOnly } from "@/lib/env";
import { Hero } from "@/components/home/hero";
import { CategoryTiles } from "@/components/home/category-tiles";
import { Benefits } from "@/components/home/benefits";
import { EditorialDepartments } from "@/components/home/editorial-departments";
import { SalesEbookSpotlight } from "@/components/home/sales-ebook-spotlight";
import { EditorialSelection } from "@/components/home/editorial-selection";
import { ProductRail } from "@/components/product/product-card";
import { SectionTitle } from "@/components/ui/section-title";

export const revalidate = 300;

export default async function HomePage() {
  const [categories, bestSellers, newest, ebooks] = await Promise.all([
    getCategories(),
    getProducts({ sort: "mais-vendidos", limit: 4 }),
    getProducts({ sort: "novidades", limit: 4 }),
    getProducts({ category: "ebooks", sort: "mais-vendidos", limit: 4 }),
  ]);

  const rankedProducts = bestSellers.filter((product) => product.soldCount > 0);

  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "Organization", "@id": new URL("/#loja", store.url).href,
        name: store.name, url: store.url, email: store.supportEmail, ...(store.legalName && { legalName: store.legalName }),
      }} />
      <div className="grid w-full gap-5 px-4 pt-5 sm:gap-7 sm:pt-7 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-0 lg:p-0 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <EditorialDepartments />
        <div className="mx-auto w-full min-w-0 max-w-[94rem] space-y-8 sm:space-y-10 lg:px-6 lg:pt-7 xl:px-8">
          <Hero hasCatalog={newest.length > 0} />
          <SalesEbookSpotlight />
          {newest.length > 0 && !isCatalogOnly(process.env) && <Benefits />}

          {categories.length > 0 && <section>
            <SectionTitle title="Navegue por categoria" />
            <CategoryTiles categories={categories} />
          </section>}

          {rankedProducts.length > 0 && (
            <section>
              <SectionTitle title="Mais vendidos" href="/produtos?ordem=mais-vendidos" />
              <ProductRail products={rankedProducts} />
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
        </div>
      </div>
    </>
  );
}
