import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, CheckCircle2, ChevronRight, Download, ExternalLink, Info, Lock, QrCode, RotateCcw, ShieldCheck, Truck, Users } from "lucide-react";
import {
  getCategory, getKitSummary, getProductBySlug, getProductImages, getProductRecommendations, getProductReviews, getProductVariants, getProducts,
} from "@/lib/catalog/repository";
import { externalStoreLabel, isDigital, productTypeLabel } from "@/lib/catalog/types";
import { isDemoMode, store } from "@/lib/config";
import { PRICES_CHECKED_AT } from "@/lib/catalog/seed";
import { compactNumber, discountPercent, formatBRL, pixPrice } from "@/lib/format";
import { PartnerLink } from "@/components/product/add-to-cart-button";
import { FavoriteButton } from "@/components/product/favorite-button";
import { PresentationVideo } from "@/components/product/presentation-video";
import { ProductGallery } from "@/components/product/product-gallery";
import { ProductPurchase } from "@/components/product/product-purchase";
import { ProductTabs } from "@/components/product/product-tabs";
import { RecentPurchases } from "@/components/product/recent-purchases";
import { RecentlyViewed } from "@/components/product/recently-viewed";
import { ShippingEstimator } from "@/components/product/shipping-estimator";
import { WishlistButton } from "@/components/product/wishlist-button";
import { ProductRail } from "@/components/product/product-card";
import { Badge, badgeTone } from "@/components/ui/badge";
import { Price, PriceTag } from "@/components/ui/price";
import { Rating } from "@/components/ui/rating";
import { SectionTitle } from "@/components/ui/section-title";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 300;

export async function generateStaticParams() {
  return (await getProducts({ sort: "mais-vendidos", limit: 500 })).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProductBySlug((await params).slug);
  if (!p) return {};
  const title = p.seoTitle ?? p.title;
  const description = p.seoDescription ?? p.subtitle;
  return { title, description, openGraph: { title, description } };
}

