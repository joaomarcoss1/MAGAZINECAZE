import Link from "next/link";
import { ArrowRight, FileSpreadsheet, QrCode } from "lucide-react";
import { store } from "@/lib/config";

export function SidePromos() {
  return (
    <div className="hidden grid-rows-2 gap-4 lg:grid">
      <Link href="/produtos?ordem=mais-vendidos" className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-mandacaru-500 to-mandacaru-700 p-6 text-white shadow-[var(--shadow-card)] transition hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
        <QrCode className="absolute -bottom-4 -right-4 size-32 text-white/15 transition duration-500 group-hover:rotate-12 group-hover:scale-110" />
        <p className="text-xs font-bold uppercase tracking-widest text-mandacaru-100">Pagou, liberou</p>
        <p className="mt-1 font-display text-3xl font-extrabold">{store.pixDiscountPercent}% OFF</p>
        <p className="text-sm text-mandacaru-50">em tudo pagando com Pix</p>
        <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold">Aproveitar <ArrowRight className="size-4 transition group-hover:translate-x-1" /></span>
      </Link>
      <Link href="/produto/planilha-gestao-mei" className="group relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-800 to-brand-950 p-6 text-white shadow-[var(--shadow-card)] transition hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
        <FileSpreadsheet className="absolute -bottom-4 -right-4 size-32 text-white/10 transition duration-500 group-hover:-rotate-12 group-hover:scale-110" />
        <p className="text-xs font-bold uppercase tracking-widest text-caja-300">Para o seu negócio</p>
        <p className="mt-1 font-display text-2xl font-extrabold leading-tight">Kit Gestão MEI pela metade do preço</p>
        <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-caja-300">Ver oferta <ArrowRight className="size-4 transition group-hover:translate-x-1" /></span>
      </Link>
    </div>
  );
}
