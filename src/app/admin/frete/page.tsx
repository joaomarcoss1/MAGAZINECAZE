import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import type { FreeShippingRule } from "@/lib/shipping/free-shipping";
import { createAdminClient } from "@/lib/supabase/server";
import { RuleForm } from "./rule-form";

export default async function FreightAdmin() {
  const user = await getCurrentUser();
  if (!isDemoMode && user?.role !== "admin") notFound();

  const result = user?.role === "admin"
    ? await createAdminClient()?.from("free_shipping_rules").select("id,name,cep_start,cep_end,minimum_cents,enabled")
      .order("name").returns<FreeShippingRule[]>()
    : null;
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Frete grátis</h1>
      <p className="text-sm text-ink-600">Defina faixas de CEP e um subtotal mínimo. Quando o Melhor Envio está ativo, a opção mais barata fica grátis para os pedidos elegíveis. Use 00000000 a 99999999 para cobrir todo o Brasil.</p>
      {result?.error && <p role="alert">Não foi possível carregar as regras de frete.</p>}
      {result?.data && (
        <>
          <RuleForm />
          {result.data.map((rule) => <RuleForm key={rule.id} rule={rule} />)}
        </>
      )}
    </div>
  );
}
