import "server-only";
import { createAdminClient } from "@/lib/supabase/server";

export type CourseLesson = { id: string; title: string; position: number; body: string; video_id: string | null; published: boolean };
export type CourseModule = { id: string; title: string; position: number; course_lessons: CourseLesson[] };

export async function getCourseModules(productId: string, publishedOnly: boolean): Promise<CourseModule[]> {
  const db = createAdminClient();
  if (!db) return [];
  let query = db.from("course_modules").select("id,title,position,course_lessons(id,title,position,body,video_id,published)").eq("product_id", productId);
  if (publishedOnly) query = query.eq("course_lessons.published", true);
  const result = await query.order("position").order("id").returns<CourseModule[]>();
  if (result.error) throw new Error("Não foi possível consultar o curso.");
  return result.data
    .filter((module) => !publishedOnly || module.course_lessons.length > 0)
    .map((module) => ({ ...module, course_lessons: module.course_lessons.toSorted((a, b) => a.position - b.position || a.id.localeCompare(b.id)) }));
}
