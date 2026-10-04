"use client";
import { BillingDetails } from "@/lib/billing";
const fields = [
  ["legalName", "Ragione sociale", "text", 200],
  ["vatNumber", "Partita IVA", "text", 30],
  ["address", "Indirizzo di fatturazione", "text", 300],
  ["email", "Email per la fattura", "email", 200],
  ["sdi", "SDI / Codice univoco", "text", 7],
  ["pec", "Email PEC", "email", 200],
] as const;
export function BillingFields({
  requested,
  value,
  onChange,
}: {
  requested: boolean;
  value: BillingDetails;
  onChange: (requested: boolean, value: BillingDetails) => void;
}) {
  return (
    <div className="billing-fields">
      <label className="check">
        <input
          type="checkbox"
          checked={requested}
          onChange={(e) => onChange(e.target.checked, value)}
          aria-controls="invoice-fields"
          aria-expanded={requested}
        />
        Richiedo la fattura per questo ordine
      </label>
      {requested && (
        <div id="invoice-fields">
          <p className="help">
            Completa i dati di fatturazione. Per la consegna elettronica indica
            SDI oppure PEC.
          </p>
          <div className="grid grid-three">
            {fields.map(([name, label, type, maxLength]) => (
              <label key={name}>
                {label}
                {name === "sdi" || name === "pec"
                  ? " (uno dei due richiesto)"
                  : ""}
                <input
                  type={type}
                  value={value[name]}
                  maxLength={maxLength}
                  required={name !== "sdi" && name !== "pec"}
                  onChange={(e) =>
                    onChange(true, { ...value, [name]: e.target.value })
                  }
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
