import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/format";

export const inputClass =
  "h-11 w-full rounded-xl border border-ink-400 bg-white px-3.5 text-sm text-ink-900 placeholder:text-ink-500 transition focus:border-brand-500 focus:ring-4 focus:ring-brand-100";

export function Field({
  label,
  hint,
  error,
  className,
  id,
  "aria-describedby": describedBy,
  ...props
}: ComponentProps<"input"> & { label: string; hint?: string; error?: string }) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const description = error ?? hint;
  const descriptionId = description ? fieldId + "-description" : undefined;
  return (
    <div className={cn("block", className)}>
      <label htmlFor={fieldId} className="mb-1.5 block text-sm font-medium text-ink-700">{label}</label>
      <input {...props} id={fieldId} aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={[describedBy, descriptionId].filter(Boolean).join(" ") || undefined}
        className={cn(inputClass, error && "border-coral-600 focus:ring-coral-50")} />
      {description && (
        <span id={descriptionId} className={cn("mt-1 block text-xs", error ? "text-coral-600" : "text-ink-500")}>{description}</span>
      )}
    </div>
  );
}
