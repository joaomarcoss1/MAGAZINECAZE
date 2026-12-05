"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Check, Copy, FlaskConical } from "lucide-react";
import { formatBRL } from "@/lib/format";
import { Button } from "@/components/ui/button";

function Countdown({ expiresAt }: { expiresAt: string }) {
  const [left, setLeft] = useState(() => Math.max(0, new Date(expiresAt).getTime() - Date.now()));
  useEffect(() => {
    const expires = new Date(expiresAt).getTime();
    const t = setInterval(() => {
      const remaining = Math.max(0, expires - Date.now());
      setLeft(remaining);
      if (remaining === 0) clearInterval(t);
    }, 1000);
    return () => clearInterval(t);
  }, [expiresAt]);
  const m = Math.floor(left / 60000);
  const s = Math.floor((left % 60000) / 1000);
  return (
    <span>
      {left > 0 && <>Expira em <strong className="tabular-nums">{String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}</strong></>}
      <span role="status" className="text-coral-600">{left === 0 ? "Código expirado" : ""}</span>
    </span>
  );
}

export function SimulateButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  return (
    <div className="mt-5 rounded-xl border border-dashed border-caja-500 bg-caja-100 p-4 text-sm">
      <p className="flex items-center justify-center gap-2 font-semibold text-ink-900">
        <FlaskConical className="size-4" /> Modo demonstração
      </p>
      <p className="mt-1 text-ink-700">Nenhum gateway configurado. Simule a aprovação para ver o fluxo completo.</p>
      <Button
        type="button"
        variant="primary"
        size="sm"
        className="mt-3"
        disabled={loading}
        onClick={async () => {
          setLoading(true);
          await fetch(`/api/pedidos/${orderId}/simular`, { method: "POST" });
          router.refresh();
        }}
      >
        Simular pagamento aprovado
      </Button>
    </div>
  );
}

export function PixPanel({
  code,
  qrImage,
  expiresAt,
  totalCents,
  orderId,
  simulated,
}: {
  code: string;
  qrImage: string;
  expiresAt: string;
  totalCents: number;
  orderId: string;
  simulated: boolean;
}) {
  const [copyStatus, setCopyStatus] = useState("");
  const codeInput = useRef<HTMLInputElement>(null);
  return (
    <section className="mt-8 grid items-center gap-8 rounded-3xl border border-areia-200 bg-white p-6 shadow-[var(--shadow-card)] sm:p-8 md:grid-cols-[280px_1fr]">
      <div className="mx-auto max-w-full rounded-2xl bg-white p-3 ring-1 ring-areia-200">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qrImage} alt="QR Code Pix" className="aspect-square h-auto w-64 max-w-full" />
      </div>
      <div>
        <p className="text-sm font-semibold text-mandacaru-700">Pague com Pix</p>
        <p className="font-display text-4xl font-extrabold">{formatBRL(totalCents)}</p>
        <p className="mt-1 text-sm text-ink-500"><Countdown expiresAt={expiresAt} /></p>
        <ol className="mt-5 space-y-2 text-sm text-ink-700">
          <li className="flex gap-2"><span className="w-4 text-center font-bold text-brand-500">1</span> Abra o app do seu banco e escolha&nbsp;<strong>Pix</strong>.</li>
          <li className="flex gap-2"><span className="w-4 text-center font-bold text-brand-500">2</span> Escaneie o QR Code ou cole o código abaixo.</li>
          <li className="flex gap-2"><span className="w-4 text-center font-bold text-brand-500">3</span> Pronto! Esta página atualiza sozinha.</li>
        </ol>
        <div className="mt-5 flex gap-2">
          <input ref={codeInput} readOnly value={code} aria-label="Código Pix copia e cola" className="h-11 min-w-0 flex-1 truncate rounded-xl border border-ink-400 bg-areia-50 px-3 font-mono text-xs text-ink-500" />
          <Button
            type="button"
            variant="pix"
            onClick={async () => {
              setCopyStatus("");
              try {
                await navigator.clipboard.writeText(code);
                setCopyStatus("Código Pix copiado.");
              } catch {
                codeInput.current?.focus();
                codeInput.current?.select();
                setCopyStatus("Código selecionado. Copie pelo menu ou pelo teclado.");
              }
            }}
          >
            {copyStatus === "Código Pix copiado." ? <Check className="size-4" /> : <Copy className="size-4" />}
            Copiar
          </Button>
        </div>
        <p role="status" className="mt-1 text-sm text-ink-700">{copyStatus}</p>
        {simulated && <SimulateButton orderId={orderId} />}
      </div>
    </section>
  );
}

