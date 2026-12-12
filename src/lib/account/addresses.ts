import { z } from "zod";
import { addressSchema, type Address } from "@/lib/validators";

export const savedAddressColumns = "id,label,cep,street,number,complement,district,city,state";
export type SavedAddress = Address & { id: string; label: string };

export const savedAddress = addressSchema.extend({
  label: z.string().trim().min(1).max(60),
  street: addressSchema.shape.street.max(120),
  number: addressSchema.shape.number.max(30),
  district: addressSchema.shape.district.max(80),
  city: addressSchema.shape.city.max(100),
  state: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/),
});
