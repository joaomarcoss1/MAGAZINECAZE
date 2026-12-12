import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { canAccessArea, getCurrentUser } from "@/lib/auth";
import { getCourseModules } from "@/lib/courses/content";
import { createAdminClient } from "@/lib/supabase/server";
import { CertificateSettingsForm, LessonForm, ModuleForm } from "./forms";

export default async function CourseAdmin({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success || !canAccessArea(await getCurrentUser(), "catalogo")) notFound();
  const db = createAdminClient();
  const product = await db?.from("products").select("title").eq("id", id.data).in("type", ["curso", "preparatorio"]).maybeSingle();
  if (!product?.data) notFound();
  const [modules, settings] = await Promise.all([
    getCourseModules(id.data, false),
    db?.from("course_certificate_settings").select("issuer,workload_hours").eq("product_id", id.data).maybeSingle(),
  ]);

  return (
    <div className="space-y-5">
      <Link href={"/admin/produtos/" + id.data} className="underline">Voltar ao produto</Link>
      <h1 className="text-3xl font-extrabold">Aulas de {product.data.title}</h1>
      <section className="rounded-xl border border-areia-200 p-4">
        <ModuleForm product={id.data} />
      </section>
      <section className="space-y-3 rounded-xl border border-areia-200 p-4">
        <h2 className="text-xl font-bold">Certificado de conclusão</h2>
        {settings?.error ? <p role="alert">Não foi possível consultar o certificado.</p> :
          <CertificateSettingsForm product={id.data} settings={settings?.data} />}
      </section>
      {modules.map((module) => (
        <section key={module.id} className="space-y-4 rounded-xl border border-areia-200 p-4">
          <h2 className="text-xl font-bold">{module.title}</h2>
          <ModuleForm product={id.data} module={module} />
          {module.course_lessons.map((lesson) => (
            <details key={lesson.id} className="space-y-2">
              <summary className="cursor-pointer font-semibold">{lesson.title}{lesson.published ? "" : " · Rascunho"}</summary>
              <LessonForm product={id.data} moduleId={module.id} lesson={lesson} />
            </details>
          ))}
          <details className="space-y-2">
            <summary className="cursor-pointer font-semibold">Nova aula</summary>
            <LessonForm product={id.data} moduleId={module.id} />
          </details>
        </section>
      ))}
    </div>
  );
}
