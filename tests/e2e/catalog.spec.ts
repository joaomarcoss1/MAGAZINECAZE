import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

test("busca em português pagina resultados e carrega mais no celular", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const rows = Array.from({ length: 30 }, (_, n) => ({
    slug: `fixture-busca-${n}`, title: `Administração pública ${n}`,
    type: "ebook", category_slug: "ebooks", price_cents: 1000,
  }));
  const inserted = await db.from("products").insert(rows);
  expect(inserted.error).toBeNull();
  try {
    const suggestions = await (await page.request.get("/api/catalogo/sugestoes?q=adm")).json();
    expect(suggestions.some((suggestion: { title: string }) => suggestion.title.startsWith("Administração pública"))).toBe(true);
    await page.goto("/produtos?q=administracao+publica&tipo=ebook&ate=1000&ordem=menor-preco");
    await page.getByRole("button", { name: "Só necessários" }).click();
    await expect(page.getByText("30 produtos", { exact: true })).toBeVisible();
    const cards = page.locator("article");
    await expect(cards).toHaveCount(24);
    const firstPage = await cards.locator("h3").allTextContents();
    await page.getByRole("link", { name: "Próxima" }).click();
    await expect(page).toHaveURL(/pagina=2/);
    await expect(cards).toHaveCount(6);
    expect((await cards.locator("h3").allTextContents()).every((title) => !firstPage.includes(title))).toBe(true);
    await page.getByLabel("Ordenar por").selectOption("maior-preco");
    await expect(cards).toHaveCount(24);
    await expect(page).not.toHaveURL(/pagina=/);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Carregar mais" }).click();
    await expect(cards).toHaveCount(30);
    expect(new Set(await cards.locator("h3").allTextContents()).size).toBe(30);
    await expect(page.getByRole("button", { name: "Carregar mais" })).toHaveCount(0);
    await cards.last().getByRole("button", { name: "Adicionar ao carrinho" }).click();
    await expect(page.getByRole("link", { name: "Carrinho com 1 item" })).toBeVisible();
  } finally {
    const removed = await db.from("products").delete().in("slug", rows.map((row) => row.slug));
    expect(removed.error).toBeNull();
  }
});

