import { getCategories, getProducts } from "@/lib/catalog/repository";
import { HeroCarousel } from "@/components/home/hero-carousel";
import { SidePromos } from "@/components/home/side-promos";
import { CategoryCircles } from "@/components/home/category-circles";
import { FlashDeals } from "@/components/home/flash-deals";
import { Benefits } from "@/components/home/benefits";
import { PromoBanners } from "@/components/home/promo-banners";
import { Testimonials } from "@/components/home/testimonials";
import { TabbedProducts } from "@/components/home/tabbed-products";
import { PartnersShowcase } from "@/components/home/partners-showcase";
import { Newsletter } from "@/components/home/newsletter";
import { ProductRail } from "@/components/product/product-card";
import { SectionTitle } from "@/components/ui/section-title";
import { Reveal } from "@/components/ui/reveal";

export const revalidate = 300;

export default async function HomePage() {
  const [categories, all, bestSellers, newest] = await Promise.all([
    getCategories(),
    getProducts(),
    getProducts({ sort: "mais-vendidos" }),
    getProducts({ sort: "novidades", limit: 5 }),
  ]);

  const own = all.filter((p) => !p.externalUrl);
  const partners = all.filter((p) => p.externalUrl);
  const flash = [...own]
    .filter((p) => p.compareAtCents && p.compareAtCents > p.priceCents)
    .sort((a, b) => (b.compareAtCents! - b.priceCents) / b.compareAtCents! - (a.compareAtCents! - a.priceCents) / a.compareAtCents!)
    .slice(0, 10);

  const tabCats = ["enem-vestibulares", "concursos", "profissionalizantes", "ebooks", "sistemas"];
  const tabs = [
    { key: "todos", label: "Todos", items: bestSellers.filter((p) => !p.externalUrl).slice(0, 10) },
    ...tabCats.map((slug) => ({
      key: slug,
      label: categories.find((c) => c.slug === slug)?.name ?? slug,
      items: bestSellers.filter((p) => p.categorySlug === slug).slice(0, 5),
    })),
  ].filter((t) => t.items.length > 0);

  return (
    <div className="container-page space-y-12 pt-5 sm:space-y-16 sm:pt-6">
      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <HeroCarousel />
        <SidePromos />
      </div>

      <section className="rounded-3xl bg-white px-4 py-6 shadow-[var(--shadow-card)] ring-1 ring-areia-200 sm:px-8">
        <CategoryCircles categories={categories} />
      </section>

      <Benefits />

      {flash.length > 0 && (
        <Reveal>
          <FlashDeals products={flash} />
        </Reveal>
      )}

      <Reveal as="section">
        <SectionTitle title="Mais vendidos" subtitle="Os favoritos de quem estuda e empreende no Nordeste" href="/produtos?ordem=mais-vendidos" />
        <TabbedProducts tabs={tabs.map((t) => ({ key: t.key, label: t.label, count: t.items.length, content: <ProductRail products={t.items} /> }))} />
      </Reveal>

      <Reveal>
        <PromoBanners />
      </Reveal>

      {partners.length > 0 && (
        <Reveal>
          <PartnersShowcase products={[...partners.filter((p) => p.externalStore === "kabum").slice(0, 5), ...partners.filter((p) => p.externalStore === "amazon").slice(0, 5)]} />
        </Reveal>
      )}

      <Reveal as="section">
        <SectionTitle title="Novidades na loja" subtitle="Acabaram de chegar" href="/produtos?ordem=novidades" />
        <ProductRail products={newest} />
      </Reveal>

      <Reveal as="section">
        <SectionTitle title="Quem comprou, aprovou" subtitle="Histórias de clientes de todo o Nordeste" />
        <Testimonials />
      </Reveal>

      <Reveal>
        <Newsletter />
      </Reveal>
    </div>
  );
}
