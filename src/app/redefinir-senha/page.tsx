import type { Metadata } from "next";
import Link from "next/link";
import { canRecoverPassword } from "@/lib/security/password-recovery";
import { createClient } from "@/lib/supabase/server";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "Redefinir senha", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPage() {
  const supabase = await createClient();
  const allowed = supabase && await canRecoverPassword(supabase);
  return (
    <div className="container-page max-w-lg space-y-5 py-14">
      <h1 className="text-2xl font-extrabold">Redefinir senha</h1>
      {allowed ? <PasswordForm /> : <p>Solicite um novo link em <Link className="font-semibold underline" href="/entrar">Entrar</Link>.</p>}
    </div>
  );
}
