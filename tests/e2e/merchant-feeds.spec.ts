import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("feeds anunciam produtos físicos selecionados com preço e estoque públicos", async ({ request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const key = randomUUID().slice(0, 8);
  const base = "feed-" + key;
  const eligible = base + "-produto";
  const draft = base + "-rascunho";
  const future = base + "-futuro";
  const disabled = base + "-desativado";
  const variant = base + "-variacao";
  const slugs = [eligible, draft, future, disabled, variant];
  const photo = url + "/storage/v1/object/public/produtos/teste/" + key + ".png";
  try {
    const created = await db.from("products").insert(slugs.map((slug) => ({
      slug, title: slug === eligible ? "Câmera & tripé" : slug, description: "Produto <físico> para teste.",
      type: "fisico", category_slug: "achadinhos", merchant_enabled: slug !== disabled, merchant_brand: "Marca Um",
      image_url: photo, price_cents: 3900, stock: slug === eligible ? 0 : 2,
      status: slug === draft ? "draft" : "active", publish_at: slug === future ? "2099-01-01T00:00:00Z" : null,
      promo_price_cents: slug === eligible ? 2590 : null, promo_starts_at: slug === eligible ? "2025-01-01T00:00:00Z" : null,
      promo_ends_at: slug === eligible ? "2099-01-01T00:00:00Z" : null,
    }))).select("id,slug");
    expect(created.error).toBeNull();
    expect((await db.from("product_variants").insert({
      product_id: created.data!.find((row) => row.slug === variant)!.id,
      sku: "FEED-" + key, options: { cor: "azul" }, stock: 2, price_cents: 4900,
    })).error).toBeNull();

    const google = await request.get("/feeds/google.xml");
    const meta = await request.get("/feeds/meta.csv");
    expect(google.ok()).toBe(true);
    expect(meta.ok()).toBe(true);
    const xml = await google.text();
    const csv = await meta.text();
    expect(xml).toContain("Câmera &amp; tripé");
    expect(xml).toContain("Produto &lt;físico&gt;");
    expect(xml).toContain("<g:price>25.90 BRL</g:price>");
    expect(xml).toContain("<g:availability>out_of_stock</g:availability>");
    expect(xml).toContain("</channel></rss>");
    expect(csv).toContain('"Câmera & tripé","Produto <físico> para teste.","out of stock","new","25.90 BRL"');
    for (const excluded of [draft, future, disabled, variant]) {
      expect(xml).not.toContain(excluded);
      expect(csv).not.toContain(excluded);
    }
  } finally {
    await db.from("products").delete().in("slug", slugs);
  }
});
