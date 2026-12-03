import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getCourseModules } from "@/lib/courses/content";
import { createAdminClient } from "@/lib/supabase/server";
import { LessonForm, ModuleForm } from "./forms";

export default async function CourseAdmin({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success || (await getCurrentUser())?.role !== "admin") notFound();
  const db = createAdminClient();
  const product = await db?.from("products").select("title").eq("id", id.data).in("type", ["curso", "preparatorio"]).maybeSingle();
  if (!product?.data) notFound();
  const modules = await getCourseModules(id.data, false);

  return (
    <div className="space-y-5">
      <Link href={"/admin/produtos/" + id.data} className="underline">Voltar ao produto</Link>
      <h1 className="text-3xl font-extrabold">Aulas de {product.data.title}</h1>
      <section className="rounded-xl border border-areia-200 p-4">
        <ModuleForm product={id.data} />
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
