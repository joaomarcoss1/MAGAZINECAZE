"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function completeLesson(order: string, product: string, lesson: string, _state: { message?: string }): Promise<{ message?: string }> {
  void _state;
  const user = await getCurrentUser();
  if (!user || !z.tuple([z.uuid(), z.uuid(), z.uuid()]).safeParse([order, product, lesson]).success) {
    return { message: "O acesso à aula está indisponível." };
  }
  const db = createAdminClient();
  const result = await db?.rpc("complete_course_lesson", { p_user: user.id, p_order: order, p_product: product, p_lesson: lesson });
  if (!result?.data) return { message: "Não foi possível registrar a conclusão." };
  revalidatePath("/conta/cursos/" + product);
  return { message: "Aula concluída." };
}