test("categorias, atributos e publicação governam a vitrine", async ({ page }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  test.skip(!url, "Exige Supabase local");
  const db = createClient(url!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const parent = "fixture-parent";
  const child = "fixture-child";
  const categories = await db.from("categories").insert([
    { slug: parent, name: "Coleção de teste" },
    { slug: child, name: "Subcoleção de teste", parent_slug: parent },
  ]);
  expect(categories.error).toBeNull();
  const rows = [
    { slug: "fixture-facet-visible", title: "Material Linux", stock: null },
    { slug: "fixture-facet-other", title: "Material Windows" },
    { slug: "fixture-facet-draft", title: "Rascunho oculto", status: "draft" },
    { slug: "fixture-facet-future", title: "Agendado oculto", publish_at: "2099-01-01T00:00:00Z" },
  ];
  try {
    const inserted = await db.from("products").insert(rows.map((row) => ({
      status: "active", stock: null, publish_at: null, ...row, category_slug: child, type: "ebook", price_cents: 4900,
      delivery_path: "privado/fixture.pdf", seo_title: "Título SEO de teste",
    }))).select("id,slug");
    expect(inserted.error).toBeNull();
    const visible = inserted.data!.find((row) => row.slug === rows[0].slug)!;
    const hidden = inserted.data!.find((row) => row.slug === rows[2].slug)!;
    expect((await db.from("product_attributes").insert([
      { product_id: visible.id, name: "Sistema", value: "Linux" },
      { product_id: hidden.id, name: "Sistema", value: "Invisível" },
    ])).error).toBeNull();
    expect((await db.from("product_variants").insert({
      product_id: visible.id, sku: "fixture-sku", options: { cor: "azul" }, price_cents: 4900,
    })).error).toBeNull();
    expect((await db.from("product_images").insert({
      product_id: visible.id, url: "https://example.com/capa.png", alt: "Capa",
    })).error).toBeNull();

    await page.goto(`/categoria/${parent}`);
    await expect(page.locator("article")).toHaveCount(2);
    await expect(page.getByRole("link", { name: "E-book (2)", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: /Invisível/ })).toHaveCount(0);
    await page.getByRole("link", { name: "Sistema: Linux (1)" }).click();
    await expect(page.locator("article")).toHaveCount(1);
    await expect(page.getByRole("heading", { name: "Material Linux" })).toBeVisible();
    await page.goto(`/produto/${visible.slug}`);
    await expect(page).toHaveTitle(/Título SEO de teste/);
  } finally {
    await db.from("products").delete().in("slug", rows.map((row) => row.slug));
    await db.from("categories").delete().in("slug", [parent, child]);
  }
});

test("home divulga o catálogo sem números e depoimentos de exemplo", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Ofertas em destaque" })).toBeVisible();
  const selection = page.getByRole("region", { name: "Seleção para estudar e trabalhar" });
  await expect(selection.getByRole("listitem")).toHaveCount(12);
  await expect(selection.getByRole("link", { name: /Ver todos os \d+ produtos/ })).toHaveAttribute("href", "/selecao");
  const webcam = selection.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Logitech C270", exact: true }) });
  await expect(webcam).toBeVisible();
  await expect(webcam.getByRole("link", { name: "Ver no site da Logitech" })).toHaveAttribute("href", /^https:\/\/www\.logitech\.com\//);
  await expect(page.getByText(/45 mil\+|4,8\/5|Quem comprou, aprovou|até 50% OFF/i)).toHaveCount(0);
});

test("a seleção editorial responde à busca e aos departamentos", async ({ page }) => {
  // Com catálogo próprio, a home é larga; a lateral de departamentos vive na seleção.
  await page.goto("/selecao");
  await page.getByRole("navigation", { name: "Explore por departamento" }).getByRole("link", { name: /Informática/ }).click();
  await expect(page.getByRole("heading", { name: "Logitech C270" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "JBL Tune 520BT" })).toHaveCount(0);

  await page.getByRole("navigation", { name: "Departamentos da seleção" }).getByRole("link", { name: "Todos" }).click();
  await expect(page.getByRole("link", { name: "Todos", exact: true })).toHaveAttribute("aria-current", "page");
  const search = page.getByRole("search", { name: "Filtrar seleção" });
  await search.getByRole("searchbox").fill("audio");
  await search.getByRole("button", { name: "Buscar" }).click();
  await expect(page.getByRole("heading", { name: "JBL Tune 520BT" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Logitech C270" })).toHaveCount(0);

  await search.getByRole("searchbox").fill("produto inexistente");
  await search.getByRole("button", { name: "Buscar" }).click();
  await expect(page.getByRole("heading", { name: "Nenhum produto encontrado" })).toBeVisible();
  await page.getByRole("link", { name: "Ver toda a seleção" }).click();
  await expect(page.getByRole("heading", { name: "Casio fx-82MS-2" })).toBeVisible();
  await page.getByRole("navigation", { name: "Departamentos da seleção" }).getByRole("link", { name: "Livros" }).click();
  const books = page.getByRole("region", { name: "Resultados da seleção" });
  await expect(books.getByRole("listitem")).toHaveCount(15);
  await expect(books.getByRole("heading", { name: "Essencialismo" })).toBeVisible();
});

test("a vitrine respeita a preferência por movimento reduzido", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  // Com movimento reduzido o banner não gira sozinho e não anima.
  const carousel = page.getByRole("region", { name: "Ofertas em destaque" });
  await expect(carousel.getByRole("button", { name: "Retomar rotação" })).toBeVisible();
  const title = carousel.locator(".deal-slide > div").first();
  await expect(title).toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(title).toHaveCSS("animation-name", "deal-in");

  await page.goto("/selecao?categoria=audio");
  const results = page.getByRole("region", { name: "Resultados da seleção" });
  await expect(results).toHaveCSS("animation-name", "storefront-rise");
  await expect(results.getByText("5 produtos", { exact: true })).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(results).toHaveCSS("animation-name", "none");
});

test("a vitrine destaca a coleção, a conta e o carrinho", async ({ page }) => {
  await page.goto("/selecao");
  const departments = page.getByRole("navigation", { name: "Explore por departamento" });
  await expect(departments.getByRole("link")).toHaveCount(4);
  await page.goto("/");
  const actions = page.getByRole("navigation", { name: "Conta e carrinho" });
  await expect(actions.getByRole("link", { name: "Minha conta" })).toBeVisible();
  await expect(actions.getByRole("link", { name: /Carrinho com/ })).toHaveAttribute("href", "/carrinho");
  const featured = page.getByRole("region", { name: "E-books em destaque" });
  await expect(featured.getByRole("listitem")).toHaveCount(5);
  await featured.getByRole("link", { name: "Ver os 20 e-books" }).click();
  const collection = page.getByRole("region", { name: "Títulos da coleção" });
  await expect(collection.getByRole("listitem")).toHaveCount(20);
  await expect(collection.getByRole("heading", { name: "Vendas em Marketplaces" })).toBeVisible();
  await expect(collection.getByText(/R\$\s+19,99/)).toHaveCount(20);
  await expect(page.getByText("Compras da coleção em breve.")).toBeVisible();
  await expect(collection.locator('a[href$=".pdf"]')).toHaveCount(0);
});

test("os lançamentos da Hotmart levam ao checkout e têm página própria", async ({ page }) => {
  await page.goto("/");
  const shelf = page.getByRole("region", { name: "Lançamentos de dezembro" });
  const buy = shelf.getByRole("link", { name: /^Comprar agora: .+ na Hotmart$/ });
  await expect(buy).toHaveCount(6);
  for (const href of await buy.evaluateAll((links) => links.map((a) => a.getAttribute("href")))) {
    expect(href).toMatch(/^https:\/\/pay\.hotmart\.com\/[A-Z0-9]+$/);
  }
  const carousel = page.getByRole("region", { name: "Ofertas em destaque" });
  await carousel.getByRole("button", { name: "Próxima oferta" }).click();
  await expect(carousel.getByRole("tab", { selected: true })).toHaveAccessibleName("Construir Riquezas II: Multiplique");
  await shelf.getByRole("link", { name: "Eu Sou do Amado", exact: true }).click();
  await expect(page).toHaveURL(/\/ebook\/eu-sou-do-amado$/);
  await expect(page.getByRole("heading", { level: 1, name: "Eu Sou do Amado" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Comprar agora", exact: true })).toHaveAttribute("href", "https://pay.hotmart.com/K108270831X");
});

test("os guias apresentam a integração e os planos previstos do Veritas", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Categorias" }).getByRole("link", { name: "Guias de estudo" }).click();
  await expect(page.getByRole("heading", { name: "Veritas UniClass", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Começar grátis no Veritas" })).toHaveAttribute("href", "https://veritas-uniclass.vercel.app/cadastro");
  const plans = page.getByRole("region", { name: "Planos do Veritas" });
  for (const name of ["Gratuito", "Essencial", "Pro", "Elite"]) {
    await expect(plans.getByRole("heading", { name, exact: true })).toBeVisible();
  }
  await expect(plans.getByText(/quando as assinaturas forem ativadas/)).toBeVisible();
  await expect(plans.getByRole("link", { name: "Consultar no Veritas" })).toHaveAttribute("href", "https://veritas-uniclass.vercel.app/financeiro");
});

test("a barra lateral começa na borda em telas largas e oferece atalhos", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/selecao");
  const sidebar = page.locator("main aside");
  const bounds = await sidebar.boundingBox();
  expect(bounds?.x).toBe(0);
  expect(bounds?.height).toBeGreaterThan(900);
  const shortcuts = sidebar.getByRole("navigation", { name: "Mais da vitrine" });
  await expect(shortcuts.getByRole("link")).toHaveCount(6);
  await expect(shortcuts.getByRole("link", { name: "Planos do Veritas" })).toHaveAttribute("href", "/guias#veritas-planos");
  await expect(shortcuts.getByRole("link", { name: "Central de ajuda" })).toHaveAttribute("href", "/ajuda");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(shortcuts).toBeHidden();
  await sidebar.locator("summary").click();
  await expect(shortcuts).toBeVisible();
  await sidebar.locator("summary").click();
  await expect(shortcuts).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("a lateral da seleção mantém a busca ao trocar de departamento", async ({ page }) => {
  await page.goto("/selecao?q=Logitech&categoria=informatica");
  const sidebar = page.getByRole("navigation", { name: "Explore por departamento" });
  await expect(sidebar.getByRole("link", { name: /Informática/ })).toHaveAttribute("aria-current", "page");
  await sidebar.getByRole("link", { name: /Áudio/ }).click();
  await expect(sidebar.getByRole("link", { name: /Áudio/ })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("search", { name: "Filtrar seleção" }).getByRole("searchbox")).toHaveValue("Logitech");
  await expect(page.getByRole("heading", { name: "Logitech H390" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "JBL Tune 520BT" })).toHaveCount(0);
});
