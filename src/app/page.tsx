import { getCategories, getProducts } from "@/lib/catalog/repository";
import { JsonLd } from "@/components/ui/json-ld";
import { store } from "@/lib/config";
import { Hero } from "@/components/home/hero";
import { CategoryTiles } from "@/components/home/category-tiles";
import { Benefits } from "@/components/home/benefits";
import { PromoBanners } from "@/components/home/promo-banners";
import { ProductRail } from "@/components/product/product-card";
import { SectionTitle } from "@/components/ui/section-title";

export const revalidate = 300;

export default async function HomePage() {
  const [categories, featured, bestSellers, newest, ebooks] = await Promise.all([
    getCategories(),
    getProducts({ sort: "relevancia", limit: 3 }),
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
      <Hero spotlight={featured} />
      <div className="container-page relative -mt-10 space-y-16">
        <Benefits />

        <section>
          <SectionTitle title="Navegue por categoria" subtitle="Tudo o que você precisa para estudar, trabalhar e empreender" />
          <CategoryTiles categories={categories} />
        </section>

        {rankedProducts.length > 0 && (
          <section>
            <SectionTitle title="Mais vendidos" href="/produtos?ordem=mais-vendidos" />
            <ProductRail products={rankedProducts} />
          </section>
        )}

        <PromoBanners />

        <section>
          <SectionTitle title="Novidades na loja" subtitle="Acabaram de chegar" href="/produtos?ordem=novidades" />
          <ProductRail products={newest} />
        </section>

        <section>
          <SectionTitle title="E-books para ler hoje" subtitle="Entrega imediata no seu e-mail e na sua conta" href="/categoria/ebooks" />
          <ProductRail products={ebooks} />
        </section>

      </div>
    </>
  );
}
