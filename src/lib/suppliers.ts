import { z } from "zod";

export const dispatchChannels = { email: "E-mail", api: "API", spreadsheet: "Planilha" } as const;
const email = z.string().trim().max(254).pipe(z.union([z.email(), z.literal("")])).transform((value) => value || null);

export const supplierSchema = z.object({
  name: z.string().trim().min(2).max(120),
  dispatch_channel: z.enum(["email", "api", "spreadsheet"]),
  order_email: email,
}).refine((supplier) => supplier.dispatch_channel !== "email" || supplier.order_email !== null);

const hundredths = (pattern: RegExp) => z.string().trim().regex(pattern)
  .transform((value) => Math.round(Number(value.replace(",", ".")) * 100));

export const productSupplierSchema = z.object({
  supplier_id: z.uuid(),
  supplier_sku: z.string().trim().min(1).max(80),
  unit_cost_cents: hundredths(/^\d{1,7}([,.]\d{1,2})?$/),
  dispatch_days: z.string().trim().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().max(365)),
  target_margin_bps: hundredths(/^\d{1,3}([,.]\d{1,2})?$/).pipe(z.number().max(10000)),
});

export type Supplier = z.output<typeof supplierSchema> & { id: string; active: boolean };
export type ProductSupplier = z.output<typeof productSupplierSchema>;
