import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Lembretes do carrinho", robots: { index: false }, referrer: "no-referrer" };

export default async function UnsubscribePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (token !== "cancelados" && !z.uuid().safeParse(token).success) notFound();

  return (
    <div className="container-page max-w-xl space-y-5 py-12">
      <h1 className="text-2xl font-extrabold">Lembretes do carrinho</h1>
      {token === "cancelados" ? (
        <p>Preferência atualizada. Você pode conferir seus lembretes em <Link href="/conta/dados" className="underline">Meus dados</Link>.</p>
      ) : (
        <form action={"/api/lembretes/cancelar/" + token} method="post" className="space-y-4">
          <p>Confirme para cancelar os lembretes por e-mail de compras em aberto.</p>
          <Button type="submit" name="confirm" value="yes">Cancelar lembretes por e-mail</Button>
        </form>
      )}
    </div>
  );
}
