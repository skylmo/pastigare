"use client";
import { useState, useId } from "react";
export function PasswordField({
  label = "Password",
  name = "password",
  required = true,
  help = "Almeno 8 caratteri. Comunicala al referente.",
  autoComplete = "new-password",
}: {
  label?: string;
  name?: string;
  required?: boolean;
  help?: string;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false),
    id = useId();
  return (
    <div className="password-field">
      <label htmlFor={id}>{label}</label>
      <div className="password-control">
        <div className="password-input">
          <input
            id={id}
            type={visible ? "text" : "password"}
            name={name}
            required={required}
            minLength={8}
            maxLength={128}
            autoComplete={autoComplete}
            aria-describedby={id + "-help"}
          />
          <button
            type="button"
            className="text-button"
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
          >
            {visible ? "Nascondi" : "Mostra"}
          </button>
        </div>
        <small id={id + "-help"} className="help">
          {help}
        </small>
      </div>
    </div>
  );
}
