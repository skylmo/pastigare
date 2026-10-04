import { ActionForm, Hidden } from "@/components/forms";
import { activateAction } from "@/app/actions";
export default async function Activate({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const p = await searchParams;
  return (
    <main className="auth">
      <h1>Imposta password</h1>
      <ActionForm action={activateAction}>
        <Hidden name="token" value={p.token || ""} />
        <div className="stack">
          <label>
            Password
            <input
              type="password"
              name="password"
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              required
            />
          </label>
          <p className="help">Almeno 12 caratteri.</p>
          <label>
            Ripeti password
            <input
              type="password"
              name="confirm"
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              required
            />
          </label>
          <button>Salva password</button>
        </div>
      </ActionForm>
    </main>
  );
}
