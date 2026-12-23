"use client";
import { useState } from "react";
import { Mail, Send } from "lucide-react";
import { useUI } from "@/store/ui";
import { Button } from "@/components/ui/button";

export function Newsletter() {
  const [email, setEmail] = useState("");
  const toast = useUI((s) => s.toast);
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-brand-800 via-brand-700 to-brand-800 p-8 text-white sm:p-10">
      <div className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full bg-caja-400/20 blur-3xl" />
      <div className="relative grid items-center gap-6 lg:grid-cols-2">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-caja-300"><Mail className="size-4" /> Clube Cazé</p>
          <h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">Receba ofertas exclusivas e cupons</h2>
          <p className="mt-1 text-sm text-brand-100">Avisamos quando abrirem editais e quando seus cursos favoritos entrarem em promoção.</p>
        </div>
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (!/^\S+@\S+\.\S+$/.test(email)) return toast({ title: "Digite um e-mail válido", tone: "error" });
            // Próximo passo: integrar com o provedor de e-mail marketing (com consentimento LGPD).
            toast({ title: "Inscrição confirmada!", description: "Fique de olho no seu e-mail." });
            setEmail("");
          }}
        >
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu@email.com"
            aria-label="Seu e-mail"
            className="h-12 flex-1 rounded-xl bg-white/95 px-4 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none focus:ring-4 focus:ring-caja-300"
          />
          <Button type="submit" variant="cart" size="lg">
            <Send className="size-4" /> Quero receber
          </Button>
        </form>
      </div>
    </section>
  );
}
