"use client";
import { useState } from "react";

export function RegistrationLink({ url }: { url: string }) {
  const [message, setMessage] = useState("");
  return (
    <div className="link-result">
      <label>
        Link di iscrizione all’evento
        <input readOnly value={url} onFocus={(e) => e.target.select()} />
      </label>
      <button
        type="button"
        className="secondary"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setMessage("Link copiato.");
          } catch {
            setMessage("Seleziona il link e copialo manualmente.");
          }
        }}
      >
        Copia link di iscrizione
      </button>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
