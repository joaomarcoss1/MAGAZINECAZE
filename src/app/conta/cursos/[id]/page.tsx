import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getOrder } from "@/lib/orders/store";
import { bunnyPlayerUrl } from "@/lib/courses/bunny";
import { getCourseModules } from "@/lib/courses/content";
import { createAdminClient } from "@/lib/supabase/server";
import { CompleteLesson, IssueCertificate } from "./complete-form";

export const dynamic = "force-dynamic";

export default async function CoursePage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pedido?: string; aula?: string }>;
}) {
  const product = z.uuid().safeParse((await params).id);
  const query = await searchParams;
  const order = z.uuid().safeParse(query.pedido);
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/conta");
  if (!product.success || !order.success) notFound();

  const db = createAdminClient();
  if (!db) notFound();
  const access = await db.rpc("course_access", { p_user: user.id, p_order: order.data, p_product: product.data });
  if (access.error || !access.data) notFound();

  const [modules, purchase, progress, certificate, settings, period] = await Promise.all([
    getCourseModules(product.data, true),
    getOrder(order.data),
    db.from("course_progress").select("lesson_id").eq("entitlement_id", access.data),
    db.from("course_certificates").select("id").eq("entitlement_id", access.data).maybeSingle(),
    db.from("course_certificate_settings").select("product_id").eq("product_id", product.data).maybeSingle(),
    db.from("entitlements").select("expires_at").eq("id", access.data).maybeSingle(),
  ]);
  if (!modules.length) {
    redirect("/api/download/" + product.data + "?pedido=" + order.data);
  }
  if (progress.error) throw new Error("Não foi possível consultar seu progresso.");
  const lessons = modules.flatMap((module) => module.course_lessons);
  const active = lessons.find((lesson) => lesson.id === query.aula) ?? lessons[0];
  const completed = new Set(progress.data.map(({ lesson_id }) => lesson_id));
  const done = lessons.filter((lesson) => completed.has(lesson.id)).length;
  if (period.error || !period.data) notFound();
  const video = bunnyPlayerUrl(active.video_id, process.env, undefined, period.data.expires_at);
  const title = purchase?.items.find((item) => item.productId === product.data)?.title ?? "Área do aluno";

  return (
    <div className="container-page space-y-5 py-8">
      <Link href="/conta" className="text-sm font-semibold underline">Voltar a Minha conta</Link>
      <h1 className="text-3xl font-extrabold">{title}</h1>
      <p className="text-sm" aria-live="polite">{done} de {lessons.length} aulas concluídas</p>
      {certificate.data ? <a href={"/api/conta/certificados/" + certificate.data.id} className="font-semibold underline">Baixar certificado em PDF</a>
        : settings.data && done === lessons.length && <IssueCertificate order={order.data} product={product.data} />}
      <div className="grid gap-5 lg:grid-cols-[270px_1fr]">
        <nav aria-label="Módulos e aulas" className="space-y-4 rounded-2xl border border-areia-200 bg-white p-4">
          {modules.map((module) => (
            <section key={module.id} className="space-y-1">
              <h2 className="font-bold">{module.title}</h2>
              <ul className="space-y-1">
                {module.course_lessons.map((lesson) => (
                  <li key={lesson.id}>
                    <Link href={"?pedido=" + order.data + "&aula=" + lesson.id}
                      aria-current={active.id === lesson.id ? "page" : undefined}
                      className={active.id === lesson.id ? "block rounded bg-brand-50 p-2 text-sm font-semibold" : "block rounded p-2 text-sm hover:bg-areia-100"}>
                      {lesson.title}{completed.has(lesson.id) && " · Concluída"}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </nav>
        <article className="min-w-0 space-y-4 rounded-2xl border border-areia-200 bg-white p-5">
          <h2 className="text-2xl font-bold">{active.title}</h2>
          {video && <iframe src={video} title={active.title} loading="lazy" referrerPolicy="strict-origin"
            allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen className="aspect-video w-full rounded-lg border-0" />}
          {active.video_id && !video && <p className="text-sm">Vídeo temporariamente indisponível.</p>}
          {active.body && <p className="whitespace-pre-wrap break-words">{active.body}</p>}
          {completed.has(active.id) ? <p className="font-semibold text-mandacaru-700">Aula concluída</p>
            : <CompleteLesson key={active.id} order={order.data} product={product.data} lesson={active.id} />}
        </article>
      </div>
    </div>
  );
}
