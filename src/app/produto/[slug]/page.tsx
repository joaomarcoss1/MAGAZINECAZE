import type { Metadata } from "next";
import Link from "next/link";
import { LaunchNotify } from "@/components/cart/launch-notify";
import { notFound } from "next/navigation";
import { BadgeCheck, CheckCircle2, Download, Info, Lock, QrCode, RotateCcw, Truck } from "lucide-react";
import { getCategory, getKitDetails, getProductVariants, getProductBySlug, getProductImages, getProductReviews, getProducts, getProductRecommendations } from "@/lib/catalog/repository";
import { productStructuredData } from "@/lib/catalog/seo";
import { catalogImageSource } from "@/lib/catalog/image-origins";
import { StorefrontSignal } from "@/components/layout/storefront-signal";
import { JsonLd } from "@/components/ui/json-ld";
import { externalStoreLabel, isDigital, productTypeLabel } from "@/lib/catalog/types";
import { PRICES_CHECKED_AT } from "@/lib/catalog/seed";
import { isDemoMode, store } from "@/lib/config";
import { isCatalogOnly } from "@/lib/env";
import { RecentPurchases } from "@/components/product/recent-purchases";
import { WishlistButton } from "@/components/product/wishlist-button";
import { FavoriteButton } from "@/components/product/favorite-button";
import { PartnerLink } from "@/components/product/add-to-cart-button";
import { RecentlyViewed } from "@/components/product/recently-viewed";
import { ShippingEstimator } from "@/components/product/shipping-estimator";
import { formatBRL, formatDate, pixPrice } from "@/lib/format";
import { PresentationVideo } from "@/components/product/presentation-video";
import { ProductGallery } from "@/components/product/product-gallery";
import { ProductCover } from "@/components/product/product-cover";
import { ProductPurchase } from "@/components/product/product-purchase";
import { cartProduct } from "@/lib/catalog/product-display";
import { getProductSeller } from "@/lib/marketplace/product-seller";
import { ProductRail } from "@/components/product/product-card";
import { Badge, badgeTone } from "@/components/ui/badge";
import { Price, PriceTag } from "@/components/ui/price";
import { Rating } from "@/components/ui/rating";
import { SectionTitle } from "@/components/ui/section-title";

type Props = { params: Promise<{ slug: string }> };

export const revalidate = 300;

export async function generateStaticParams() {
  return (await getProducts({ sort: "mais-vendidos", limit: 120 })).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProductBySlug((await params).slug);
  if (!p) return {};
  const title = p.seoTitle ?? p.title;
  const description = p.seoDescription ?? p.subtitle;
  const canonical = "/produto/" + encodeURIComponent(p.slug);
  return { title, description, alternates: { canonical }, openGraph: { title, description, url: canonical } };
}

