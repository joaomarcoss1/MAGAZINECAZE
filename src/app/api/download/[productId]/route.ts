import { isIP } from "node:net";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getProductsByIds } from "@/lib/catalog/repository";
import { getOrder } from "@/lib/orders/store";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { isDemoMode, store } from "@/lib/config";
import { isProduction } from "@/lib/env";
import { prepareWatermark } from "@/lib/digital/watermark-storage";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const uuid = z.guid();
const denied = () => NextResponse.json({ error: "Acesso não autorizado." }, { status: 403, headers });

export async function GET(req: Request, { params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  const orderId = new URL(req.url).searchParams.get("pedido") ?? "";
  const demo = isDemoMode && !isProduction(process.env);
  const db = createAdminClient();

  if (!demo) {
    if (!uuid.safeParse(orderId).success || !uuid.safeParse(productId).success || !db) return denied();
    const session = await createClient();
    const user = session && (await session.auth.getUser()).data.user;
    if (!user) return denied();

    const order = await getOrder(orderId);
    const guestEmail = user.email_confirmed_at && user.confirmation_sent_at && user.email?.toLowerCase();
    if (order?.status !== "paid" ||
      (order.userId ? order.userId !== user.id : !guestEmail || guestEmail !== order.customer.email.toLowerCase()) ||
      !order.items.some((item) => item.productId === productId && item.type !== "fisico")) return denied();

    const [lookup, access] = await Promise.all([
      db.from("products").select("delivery_path").eq("id", productId).maybeSingle(),
      db.from("entitlements").select("expires_at").eq("order_id", orderId).eq("product_id", productId).maybeSingle(),
    ]);
    const { data: product, error: lookupError } = lookup;
    if (access.error) return unavailable(503);
    if (!access.data) return denied();
    const ttl = access.data.expires_at ? Math.min(120, Math.floor((Date.parse(access.data.expires_at) - Date.now()) / 1000)) : 120;
    if (!Number.isFinite(ttl) || ttl < 1) return denied();
    if (lookupError) return unavailable(503);
    if (!product?.delivery_path) return unavailable(404);
    const asset = product.delivery_path as string;
    const remote = /^https?:\/\//i.test(asset);
    let destination: string;
    if (remote) {
      if (!URL.canParse(asset)) return unavailable(404);
      if (/\.pdf$/i.test(new URL(asset).pathname)) return unavailable(503);
      destination = asset;
    } else if (/\.pdf$/i.test(asset)) {
      try {
        const item = order.items.find((line) => line.productId === productId);
        destination = await prepareWatermark(db, order, productId, asset, (item?.slug ?? "arquivo") + ".pdf", ttl);
      } catch {
        return unavailable(503);
      }
    } else {
      const { data, error } = await db.storage.from("digital").createSignedUrl(product.delivery_path, ttl, { download: true });
      if (error || !data) return unavailable(error?.message.toLowerCase().includes("not found") ? 404 : 503);
      destination = data.signedUrl;
    }

    const source = process.env.VERCEL === "1" ? "x-vercel-forwarded-for" : "x-real-ip";
    const ip = req.headers.get(source)?.split(",")[0].trim() ?? "";
    const { data, error } = await db.rpc("record_digital_delivery", {
      p_order: orderId, p_product: productId, p_user: user.id, p_ip: isIP(ip) ? ip : null,
    });
    if (error) return unavailable(503);
    if (data === "limit") return NextResponse.json({ error: "Limite de 10 acessos atingido. Fale com o suporte." }, { status: 429, headers });
    if (data !== "allowed") return denied();
    return NextResponse.redirect(destination, { headers });
  }

  const order = await getOrder(orderId);
  if (order?.status !== "paid" || !order.items.some((item) => item.productId === productId && item.type !== "fisico")) return denied();
  const [product] = await getProductsByIds([productId]);
  if (!product?.deliveryPath) return unavailable(404);
  return new NextResponse(`${store.name}\n\nArquivo de demonstração de "${product.title}".\nPedido ${order.number}.`, {
    headers: { ...headers, "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${product.slug}-demo.txt"` },
  });
}

function unavailable(status: number) {
  return NextResponse.json({ error: "Entrega indisponível." }, { status, headers });
}
