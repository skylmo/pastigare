import Link from "next/link";
import { ActionForm } from "@/components/forms";
import { loginAction } from "@/app/actions";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const p = await searchParams;
  return (
    <main className="auth">
      <img className="login-logo" src="/my-food-logo.png" alt="my food" />
      <h1>Accedi alle prenotazioni</h1>
      {p.registered && (
        <p className="success">
          Account creato. Accedi per completare il profilo.
        </p>
      )}
      {p.activated && (
        <p className="success">Password impostata. Accedi con la tua email.</p>
      )}
      {p.disabled && (
        <p className="error">Accesso disattivato. Contatta il gestore.</p>
      )}
      <ActionForm action={loginAction}>
        <div className="stack">
          <label>
            Email
            <input name="email" type="email" autoComplete="username" required />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <button>Accedi</button>
        </div>
      </ActionForm>
      <p className="help">
        Se hai dimenticato la password, chiedi al gestore di reimpostarla.
      </p>
      <p>
        Non hai un account? <Link href="/register">Iscriviti</Link>
      </p>
    </main>
  );
}
