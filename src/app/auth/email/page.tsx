import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { emailLink } from "@/lib/security/email-link";

export const metadata: Metadata = { title: "Confirme seu acesso", robots: { index: false }, referrer: "strict-origin" };
export const dynamic = "force-dynamic";

export default async function ConfirmEmailPage({ searchParams }: {
  searchParams: Promise<{ type?: string; token_hash?: string }>;
}) {
  const parsed = emailLink.safeParse(await searchParams);
  return (
    <div className="container-page max-w-lg space-y-5 py-14">
      <h1 className="text-2xl font-extrabold">Confirme seu acesso</h1>
      {parsed.success ? (
        <form action="/auth/email/confirmar" method="post">
          <input type="hidden" name="type" value={parsed.data.type} />
          <input type="hidden" name="token_hash" value={parsed.data.token_hash} />
          <Button type="submit" variant="buy">
            {parsed.data.type === "recovery" ? "Continuar para redefinir senha" : "Entrar na minha conta"}
          </Button>
        </form>
      ) : (
        <p>Este link é inválido. <Link href="/entrar" className="font-semibold underline">Solicite outro</Link>.</p>
      )}
    </div>
  );
}
