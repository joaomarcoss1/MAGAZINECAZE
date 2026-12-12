import type { Metadata } from "next";
import Link from "next/link";
import { guideEntries } from "@/lib/catalog/guides";

export const metadata: Metadata = {
  title: "Guias de estudo",
  description: "Guias do Magazine Cazé para organizar os estudos para o ENEM e concursos públicos.",
  alternates: { canonical: "/guias" },
};

export default function GuidesPage() {
  return (
    <div className="container-page space-y-6 py-10">
      <h1 className="text-4xl font-extrabold">Guias de estudo</h1>
      <ul className="grid gap-4 sm:grid-cols-2">
        {guideEntries.map((guide) => (
          <li key={guide.slug} className="rounded-2xl border border-areia-200 bg-white">
            <Link href={"/guias/" + guide.slug} className="block space-y-2 rounded-2xl p-6 hover:bg-brand-50">
              <h2 className="text-xl font-extrabold text-brand-800">{guide.title}</h2>
              <p className="text-ink-700">{guide.description}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
