import Link from "next/link";
import { ActionForm } from "@/components/forms";
import { registerAction } from "@/app/actions";
export default function Register() {
  return (
    <main className="auth">
      <img className="login-logo" src="/my-food-logo.png" alt="my food" />
      <h1>Crea il tuo account</h1>
      <p>
        Inizia con email e password. Subito dopo inserirai i dati della società
        e del referente.
      </p>
      <ActionForm action={registerAction}>
        <div className="stack">
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={200}
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              aria-describedby="password-help"
              required
              minLength={8}
              maxLength={128}
            />
          </label>
          <small id="password-help">Da 8 a 128 caratteri.</small>
          <button>Iscriviti</button>
        </div>
      </ActionForm>
      <p>
        Hai già un account? <Link href="/login">Accedi</Link>
      </p>
    </main>
  );
}
