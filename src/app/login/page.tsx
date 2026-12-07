import { Brand } from "@/components/brand";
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
      <Brand />
      <h1>Accedi a My Food</h1>
      {p.registered && (
        <p className="success">
          Società iscritta all’evento. Accedi con email e password appena
          scelte.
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
        Per iscrivere la tua società, richiedi il link dell’evento al gestore.
      </p>
    </main>
  );
}
