"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function GoogleLogin({ next }: { next: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function signIn() {
    setPending(true);
    setError(false);
    try {
      const response = await fetch("/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ next }),
      });
      if (!response.ok) throw new Error("Login indisponível");
      const { url } = await response.json();
      window.location.assign(url);
    } catch {
      setError(true);
      setPending(false);
    }
  }

  return (
    <div className="mt-4">
      <Button type="button" variant="outline" className="w-full" onClick={signIn} disabled={pending}>Continuar com Google</Button>
      {error && <p role="alert" className="mt-2 text-sm text-coral-600">Não foi possível iniciar o login com Google.</p>}
    </div>
  );
}
