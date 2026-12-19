import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { ReviewForm } from "@/components/product/review-form";

export default async function ReviewProduct({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/conta/avaliar/" + id.data);
  const db = createAdminClient();
  if (!db) notFound();

  const [product, bought, review] = await Promise.all([
    db.from("products").select("title,slug,active").eq("id", id.data).maybeSingle(),
    db.rpc("is_verified_review_buyer", { p_user: user.id, p_product: id.data }),
    db.from("product_reviews").select("status").eq("user_id", user.id).eq("product_id", id.data).maybeSingle(),
  ]);
  if (!product.data?.active) notFound();

  return (
    <div className="container-page max-w-2xl space-y-5 py-10">
      <Link href={"/produto/" + product.data.slug} className="text-sm font-semibold underline">Voltar ao produto</Link>
      <h1 className="text-2xl font-extrabold">Avaliar {product.data.title}</h1>
      {bought.error || review.error ? <p role="alert">Não foi possível consultar sua avaliação.</p>
        : review.data ? <p role="status">{review.data.status === "pending" ? "Sua avaliação aguarda moderação."
          : review.data.status === "approved" ? "Sua avaliação está publicada." : "Sua avaliação foi rejeitada na moderação."}</p>
        : bought.data ? <ReviewForm product={id.data} /> : <p>Somente clientes com uma compra paga deste produto podem avaliar.</p>}
    </div>
  );
}
