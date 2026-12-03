import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { store } from "@/lib/config";
import { createAdminClient } from "@/lib/supabase/server";
import { Field } from "@/components/ui/input";

export const metadata: Metadata = { title: "Minhas indicações", robots: { index: false } };

export default async function MyReferrals() {
  const user = await getCurrentUser();
  if (!user) notFound();
  const ref = await createAdminClient()?.from("affiliates").select("code").eq("user_id", user.id).eq("active", true).maybeSingle();
  if (!ref?.data) notFound();
  const href = new URL("/produtos", store.url);
  href.searchParams.set("ref", ref.data.code);

  return (
    <div className="container-page max-w-2xl space-y-5 py-10">
      <Link href="/conta" className="text-sm font-semibold underline">Minha conta</Link>
      <h1 className="text-3xl font-extrabold">Minhas indicações</h1>
      <Field label="Link de indicação" readOnly value={href.href} />
      <p className="text-sm">A indicação pode ser atribuída por até 30 dias quando o visitante aceita cookies de marketing.</p>
    </div>
  );
}
