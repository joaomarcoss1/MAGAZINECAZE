import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { rowToProduct } from "@/lib/catalog/repository";
import { productTypeLabel, type ProductImage } from "@/lib/catalog/types";
import { createAdminClient } from "@/lib/supabase/server";
import { ProductGallery } from "@/components/product/product-gallery";
import { Price } from "@/components/ui/price";
import { formatBRL } from "@/lib/format";

export default async function ProductPreview({ params }: { params: Promise<{ id: string }> }) {
  if (!canAccessArea(await getCurrentUser(), "catalogo")) notFound();
  const { id } = await params;
  const db = createAdminClient();
  if (!db || !z.uuid().safeParse(id).success) notFound();
  const [row, images, variants] = await Promise.all([
    db.from("products").select("*").eq("id", id).maybeSingle(),
    db.from("product_images").select("url,alt,position").eq("product_id", id).order("position").returns<ProductImage[]>(),
    db.from("product_variants").select("id,options,price_cents").eq("product_id", id).order("sku"),
  ]);
  if (!row.data) notFound();
  if (images.error || variants.error) throw new Error("Falha ao carregar a prévia do produto.");
  const product = rowToProduct(row.data);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">Prévia administrativa</h1>
        <Link href={"/admin/produtos/" + id} className="font-semibold text-brand-700 underline">Voltar à edição</Link>
      </header>
      <div className="grid gap-6 lg:grid-cols-2">
        <ProductGallery product={{ title: product.title, type: product.type, coverTheme: product.coverTheme, coverIcon: product.coverIcon, imageUrl: product.imageUrl }} images={images.data} />
        <section className="space-y-3">
          <p className="text-sm font-semibold">{productTypeLabel[product.type]}</p>
          <h2 className="text-3xl font-extrabold">{product.title}</h2>
          {product.subtitle && <p>{product.subtitle}</p>}
          <Price priceCents={product.priceCents} compareAtCents={product.compareAtCents} size="lg" />
          {variants.data.length > 0 && (
            <ul aria-label="Opções" className="space-y-1">
              {variants.data.map((variant) => (
                <li key={variant.id}>{Object.values(variant.options).join(" / ")} · {formatBRL(variant.price_cents)}</li>
              ))}
            </ul>
          )}
        </section>
      </div>
      {product.highlights.length > 0 && (
        <ul className="list-disc space-y-1 pl-5">{product.highlights.map((item, index) => <li key={index}>{item}</li>)}</ul>
      )}
      {product.description && <p className="whitespace-pre-line">{product.description}</p>}
      <dl className="space-y-2">
        {Object.entries(product.specs).map(([label, value]) => <div key={label}><dt className="font-semibold">{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {product.faq?.map(({ question, answer }) => (
        <details key={question} className="rounded-lg border border-areia-200 bg-white p-4">
          <summary className="font-semibold">{question}</summary>
          <p className="mt-2 whitespace-pre-line">{answer}</p>
        </details>
      ))}
    </div>
  );
}
