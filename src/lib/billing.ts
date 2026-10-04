import { z } from "zod";
export const billingSchema = z.object({
  legalName: z.string().trim().max(200).default(""),
  vatNumber: z.string().trim().max(30).default(""),
  address: z.string().trim().max(300).default(""),
  sdi: z.string().trim().max(7).default(""),
  pec: z.string().trim().max(200).default(""),
  email: z.string().trim().max(200).default(""),
});
export type BillingDetails = z.infer<typeof billingSchema>;
export function readBilling(value: string): BillingDetails {
  try {
    return billingSchema.parse(JSON.parse(value));
  } catch {
    return billingSchema.parse({});
  }
}
export function billingError(value: BillingDetails): string | null {
  if (
    value.legalName.length < 2 ||
    value.address.length < 3 ||
    !value.vatNumber
  )
    return "Per la fattura completa ragione sociale, Partita IVA e indirizzo.";
  if (!z.email().safeParse(value.email).success)
    return "Per la fattura inserisci un indirizzo email valido.";
  if (!value.sdi && !value.pec) return "Per la fattura indica SDI oppure PEC.";
  if (value.sdi && !/^[A-Za-z0-9]{7}$/.test(value.sdi))
    return "Il codice SDI deve contenere 7 lettere o numeri.";
  if (value.pec && !z.email().safeParse(value.pec).success)
    return "Inserisci un indirizzo PEC valido.";
  return null;
}
