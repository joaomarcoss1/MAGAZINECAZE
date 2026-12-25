import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { CartSync } from "@/components/cart/cart-sync";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { DemoBanner } from "@/components/layout/demo-banner";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { Toaster } from "@/components/ui/toaster";
import { BackToTop } from "@/components/ui/back-to-top";
import { store } from "@/lib/config";
import { isCatalogOnly, isEditorialOnly } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(store.url),
  title: { default: `${store.name} — ${store.tagline}`, template: `%s | ${store.name}` },
  description: store.description,
  openGraph: { siteName: store.name, locale: "pt_BR", type: "website" },
};

export const viewport: Viewport = { themeColor: "#0b1729" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="flex min-h-dvh flex-col pb-16 lg:pb-0">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-60 focus:rounded-lg focus:bg-white focus:p-3 focus:font-semibold">
          Ir para o conteúdo
        </a>
        {!isEditorialOnly(process.env) && <CartSync />}
        <DemoBanner />
        <Header />
        <main id="conteudo" tabIndex={-1} className="flex-1">{children}</main>
        <Footer />
        <MobileTabBar paused={isEditorialOnly(process.env)} />
        {!isEditorialOnly(process.env) && <CartDrawer paymentsPaused={isCatalogOnly(process.env)} />}
        <Toaster />
        <BackToTop />
      </body>
    </html>
  );
}
