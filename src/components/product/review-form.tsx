"use client";

import { useActionState, useId } from "react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/input";
import { moderateReview, submitReview } from "@/app/conta/avaliar/actions";

export function ReviewForm({ product }: { product: string }) {
  const [message, action, pending] = useActionState(submitReview, "");
  const fieldId = useId();
  return (
    <form action={action} className="space-y-4 rounded-xl border border-areia-200 bg-white p-5">
      <input type="hidden" name="product" value={product} />
      <div>
        <label htmlFor={fieldId + "-score"} className="block text-sm font-semibold">Nota</label>
        <select id={fieldId + "-score"} name="score" className={inputClass} defaultValue="" required>
          <option value="" disabled>Selecione uma nota</option>
          {[5, 4, 3, 2, 1].map((score) => <option key={score} value={score}>{score} de 5</option>)}
        </select>
      </div>
      <div>
        <label htmlFor={fieldId + "-body"} className="block text-sm font-semibold">Comentário</label>
        <textarea id={fieldId + "-body"} name="body" minLength={5} maxLength={1500} rows={5} className={inputClass + " h-auto py-2"} required />
      </div>
      <Button type="submit" disabled={pending}>Enviar avaliação</Button>
      {message && <p role="status" className="text-sm">{message}</p>}
    </form>
  );
}

export function ReviewModerationForm({ product, review }: {
  product: string;
  review: { id: string; status: string; reply: string | null };
}) {
  const [message, action, pending] = useActionState(moderateReview, "");
  const fieldId = useId();
  return (
    <form action={action} className="mt-4 space-y-3">
      <input type="hidden" name="id" value={review.id} />
      <input type="hidden" name="product" value={product} />
      <div>
        <label htmlFor={fieldId + "-status"} className="block text-sm font-semibold">Situação</label>
        <select id={fieldId + "-status"} name="status" className={inputClass} defaultValue={review.status}>
          <option value="pending">Pendente</option>
          <option value="approved">Publicada</option>
          <option value="rejected">Rejeitada</option>
        </select>
      </div>
      <div>
        <label htmlFor={fieldId + "-reply"} className="block text-sm font-semibold">Resposta da loja</label>
        <textarea id={fieldId + "-reply"} name="reply" className={inputClass + " h-auto py-2"} maxLength={1500} rows={3} defaultValue={review.reply ?? ""} />
      </div>
      <Button type="submit" variant="outline" disabled={pending}>Salvar moderação</Button>
      {message && <p role="status" className="text-sm">{message}</p>}
    </form>
  );
}
