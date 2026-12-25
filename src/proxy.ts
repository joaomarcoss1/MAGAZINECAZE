import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { metric } from "@vercel/functions";

import { limitRequest } from "@/lib/security/limits";
import { isEditorialOnly } from "@/lib/env";

const editorialPages = new Set(["/", "/api/saude", "/api/avise-me", "/selecao", "/colecao-vendas", "/guias", "/ajuda", "/entrar", "/checkout",
  "/icon.png", "/robots.txt", "/sitemap.xml", "/catalogo-sitemap/sitemap/paginas.xml"]);

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (isEditorialOnly(process.env)) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new NextResponse(null, { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    if (path === "/conta") return NextResponse.redirect(new URL("/entrar", request.url));
    if (path === "/carrinho") return NextResponse.redirect(new URL("/checkout", request.url));
    if (path === "/api/cron/sondar-operacao") return new NextResponse(null, { status: 401 });
    if (editorialPages.has(path) || /^\/(?:guias|ebook)\/[a-z0-9-]+$/.test(path) ||
      /^\/(?:departamentos|ebooks|editorial|marca|veritas)\/[a-z0-9_./-]+\.(?:webp|png|jpe?g|svg)$/i.test(path)) {
      return NextResponse.next();
    }
    return new NextResponse(null, { status: 404 });
  }
  if (path === "/api/checkout") {
    const startedAt = performance.now();
    const limited = await limitRequest(request, "checkout");
    if (limited) metric("payment.checkout_ms", performance.now() - startedAt, {
      stage: "checkout", outcome: limited.status === 429 ? "throttled" : "error", method: "unknown",
    });
    return limited ?? NextResponse.next();
  }
  if (path === "/api/busca" || path === "/api/catalogo/sugestoes") return (await limitRequest(request, "busca", undefined, true)) ?? NextResponse.next();
  if (path === "/api/produtos") return (await limitRequest(request, "produtos", undefined, true)) ?? NextResponse.next();
  if (path.startsWith("/api/pedidos/")) return (await limitRequest(request, "pedidos")) ?? NextResponse.next();
  if (path.startsWith("/api/download/")) return (await limitRequest(request, "download")) ?? NextResponse.next();
  if (path !== "/entrar" && path !== "/checkout" && !/^\/(?:conta|admin|pedido)(?:\/|$)/.test(path)) {
    return NextResponse.next();
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let response = NextResponse.next({ request });
  if (!url || !key) return response; // modo demonstração

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && (path.startsWith("/conta") || path.startsWith("/admin"))) {
    const login = request.nextUrl.clone();
    login.pathname = "/entrar";
    login.searchParams.set("next", path);
    return NextResponse.redirect(login);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static/|_next/image$).*)"],
};
