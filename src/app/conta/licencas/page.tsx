import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Minhas licenças", robots: { index: false } };
export const dynamic = "force-dynamic";

type SoftwareLicense = {
  order_number: string;
  product_title: string;
  license_key: string;
  device_limit: number;
  devices_used: number;
  expires_at: string | null;
};

export default async function LicensesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/entrar?next=/conta/licencas");
  const result = await createAdminClient()?.rpc("customer_software_licenses", { p_user: user.id });
  const licenses = (result?.data ?? []) as SoftwareLicense[];

  return (
    <div className="container-page space-y-6 py-10">
      <Link href="/conta" className="text-sm font-semibold underline">Minha conta</Link>
      <h1 className="text-3xl font-extrabold">Minhas licenças</h1>
      {!result || result.error ? <p>Não foi possível carregar suas licenças. Tente novamente.</p>
        : licenses.length === 0 ? <p>Suas licenças ativas aparecerão aqui após o pagamento.</p>
        : <ul className="grid gap-4 lg:grid-cols-2">
          {licenses.map((license) => (
            <li key={license.license_key} className="min-w-0 space-y-2 rounded-2xl border border-areia-200 bg-white p-5">
              <h2 className="font-bold">{license.product_title}</h2>
              <p className="text-sm">Pedido {license.order_number}</p>
              <p className="text-sm">{license.devices_used} de {license.device_limit} dispositivos ativados</p>
              {license.expires_at && <p className="text-sm">Válida até {formatDate(license.expires_at)}</p>}
              <details>
                <summary className="cursor-pointer text-sm font-semibold underline">Mostrar chave</summary>
                <code className="mt-2 block break-all rounded-lg bg-areia-100 p-2 text-sm">{license.license_key}</code>
              </details>
            </li>
          ))}
        </ul>}
    </div>
  );
}
