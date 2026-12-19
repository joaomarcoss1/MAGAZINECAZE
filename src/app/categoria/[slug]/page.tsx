import type { Metadata } from "next";
import Link from "next/link";
import { categoryEditorial, guideEntries } from "@/lib/catalog/guides";
import { listingSeo } from "@/lib/catalog/seo";
import { notFound } from "next/navigation";
import { getCategories, getCategory } from "@/lib/catalog/repository";
import { CatalogView, type CatalogParams } from "@/components/product/catalog-view";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<CatalogParams> };

export async function generateStaticParams() {
  return (await getCategories()).map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const c = await getCategory((await params).slug);
  if (!c) return {};
  const path = "/categoria/" + encodeURIComponent(c.slug);
  return {
    title: c.name, description: c.description, openGraph: { title: c.name, description: c.description, url: path },
    ...listingSeo(path, await searchParams),
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category) notFound();
  const sp = await searchParams;
  const editorial = Object.hasOwn(categoryEditorial, slug) ? categoryEditorial[slug] : undefined;
  const guide = guideEntries.find((entry) => entry.category === slug);
  return (
    <>
      <CatalogView params={{ ...sp, categoria: slug }} basePath={`/categoria/${slug}`} title={category.name} description={category.description} />
      {editorial && (
        <section className="container-page pb-10">
          <div className="space-y-3 rounded-2xl border border-areia-200 bg-white p-6">
            <h2 className="text-xl font-extrabold">{editorial.title}</h2>
            <p className="max-w-3xl leading-relaxed text-ink-700">{editorial.text}</p>
            {guide && <Link className="inline-block font-semibold text-brand-700 underline" href={"/guias/" + guide.slug}>{guide.title}</Link>}
          </div>
        </section>
      )}
    </>
  );
}