export default async function ProductPage({ params }: Props) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  const catalogOnly = isCatalogOnly(process.env);
  // Produto de loja parceira (afiliado): a compra acontece no site da loja, nunca no nosso checkout.
  const external = Boolean(product.externalUrl);
  const partner = product.externalStore ? externalStoreLabel[product.externalStore] : "loja parceira";
  const [category, related, images, kitDetails, variants, reviews, seller] = await Promise.all([
    getCategory(product.categorySlug),
    getProductRecommendations(product),
    getProductImages(product.id),
    product.type === "fisico" && !external ? getKitDetails(product.id) : null,
    product.type === "fisico" && !external ? getProductVariants([product.id]) : [],
    external ? [] : getProductReviews(product.id),
    external ? null : getProductSeller(product.id),
  ]);
  // "Compre junto" só com produtos vendidos aqui: parceiros não passam pelo nosso carrinho.
  const ownRelated = related.products.filter((item) => !item.externalUrl);
  const companionVariants = external ? [] : await getProductVariants(ownRelated.filter((item) => item.type === "fisico").map(({ id }) => id)).catch(() => null);
  const companionProduct = external ? undefined : ownRelated.find((item) => {
    if (!companionVariants && item.type === "fisico") return false;
    const options = (companionVariants ?? []).filter((variant) => variant.product_id === item.id);
    return options.length ? options.some((variant) => variant.stock > 0) : (item.stock ?? 1) > 0;
  });
  const companion = companionProduct && {
    product: { ...cartProduct(companionProduct), stock: companionProduct.stock },
    variants: (companionVariants ?? []).filter((variant) => variant.product_id === companionProduct.id),
  };
  const digital = isDigital(product);

  const kit = kitDetails?.items ?? [];
  const image = catalogImageSource(product.imageUrl)?.url
    ?? images.map((entry) => catalogImageSource(entry.url)?.url).find(Boolean);
  const jsonLd = productStructuredData({
    product, variants, image, origin: store.url, category, kitAvailable: kitDetails?.available ?? null, seller: store.name, catalogOnly,
  });

  return (
    <div className="container-page py-8">
      {!external && <JsonLd data={jsonLd} />}
      <StorefrontSignal key={product.id} event="view_item" items={[{ id: product.id, quantity: 1 }]} />
      <nav className="mb-6 text-xs text-ink-500" aria-label="Trilha">
        <Link prefetch={false} href="/" className="hover:text-brand-700">Início</Link> <span className="mx-1">/</span>
        {category && (
          <>
            <Link prefetch={false} href={`/categoria/${category.slug}`} className="hover:text-brand-700">{category.name}</Link>
            <span className="mx-1">/</span>
          </>
        )}
        <span className="text-ink-700">{product.title}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] xl:grid-cols-[1.2fr_1fr]">
        <div className="lg:sticky lg:top-32 lg:self-start">
          {product.imageUrl || images.length > 0 ? (
            <ProductGallery product={{ title: product.title, type: product.type, coverTheme: product.coverTheme, coverIcon: product.coverIcon, imageUrl: product.imageUrl }} images={images} />
          ) : (
            <ProductCover product={product} size="hero" className="aspect-square rounded-2xl" />
          )}
          {product.presentationVideoId && <PresentationVideo id={product.presentationVideoId} title={product.title} />}
          {!!kit.length && (
            <section className="mt-4 rounded-xl border border-areia-200 p-4">
              <h2 className="font-bold">O que vem no kit</h2>
              <ul className="mt-2 space-y-1 text-sm">{kit.map((item, index) => <li key={index}>{item.quantity} × {item.title}</li>)}</ul>
            </section>
          )}
          {!catalogOnly && !external && <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs">
            {[
              { icon: Lock, t: "Compra 100% segura" },
              { icon: RotateCcw, t: "7 dias de garantia" },
              { icon: digital ? Download : Truck, t: digital ? "Acesso imediato" : "Envio com rastreio" },
            ].map(({ icon: I, t }) => (
              <div key={t} className="flex flex-col items-center gap-1.5 rounded-xl bg-white p-3 font-medium text-ink-700 ring-1 ring-areia-200">
                <I className="size-5 text-brand-500" /> {t}
              </div>
            ))}
          </div>}
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{productTypeLabel[product.type]}</Badge>
            {product.badge && <Badge tone={badgeTone(product.badge)}>{product.badge}</Badge>}
          </div>
          <div className="mt-3 flex items-start justify-between gap-3">
            <h1 className="text-3xl font-extrabold leading-tight text-ink-900 sm:text-4xl">{product.title}</h1>
            <FavoriteButton id={product.id} title={product.title} size="md" className="shrink-0" />
          </div>
          <p className="mt-2 text-lg text-ink-500">{product.subtitle}</p>
          {seller && (
            <p className="mt-2 text-sm text-ink-700">
              Vendido por <Link href={`/loja/${seller.slug}`} className="font-semibold text-brand-700 underline">{seller.store_name}</Link>
              <span className="text-ink-500"> · {seller.city}/{seller.state}</span>
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
            <Rating value={product.rating} count={product.reviewsCount} size="md" />
            {!isDemoMode && !external && <RecentPurchases key={product.id} productId={product.id} />}
          </div>

          <div className="mt-6 rounded-2xl border border-areia-200 bg-white p-6 shadow-[var(--shadow-card)]">
            {external ? <>
              <p className="text-xs font-bold uppercase tracking-widest text-brand-700">Oferta de loja parceira</p>
              <p className="mt-2 text-lg font-extrabold">Disponível na {partner}</p>
              {product.priceCents > 0 && <div className="mt-3">
                <PriceTag cents={product.priceCents} className="text-4xl" />
                <p className="mt-1 text-xs text-ink-500">
                  Preço de referência consultado em {new Date(PRICES_CHECKED_AT + "T12:00:00").toLocaleDateString("pt-BR")}. Pode variar na loja.
                </p>
              </div>}
              <p className="mt-2 text-sm text-ink-500">
                Preço, estoque, frete e garantia são definidos pela {partner}. Você finaliza a compra no site dela.
              </p>
              <PartnerLink product={product} size="lg" className="mt-5 w-full" />
              <div className="mt-4 flex gap-2 rounded-xl bg-areia-100 p-3 text-xs text-ink-700">
                <Info className="size-4 shrink-0" aria-hidden />
                <p>A Magazine Cazé pode receber uma comissão por compras feitas a partir deste link, sem custo extra para você.</p>
              </div>
            </> : <>
            {variants.length === 0 && <>
            <Price priceCents={product.priceCents} compareAtCents={product.compareAtCents} size="lg" catalogOnly={catalogOnly} />
            {!catalogOnly && <div className="mt-4 flex items-center gap-3 rounded-xl bg-mandacaru-50 p-3 text-sm text-mandacaru-700">
              <QrCode className="size-5 shrink-0" />
              <span>
                Pagando com Pix você economiza{" "}
                <strong>{formatBRL(product.priceCents - pixPrice(product.priceCents))}</strong> ({store.pixDiscountPercent}% OFF).
              </span>
            </div>}
            </>}
            <div className="mt-5 grid gap-3">
              {product.accessDays && <p className="text-sm font-semibold">Acesso por {product.accessDays} dias após a aprovação do pagamento</p>}
              <ProductPurchase key={product.id} product={{ ...cartProduct(product), stock: product.stock }} variants={variants} companion={companion} paymentsPaused={catalogOnly} />
              {catalogOnly && <div className="space-y-3 rounded-xl bg-areia-100 p-3">
                <p className="text-sm text-ink-700">Pagamentos em ativação. Você já pode montar seu carrinho: ele fica salvo.</p>
                <LaunchNotify source="produto" />
              </div>}
              {!isDemoMode && <WishlistButton key={product.id} productId={product.id} returnPath={"/produto/" + product.slug} />}
            </div>
            {!variants.length && product.stock !== null && product.stock < 30 && (
              <p className="mt-3 text-center text-sm font-semibold text-coral-600">
                Restam apenas {product.stock} unidades!
              </p>
            )}
            {!catalogOnly && product.type === "fisico" && process.env.NEXT_PUBLIC_FREIGHT_MODE !== "melhor-envio" && (
              <div className="mt-4"><ShippingEstimator priceCents={product.priceCents} /></div>
            )}
            </>}
          </div>

          <ul className="mt-6 space-y-2.5">
            {product.highlights.map((h) => (
              <li key={h} className="flex items-start gap-2.5 text-sm text-ink-700">
                <CheckCircle2 className="mt-0.5 size-4.5 shrink-0 text-mandacaru-500" /> {h}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-14 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-2xl border border-areia-200 bg-white p-6 sm:p-8">
          <h2 className="text-xl font-extrabold">Sobre este produto</h2>
          <p className="mt-4 whitespace-pre-line leading-relaxed text-ink-700">{product.description}</p>
        </section>
        <section className="rounded-2xl border border-areia-200 bg-white p-6 sm:p-8">
          <h2 className="text-xl font-extrabold">Ficha técnica</h2>
          <dl className="mt-4 divide-y divide-areia-200 text-sm">
            {Object.entries(product.specs).filter(([field]) => !product.accessDays || field.toLowerCase() !== "acesso").map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5">
                <dt className="text-ink-500">{k}</dt>
                <dd className="text-right font-semibold text-ink-900">{v}</dd>
              </div>
            ))}
          </dl>
          {!external && <div className="mt-6 flex gap-3 rounded-xl bg-brand-50 p-4 text-sm text-brand-800">
            <BadgeCheck className="size-5 shrink-0" />
            <p>
              Garantia incondicional de 7 dias (art. 49 do CDC). Não gostou? Devolvemos 100% do valor.
            </p>
          </div>}
        </section>
      </div>

      {!!product.faq?.length && (
        <section className="mt-10 space-y-3 rounded-2xl border border-areia-200 bg-white p-6">
          <h2 className="text-xl font-extrabold">Perguntas frequentes</h2>
          {product.faq.map(({ question, answer }, index) => (
            <details key={index} className="rounded-lg border border-areia-200 p-4">
              <summary className="cursor-pointer font-semibold">{question}</summary>
              <p className="mt-2 whitespace-pre-wrap text-sm text-ink-700">{answer}</p>
            </details>
          ))}
        </section>
      )}
      {!isDemoMode && !external && (
        <section className="mt-10 space-y-4 rounded-2xl border border-areia-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold">Avaliações</h2>
            <Link prefetch={false} href={"/conta/avaliar/" + product.id} className="text-sm font-semibold underline">Avaliar produto</Link>
          </div>
          {reviews.length === 0 ? <p className="text-sm">Ainda não há avaliações publicadas.</p> : (
            <ul className="divide-y divide-areia-200">
              {reviews.map((review) => (
                <li key={review.id} className="space-y-2 py-4">
                  <Rating value={review.score} />
                  <p className="text-sm font-semibold">Compra verificada · {formatDate(review.created_at)}</p>
                  <p className="whitespace-pre-wrap">{review.body}</p>
                  {review.reply && <p className="whitespace-pre-wrap rounded-lg bg-areia-100 p-3 text-sm"><strong>Resposta da loja</strong><br />{review.reply}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {related.products.length > 0 && (
        <section className="mt-16">
          <SectionTitle title={related.purchaseBased ? "Quem comprou também comprou" : "Produtos relacionados"} />
          <ProductRail products={related.products} />
        </section>
      )}
      <RecentlyViewed current={product.slug} />
    </div>
  );
}
