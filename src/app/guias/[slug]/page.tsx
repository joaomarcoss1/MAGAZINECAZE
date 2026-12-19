import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getGuide, guideEntries } from "@/lib/catalog/guides";
import { isEditorialOnly } from "@/lib/env";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return guideEntries.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) return {};
  const path = "/guias/" + slug;
  return { title: guide.title, description: guide.description, alternates: { canonical: path },
    openGraph: { type: "article", title: guide.title, description: guide.description, url: path } };
}

export default async function GuidePage({ params }: Props) {
  const guide = getGuide((await params).slug);
  if (!guide) notFound();
  const editorialOnly = isEditorialOnly(process.env);
  return (
    <article className="container-page mx-auto max-w-3xl space-y-7 py-10">
      <Link href="/guias" className="text-sm font-semibold text-brand-700 underline">Guias de estudo</Link>
      <header className="space-y-3">
        <h1 className="text-4xl font-extrabold leading-tight">{guide.title}</h1>
        <p className="text-lg text-ink-700">{guide.description}</p>
      </header>
      {guide.sections.map((section) => (
        <section key={section.heading} className="space-y-3">
          <h2 className="text-2xl font-extrabold">{section.heading}</h2>
          {section.paragraphs.map((paragraph) => <p className="leading-relaxed text-ink-700" key={paragraph}>{paragraph}</p>)}
        </section>
      ))}
      <p><a className="font-semibold text-brand-700 underline" href={guide.source.href}>{guide.source.name}</a></p>
      <Link href={editorialOnly ? "/selecao?categoria=estudos" : "/categoria/" + guide.category} className="inline-block rounded-xl bg-brand-700 px-4 py-2 font-semibold text-white">
        {editorialOnly ? "Ferramentas para estudar" : guide.categoryName}
      </Link>
    </article>
  );
}
