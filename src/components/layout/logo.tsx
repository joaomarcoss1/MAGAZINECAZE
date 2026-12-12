import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/format";

export function LogoMark({ className }: { className?: string }) {
  return (
    <Image src="/marca/caze-monograma.webp" alt="" aria-hidden unoptimized width={56} height={56}
      className={cn("object-contain", className)} />
  );
}

export function Logo({ light = false, className }: { light?: boolean; className?: string }) {
  return (
    <Link prefetch={false} href="/" className={cn("inline-flex items-center gap-2.5 sm:gap-3", className)}>
      <LogoMark className="size-12 shrink-0" />
      <span className="leading-none">
        <span className={cn("block text-[9px] font-semibold uppercase tracking-[0.26em]", light ? "text-caja-200" : "text-brand-700")}>
          Magazine{" "}
        </span>
        <span className={cn("mt-0.5 block font-serif text-[1.8rem] font-semibold tracking-tight", light ? "text-white" : "text-brand-800")}>
          Cazé
        </span>
      </span>
    </Link>
  );
}
