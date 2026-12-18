"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { canRecoverPassword, clearPasswordRecovery } from "@/lib/security/password-recovery";
import { createClient } from "@/lib/supabase/server";

const passwords = z.object({ password: z.string().min(8).max(72), confirm: z.string() })
  .refine((data) => data.password === data.confirm);

export async function updatePassword(_previous: string, form: FormData) {
  const parsed = passwords.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "Use entre 8 e 72 caracteres e confirme a mesma senha.";

  const supabase = await createClient();
  if (!supabase || !(await canRecoverPassword(supabase))) return "O link expirou. Solicite uma nova redefinição.";
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return "Não foi possível salvar a senha. Escolha outra senha e tente novamente.";
  await clearPasswordRecovery();
  await supabase.auth.signOut({ scope: "global" });
  redirect("/entrar?senha=alterada");
}
