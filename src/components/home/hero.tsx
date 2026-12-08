import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function Hero({ hasCatalog }: { hasCatalog: boolean }) {
  return (
    <section className="container-page pt-5 sm:pt-7">
      <div className="relative isolate flex min-h-[34rem] items-start overflow-hidden rounded-[1.65rem] bg-brand-950 text-white shadow-[0_24px_70px_-35px_rgba(7,21,40,.6)] sm:min-h-[29rem] sm:items-center">
        <div className="absolute inset-x-0 bottom-0 -z-20 h-[53%] sm:inset-0 sm:h-full">
          <Image
            src="/editorial/estudio-atlantico.webp"
            alt=""
            fill
            preload
            sizes="(min-width: 1280px) 1216px, 100vw"
            className="object-cover object-[72%_52%] sm:object-center"
          />
        </div>
        <div className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-b from-brand-950 via-brand-950/90 to-brand-950/10 sm:bg-linear-to-r sm:from-brand-950 sm:via-brand-950/85 sm:via-43% sm:to-transparent" />
        <div className="w-full px-6 pb-48 pt-8 sm:w-3/4 sm:px-12 sm:py-12 lg:w-[55%] lg:px-16 lg:py-16">
          <p className="mb-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-caja-200">
            <span className="h-px w-7 bg-caja-400" aria-hidden />
            Do Nordeste para o Brasil
          </p>
          <h1 className="max-w-[12ch] font-serif text-[2.65rem] font-normal leading-[1.01] tracking-tight min-[380px]:text-5xl sm:text-6xl lg:text-7xl">
            Seu próximo passo <em className="not-italic text-caja-200">começa aqui.</em>
          </h1>
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-brand-100 sm:text-base">
            Uma seleção de livros, tecnologia e materiais para estudar e trabalhar.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link prefetch={false} href={hasCatalog ? "/produtos" : "/selecao"}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-caja-200 px-5 text-sm font-bold text-brand-950 transition hover:bg-caja-300">
              {hasCatalog ? "Explorar catálogo" : "Ver seleção"} <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link prefetch={false} href="/guias"
              className="inline-flex min-h-11 items-center rounded-lg border border-white/25 px-4 text-sm font-semibold text-white transition hover:bg-white/10">
              Guias de estudo
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
