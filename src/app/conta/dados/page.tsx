import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { store } from "@/lib/config";
import { createAdminClient } from "@/lib/supabase/server";
import { CartReminderForm, CartWhatsAppForm } from "./cart-reminder-form";
import { DeletionForm } from "./form";

export default async function AccountData() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/conta/dados");
  const db = createAdminClient();
  const [result, preference, previousPhone] = await Promise.all([
    db?.from("privacy_requests").select("id,status").eq("user_id", user.id).maybeSingle(),
    db?.from("cart_recovery_preferences").select("email_enabled,email,whatsapp_enabled,whatsapp_phone").eq("user_id", user.id).maybeSingle(),
    db?.rpc("cart_recovery_previous_phone", { p_user: user.id }),
  ]);
  const reminderEnabled = Boolean(preference?.data?.email_enabled && preference.data.email === user.email.toLowerCase());
  const whatsappEnabled = Boolean(preference?.data?.whatsapp_enabled);
  const showEmail = process.env.CART_RECOVERY_EMAIL_ENABLED === "1" || reminderEnabled;
  const showWhatsApp = process.env.CART_RECOVERY_WHATSAPP_ENABLED === "1" || whatsappEnabled;
  const phone = typeof previousPhone?.data === "string" ? previousPhone.data : undefined;
  return (
    <div className="container-page max-w-3xl space-y-5 py-10">
      <Link href="/conta" className="underline">Voltar a Minha conta</Link>
      <h1 className="text-3xl font-extrabold">Meus dados</h1>
      <section className="space-y-3 rounded-2xl border border-areia-200 bg-white p-5">
        <h2 className="text-xl font-bold">Exportar dados da conta</h2>
        <p>Baixe seus dados de cadastro, pedidos, carrinho e preferências registradas em JSON.</p>
        <a href="/api/conta/dados" className="inline-block font-semibold underline">Baixar meus dados</a>
      </section>
      {(showEmail || showWhatsApp) && (
        <section className="space-y-3 rounded-2xl border border-areia-200 bg-white p-5">
          <h2 className="text-xl font-bold">Lembretes do carrinho</h2>
          {preference?.error ? <p role="alert">Não foi possível consultar os lembretes.</p> : (
            <div className="space-y-5">
              {showEmail && <CartReminderForm enabled={reminderEnabled} />}
              {showWhatsApp && <CartWhatsAppForm enabled={whatsappEnabled && preference?.data?.whatsapp_phone === phone} removable={whatsappEnabled} lastDigits={phone?.slice(-4)} />}
            </div>
          )}
        </section>
      )}
      {user.role === "customer" && <section className="space-y-3 rounded-2xl border border-areia-200 bg-white p-5">
        <h2 className="text-xl font-bold">Excluir conta</h2>
        <p>Após a análise, a exclusão encerra o acesso à conta e aos produtos digitais. Registros exigidos para fins legais podem ser conservados.</p>
        {result?.error ? <p role="alert">Não foi possível consultar a solicitação.</p> :
          result?.data ? (
            <div className="space-y-1">
              <p>{result.data.status === "requested" ? "Sua solicitação está em análise." : "Sua solicitação está em processamento."}</p>
              <p className="break-all text-sm">Protocolo {result.data.id}</p>
            </div>
          ) : <DeletionForm />}
      </section>}
      <a href={"mailto:" + (store.privacyEmail ?? store.supportEmail)} className="font-semibold underline">Falar sobre meus dados</a>
    </div>
  );
}
