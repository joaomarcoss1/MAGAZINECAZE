import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { ReviewModerationForm } from "@/components/product/review-form";
import { formatDate } from "@/lib/format";

const limit = 20;

export default async function ProductReviewsAdmin({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pagina?: string }>;
}) {
  if ((await getCurrentUser())?.role !== "admin") notFound();
  const id = z.uuid().safeParse((await params).id);
  const db = createAdminClient();
  if (!id.success || !db) notFound();
  const rawPage = Number((await searchParams).pagina);
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 1000) : 1;
  const start = (page - 1) * limit;

  const [product, reviews] = await Promise.all([
    db.from("products").select("title").eq("id", id.data).maybeSingle(),
    db.from("product_reviews").select("id,score,body,status,reply,created_at", { count: "exact" })
      .eq("product_id", id.data).order("created_at", { ascending: false }).order("id").range(start, start + limit - 1),
  ]);
  if (!product.data) notFound();
  const href = "/admin/avaliacoes/" + id.data + "?pagina=";

  return (
    <div className="space-y-5">
      <Link href={"/admin/produtos/" + id.data} className="text-sm font-semibold underline">Editar produto</Link>
      <h1 className="text-2xl font-extrabold">Avaliações de {product.data.title}</h1>
      {reviews.error && <p role="alert">Não foi possível consultar as avaliações.</p>}
      {reviews.data?.length === 0 && <p>Nenhuma avaliação nesta página.</p>}
      {reviews.data?.map((review) => (
        <article key={review.id} className="rounded-xl border border-areia-200 bg-white p-5">
          <p className="font-semibold">Nota {review.score} de 5 · {formatDate(review.created_at)}</p>
          <p className="mt-2 whitespace-pre-wrap">{review.body}</p>
          <ReviewModerationForm product={id.data} review={review} />
        </article>
      ))}
      <nav aria-label="Páginas de avaliações" className="flex gap-4 text-sm font-semibold">
        {page > 1 && <Link href={href + (page - 1)} className="underline">Anterior</Link>}
        {(reviews.count ?? 0) > start + limit && <Link href={href + (page + 1)} className="underline">Próxima</Link>}
      </nav>
    </div>
  );
}
