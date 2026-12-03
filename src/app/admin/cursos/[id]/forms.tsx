"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/input";
import type { CourseModule, CourseLesson } from "@/lib/courses/content";
import { saveCertificateSettings, saveCourseContent } from "./actions";

export function ModuleForm({ product, module }: { product: string; module?: CourseModule }) {
  const [state, action, pending] = useActionState(saveCourseContent.bind(null, product, "module", module?.id ?? null), {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_95px_auto] sm:items-end">
      <Field label={module ? "Nome do módulo" : "Nome do novo módulo"} name="title" defaultValue={module?.title} required maxLength={160} />
      <Field label="Ordem" name="position" type="number" min={0} max={9999} defaultValue={module?.position ?? 0} required />
      <Button type="submit" variant="outline" disabled={pending}>{module ? "Salvar módulo" : "Adicionar módulo"}</Button>
      {state.message && <p role="status" className="text-sm sm:col-span-3">{state.message}</p>}
    </form>
  );
}

export function LessonForm({ product, moduleId, lesson }: { product: string; moduleId: string; lesson?: CourseLesson }) {
  const [state, action, pending] = useActionState(saveCourseContent.bind(null, product, "lesson", lesson?.id ?? null), {});
  return (
    <form action={action} className="grid gap-3 rounded-xl border border-areia-200 bg-areia-50 p-3 sm:grid-cols-2">
      <input type="hidden" name="module_id" value={moduleId} />
      <Field label="Título da aula" name="title" defaultValue={lesson?.title} required maxLength={160} />
      <Field label="Ordem" name="position" type="number" min={0} max={9999} defaultValue={lesson?.position ?? 0} required />
      <label className="space-y-1 text-sm sm:col-span-2">Texto da aula
        <textarea name="body" rows={5} maxLength={20000} defaultValue={lesson?.body} className={inputClass + " h-auto py-2"} />
      </label>
      <Field label="ID do vídeo no Bunny Stream" name="video_id" defaultValue={lesson?.video_id ?? ""} maxLength={36} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="published" defaultChecked={lesson?.published ?? false} /> Aula publicada</label>
      <Button type="submit" className="justify-self-start" variant="outline" disabled={pending}>{lesson ? "Salvar aula" : "Adicionar aula"}</Button>
      {state.message && <p role="status" className="self-center text-sm">{state.message}</p>}
    </form>
  );
}

export function CertificateSettingsForm({ product, settings }: { product: string; settings?: { issuer: string; workload_hours: number } | null }) {
  const [state, action, pending] = useActionState(saveCertificateSettings.bind(null, product), {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_140px_auto] sm:items-end">
      <Field label="Nome do emissor" name="issuer" defaultValue={settings?.issuer} required maxLength={140} />
      <Field label="Carga horária (horas)" name="workload_hours" type="number" min={1} max={2000} defaultValue={settings?.workload_hours} required />
      <Button type="submit" variant="outline" disabled={pending}>Salvar certificado</Button>
      {state.message && <p role="status" className="text-sm sm:col-span-3">{state.message}</p>}
    </form>
  );
}
