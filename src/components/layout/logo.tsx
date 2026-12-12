import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/format";

export function LogoMark({ className }: { className?: string }) {
  return (
    <Image src="/marca/caze-simbolo.webp" alt="" aria-hidden width={56} height={56}
      className={cn("object-contain", className)} />
  );
}

export function Logo({ light = false, className }: { light?: boolean; className?: string }) {
  return (
    <Link prefetch={false} href="/" className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="size-11 shrink-0" />
      <span className="leading-none">
        <span className={cn("block text-[11px] font-semibold uppercase tracking-[0.2em]", light ? "text-caja-200" : "text-brand-700")}>
          Magazine{" "}
        </span>
        <span className={cn("block font-serif text-[1.75rem] font-semibold tracking-tight", light ? "text-white" : "text-brand-800")}>
          Cazé
        </span>
      </span>
    </Link>
  );
}