export default async function ProductPage({ params }: Props) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  const digital = isDigital(product);
  const external = Boolean(product.externalUrl);
  const partner = product.externalStore ? externalStoreLabel[product.externalStore] : "loja parceira";
  const off = discountPercent(product.priceCents, product.compareAtCents);

  const [category, related, images, kit, variants, reviews] = await Promise.all([
    getCategory(product.categorySlug),
    getProductRecommendations(product),
    getProductImages(product.id),
    product.type === "fisico" && !external ? getKitSummary(product.id) : [],
    product.type === "fisico" && !external ? getProductVariants([product.id]) : [],
    external ? [] : getProductReviews(product.id),
  ]);
  // "Compre junto": só com produtos vendidos aqui (parceiros não passam pelo nosso carrinho).
  const ownRelated = related.products.filter((item) => !item.externalUrl);
  const companionVariants = external
    ? []
    : await getProductVariants(ownRelated.filter((item) => item.type === "fisico").map(({ id }) => id)).catch(() => null);
  const companionProduct = external
    ? undefined
    : ownRelated.find((item) => {
        if (!companionVariants && item.type === "fisico") return false;
        const options = (companionVariants ?? []).filter((variant) => variant.product_id === item.id);
        return options.length ? options.some((variant) => variant.stock > 0) : (item.stock ?? 1) > 0;
      });
  const companion = companionProduct && {
    product: companionProduct,
    variants: (companionVariants ?? []).filter((variant) => variant.product_id === companionProduct.id),
  };
  const specs = Object.fromEntries(
    Object.entries(product.specs).filter(([field]) => !product.accessDays || field.toLowerCase() !== "acesso"),
  );

  const jsonLd = external
    ? null
    : {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.title,
        description: product.subtitle,
        ...(product.reviewsCount > 0 && {
          aggregateRating: { "@type": "AggregateRating", ratingValue: product.rating, reviewCount: product.reviewsCount },
        }),
        offers: { "@type": "Offer", priceCurrency: "BRL", price: (product.priceCents / 100).toFixed(2), availability: "https://schema.org/InStock" },
      };

  return (
    <div className="container-page py-6 sm:py-8">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replaceAll("<", "\\u003c") }} />}
      <nav className="mb-5 flex flex-wrap items-center gap-1 text-xs text-ink-500" aria-label="Trilha">
        <Link href="/" className="hover:text-brand-700">Início</Link>
        <ChevronRight className="size-3" />
        {category && (
          <>
            <Link href={`/categoria/${category.slug}`} className="hover:text-brand-700">{category.name}</Link>
            <ChevronRight className="size-3" />
          </>
        )}
        <span className="line-clamp-1 text-ink-700">{product.title}</span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[1fr_400px] lg:gap-8 xl:grid-cols-[1fr_420px]">
        {/* Galeria + informações */}
        <div className="min-w-0">
          <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
            <div className="min-w-0">
              <div className="relative">
                <ProductGallery
                  product={{ title: product.title, type: product.type, coverTheme: product.coverTheme, coverIcon: product.coverIcon, imageUrl: product.imageUrl }}
                  images={images}
                />
                {off && !external && (
                  <span className="pointer-events-none absolute left-4 top-4 animate-pop rounded-xl bg-coral-500 px-3 py-1.5 text-sm font-extrabold text-white shadow-lg">-{off}%</span>
                )}
                <FavoriteButton id={product.id} title={product.title} size="md" className="absolute right-4 top-4" />
              </div>
              {product.presentationVideoId && <PresentationVideo id={product.presentationVideoId} title={product.title} />}
              {!!kit.length && (
                <section className="mt-4 rounded-2xl bg-white p-4 ring-1 ring-areia-200">
                  <h2 className="font-bold">O que vem no kit</h2>
                  <ul className="mt-2 space-y-1 text-sm">{kit.map((item, index) => <li key={index}>{item.quantity} × {item.title}</li>)}</ul>
                </section>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="neutral">{productTypeLabel[product.type]}</Badge>
                {product.badge && <Badge tone={badgeTone(product.badge)}>{product.badge}</Badge>}
              </div>
              <h1 className="mt-3 text-2xl font-extrabold leading-tight text-ink-900 sm:text-3xl">{product.title}</h1>
              <p className="mt-2 text-ink-500">{product.subtitle}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
                {product.reviewsCount > 0 && <Rating value={product.rating} count={product.reviewsCount} size="md" />}
                {external ? (
                  product.reviewsCount > 0 && <span className="text-sm text-ink-500">avaliações na {partner}</span>
                ) : (
                  <>
                    {product.soldCount > 0 && (
                      <span className="flex items-center gap-1 text-sm text-ink-500">
                        <Users className="size-4" /> +{compactNumber(product.soldCount)} vendidos
                      </span>
                    )}
                    {!isDemoMode && <RecentPurchases key={product.id} productId={product.id} />}
                  </>
                )}
              </div>
              <ul className="mt-5 space-y-2.5">
                {product.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2.5 text-sm text-ink-700">
                    <CheckCircle2 className="mt-0.5 size-4.5 shrink-0 text-mandacaru-500" /> {h}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3 text-center text-xs">
            {(external
              ? [
                  { icon: ShieldCheck, t: `Vendido e entregue pela ${partner}` },
                  { icon: RotateCcw, t: "Garantia da loja parceira" },
                  { icon: Truck, t: "Frete calculado na loja" },
                ]
              : [
                  { icon: Lock, t: "Compra 100% segura" },
                  { icon: RotateCcw, t: "7 dias de garantia" },
                  { icon: digital ? Download : Truck, t: digital ? "Acesso imediato" : "Envio com rastreio" },
                ]
            ).map(({ icon: I, t }) => (
              <div key={t} className="flex flex-col items-center gap-1.5 rounded-2xl bg-white p-3 font-medium text-ink-700 ring-1 ring-areia-200 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-card)]">
                <I className="size-5 text-brand-500" /> {t}
              </div>
            ))}
          </div>
        </div>

        {/* Caixa de compra */}
        <aside className="lg:sticky lg:top-36 lg:self-start">
          <div className="rounded-3xl border border-areia-200 bg-white p-6 shadow-[var(--shadow-lift)]">
            {external ? (
              <>
                <p className="text-xs font-bold uppercase tracking-widest text-brand-600">Oferta de loja parceira</p>
                <p className="mt-2 text-lg font-extrabold">Disponível na {partner}</p>
                {product.priceCents > 0 && (
                  <div className="mt-3">
                    <PriceTag cents={product.priceCents} className="text-4xl" />
                    <p className="mt-1 text-xs text-ink-400">
                      Preço de referência consultado em {new Date(PRICES_CHECKED_AT + "T12:00:00").toLocaleDateString("pt-BR")}. Pode variar na loja.
                    </p>
                  </div>
                )}
                <p className="mt-1 text-sm text-ink-500">
                  Preço, estoque, frete e garantia são definidos pela {partner}. Você finaliza a compra no site dela, com toda a segurança.
                </p>
                <PartnerLink product={product} size="lg" className="mt-5 w-full" />
                <div className="mt-4 flex gap-2 rounded-xl bg-areia-100 p-3 text-xs text-ink-500">
                  <Info className="size-4 shrink-0" />
                  <p>A Magazine Cazé pode receber uma comissão por compras feitas a partir deste link, sem custo extra para você.</p>
                </div>
              </>
            ) : (
              <>
                {variants.length === 0 && (
                  <>
                    <Price priceCents={product.priceCents} compareAtCents={product.compareAtCents} size="lg" />
                    <div className="mt-4 flex items-center gap-3 rounded-xl bg-mandacaru-50 p-3 text-sm text-mandacaru-700">
                      <QrCode className="size-5 shrink-0" />
                      <span>
                        No Pix você economiza <strong>{formatBRL(product.priceCents - pixPrice(product.priceCents))}</strong> ({store.pixDiscountPercent}% OFF).
                      </span>
                    </div>
                    {product.stock !== null && product.stock < 30 && (
                      <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-coral-600">
                        <span className="size-2 animate-pulse rounded-full bg-coral-500" /> Restam apenas {product.stock} unidades!
                      </p>
                    )}
                  </>
                )}
                {product.accessDays && (
                  <p className="mt-4 text-sm font-semibold text-ink-700">Acesso por {product.accessDays} dias após a aprovação do pagamento</p>
                )}
                <div className="mt-2">
                  <ProductPurchase key={product.id} product={product} variants={variants} companion={companion} />
                </div>
                {!isDemoMode && (
                  <div className="mt-3">
                    <WishlistButton key={product.id} productId={product.id} returnPath={"/produto/" + product.slug} />
                  </div>
                )}
                {digital ? (
                  <div className="mt-5 flex items-start gap-2 rounded-xl border border-areia-200 p-4 text-sm text-ink-700">
                    <Download className="mt-0.5 size-4.5 shrink-0 text-brand-500" />
                    <p><strong>Entrega digital imediata.</strong> O acesso chega no seu e-mail e na sua conta assim que o pagamento é aprovado.</p>
                  </div>
                ) : (
                  process.env.NEXT_PUBLIC_FREIGHT_MODE !== "melhor-envio" && <ShippingEstimator priceCents={product.priceCents} />
                )}
              </>
            )}
          </div>
          {!external && (
            <div className="mt-4 flex gap-3 rounded-2xl bg-brand-50 p-4 text-sm text-brand-800">
              <BadgeCheck className="size-5 shrink-0" />
              <p>Garantia incondicional de 7 dias (art. 49 do CDC). Não gostou? Devolvemos 100% do valor.</p>
            </div>
          )}
          {external && (
            <a href={product.externalUrl!} target="_blank" rel="noopener noreferrer sponsored" className="mt-3 flex items-center justify-center gap-1 text-xs text-ink-400 hover:text-brand-700">
              Abrir em nova aba <ExternalLink className="size-3" />
            </a>
          )}
        </aside>
      </div>

      <div className="mt-10">
        <ProductTabs
          description={product.description}
          specs={specs}
          rating={product.rating}
          reviewsCount={external ? 0 : product.reviewsCount}
          reviews={reviews}
          reviewHref={!external && !isDemoMode ? "/conta/avaliar/" + product.id : undefined}
          faq={product.faq ?? []}
        />
      </div>

      {related.products.length > 0 && (
        <section className="mt-14">
          <SectionTitle title={related.purchaseBased ? "Quem comprou também comprou" : external ? "Você também pode gostar" : "Produtos relacionados"} />
          <ProductRail products={related.products} />
        </section>
      )}

      <RecentlyViewed current={product.slug} />
    </div>
  );
}
