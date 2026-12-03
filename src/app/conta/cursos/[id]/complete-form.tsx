"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { completeLesson, issueCourseCertificate } from "./actions";

export function CompleteLesson({ order, product, lesson }: { order: string; product: string; lesson: string }) {
  const [state, action, pending] = useActionState(completeLesson.bind(null, order, product, lesson), {});
  return (
    <form action={action} className="space-y-2">
      <Button type="submit" variant="outline" disabled={pending}>Marcar aula como concluída</Button>
      {state.message && <p role="status" className="text-sm">{state.message}</p>}
    </form>
  );
}

export function IssueCertificate({ order, product }: { order: string; product: string }) {
  const [state, action, pending] = useActionState(issueCourseCertificate.bind(null, order, product), {});
  return (
    <form action={action} className="space-y-2">
      <Button type="submit" disabled={pending}>Emitir certificado</Button>
      {state.message && <p role="status" className="text-sm">{state.message}</p>}
    </form>
  );
}
