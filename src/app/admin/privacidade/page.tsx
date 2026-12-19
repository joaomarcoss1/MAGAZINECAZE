import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import { formatDate } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/server";
import { PrivacyReviewForm } from "./form";

export default async function PrivacyAdmin() {
  const user = await getCurrentUser();
  if (!isDemoMode && user?.role !== "admin") notFound();
  const db = user?.role === "admin" ? createAdminClient() : null;
  const result = await db?.from("privacy_requests").select("id,contact_email,status,created_at")
    .in("status", ["requested", "processing"]).order("created_at");
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Solicitações de privacidade</h1>
      {result?.error && <p role="alert">Não foi possível carregar as solicitações.</p>}
      {result?.data?.length === 0 && <p>Nenhuma solicitação aberta.</p>}
      {result?.data?.map((request) => (
        <section key={request.id} className="space-y-3 rounded-xl border border-areia-200 p-4">
          <p className="break-all font-semibold">{request.contact_email}</p>
          <p className="break-all text-sm">Protocolo {request.id} · {formatDate(request.created_at)}</p>
          {request.status === "processing" && <p>Exclusão em processamento.</p>}
          {process.env.PRIVACY_ACCOUNT_DELETION_ENABLED === "1" ? <PrivacyReviewForm id={request.id} /> :
            <p className="text-sm">Exclusão desativada neste ambiente.</p>}
        </section>
      ))}
    </div>
  );
}
