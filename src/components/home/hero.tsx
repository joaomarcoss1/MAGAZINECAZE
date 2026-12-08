import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function Hero({ hasCatalog }: { hasCatalog: boolean }) {
  return (
    <section className="container-page pt-5 sm:pt-8">
      <div className="relative isolate grid overflow-hidden rounded-[1.75rem] bg-brand-950 text-white lg:min-h-[31rem] lg:grid-cols-[1fr_0.9fr]">
        <div className="relative z-10 flex flex-col items-start justify-center px-7 pb-9 pt-10 sm:px-12 lg:py-16">
          <p className="border-l border-caja-300 pl-3 text-xs font-semibold uppercase tracking-[0.18em] text-caja-200">
            Do Nordeste para o Brasil
          </p>
          <h1 className="mt-6 max-w-[13ch] font-serif text-[2.85rem] font-normal leading-[1.03] tracking-tight sm:text-6xl">
            Seu próximo passo começa aqui.
          </h1>
          <p className="mt-5 max-w-sm text-base leading-relaxed text-brand-100">
            Cursos, livros e ferramentas para estudar, trabalhar e desenvolver novas habilidades.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-4">
            <Link
              prefetch={false}
              href={hasCatalog ? "/produtos" : "#selecao"}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-caja-200 px-5 text-sm font-semibold text-brand-950 hover:bg-caja-300"
            >
              {hasCatalog ? "Explorar catálogo" : "Ver seleção"} <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link prefetch={false} href="/guias" className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-white hover:bg-white/10">
              Guias de estudo
            </Link>
          </div>
        </div>
        <div className="relative min-h-52 lg:min-h-full">
          <Image
            src="/editorial/livros-e-estudo.webp"
            alt=""
            fill
            preload
            sizes="(min-width: 1280px) 576px, (min-width: 1024px) 46vw, 100vw"
            className="object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-0 bg-linear-to-b from-brand-950/35 via-transparent to-transparent lg:bg-linear-to-r lg:from-brand-950/45" />
        </div>
      </div>
    </section>
  );
}
