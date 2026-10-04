"use client";
import { useState, useId } from "react";
export function PasswordField({
  label = "Password",
  name = "password",
}: {
  label?: string;
  name?: string;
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
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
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
          Almeno 8 caratteri. Comunicala al referente.
        </small>
      </div>
    </div>
  );
}
