import { savedAddressColumns } from "@/lib/account/addresses";
import { createClient } from "@/lib/supabase/server";
import { customerSchema, addressSchema } from "@/lib/validators";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const db = await createClient();
  if (!db) return Response.json(null, { headers });
  const { data: { user } } = await db.auth.getUser();
  if (!user) return Response.json(null, { headers });
  const [result, saved] = await Promise.all([
    db.from("orders").select("customer,shipping_address")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("customer_addresses").select(savedAddressColumns).order("created_at", { ascending: false }),
  ]);
  if (result.error) return Response.json(null, { headers });
  const customer = customerSchema.safeParse(result.data?.customer);
  const address = addressSchema.safeParse(result.data?.shipping_address);
  return Response.json({
    email: user.email ?? "",
    name: customer.data?.name ?? (typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : ""),
    cpf: customer.data?.cpf ?? "",
    phone: customer.data?.phone ?? "",
    address: address.data ?? null,
    savedAddresses: saved.data ?? [],
  }, { headers });
}
