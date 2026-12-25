import Link from "next/link";
import { Lock, ShieldCheck } from "lucide-react";
import { store } from "@/lib/config";
import { isCatalogOnly, isEditorialOnly } from "@/lib/env";
import { getCategories } from "@/lib/catalog/repository";
import { Logo } from "./logo";
import { CookiePreferences } from "./cookie-preferences";

const groups = [
  {
    title: "Institucional",
    links: [
      { href: "/ajuda/sobre", label: "Sobre a Cazé" },
      { href: "/ajuda/termos", label: "Termos de uso" },
      { href: "/ajuda/privacidade", label: "Privacidade (LGPD)" },
      { href: "/vender", label: "Venda na Cazé" },
    ],
  },
  {
    title: "Ajuda",
    links: [
      { href: "/ajuda/trocas-e-reembolso", label: "Trocas e reembolso" },
      { href: "/ajuda/entrega-digital", label: "Como recebo meu produto?" },
      { href: "/conta", label: "Meus pedidos" },
      { href: "/ajuda", label: "Central de ajuda" },
      { href: "/guias", label: "Guias de estudo" },
    ],
  },
];

export async function Footer() {
  const editorialOnly = isEditorialOnly(process.env);
  const categories = editorialOnly ? [] : await getCategories();
  const links = categories.slice(0, 4).map(({ slug, name }) => ({ href: "/categoria/" + slug, label: name }));
  const catalogOnly = isCatalogOnly(process.env);
  const externalOnly = catalogOnly && categories.length === 0;
  const catalogLink = externalOnly
    ? { href: "/selecao", label: "Seleção da vitrine" }
    : { href: "/produtos", label: "Todos os produtos" };
  const footerGroups = editorialOnly ? [
    { title: "Magazine Cazé", links: [{ href: "/ajuda", label: "Sobre a vitrine" }] },
    { title: "Estudos", links: [{ href: "/guias", label: "Guias de estudo" }, { href: "/guias#veritas", label: "Veritas" }] },
  ] : groups.map((group) => group.title === "Ajuda" && externalOnly
    ? { ...group, links: group.links.filter(({ href }) => href === "/ajuda" || href === "/guias") }
    : group);
  return (
    <footer className="mt-16 border-t border-caja-300/45 bg-brand-950 text-brand-100">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="space-y-4">
          <Logo light />
          <p className="max-w-xs text-sm text-brand-200">{store.tagline}.</p>
          {!catalogOnly && <div className="flex flex-wrap gap-2 text-xs">
            {["Pix", "Cartão de crédito"].map((m) => (
              <span key={m} className="rounded-md bg-white/10 px-2 py-1 font-semibold text-white">
                {m}
              </span>
            ))}
          </div>}
        </div>
        {[...footerGroups, { title: "Catálogo", links: [catalogLink, ...links] }].map((g) => (
          <div key={g.title}>
            <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-white">{g.title}</h3>
            <ul className="space-y-2.5 text-sm">
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link prefetch={false} href={l.href} className="text-brand-200 transition hover:text-caja-300">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-3 py-6 text-xs text-brand-300 md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} {store.name}
            {store.legalName && <span className="mt-1 block">{store.legalName}{store.cnpj && " · CNPJ " + store.cnpj}</span>}
            {store.legalAddress && <span className="block">{store.legalAddress}</span>}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            {!editorialOnly && <CookiePreferences />}
            <span className="flex items-center gap-1.5">
              <Lock className="size-3.5" /> Site seguro (SSL)
            </span>
            {!catalogOnly && <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5" /> 7 dias de garantia
            </span>}
          </div>
        </div>
      </div>
    </footer>
  );
}
