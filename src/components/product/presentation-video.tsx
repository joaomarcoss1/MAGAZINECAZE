"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";

export function PresentationVideo({ id, title }: { id: string; title: string }) {
  const [visible, setVisible] = useState(false);
  const player = useId();

  return (
    <section className="mt-5 space-y-3">
      <h2 className="font-bold">Vídeo de apresentação</h2>
      <Button type="button" variant="outline" size="sm" aria-expanded={visible} aria-controls={player} onClick={() => setVisible(!visible)}>
        {visible ? "Ocultar vídeo" : "Carregar vídeo do YouTube"}
      </Button>
      <div id={player} hidden={!visible}>
        {visible && (
          <iframe
            className="aspect-video w-full rounded-xl bg-ink-900"
            src={"https://www.youtube-nocookie.com/embed/" + id}
            title={"Apresentação de " + title}
            referrerPolicy="strict-origin-when-cross-origin"
            allow="encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        )}
      </div>
    </section>
  );
}
