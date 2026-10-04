"use client";
import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ActionResult, logoutAction } from "@/app/actions";
export function ActionForm({
  action,
  children,
  confirm,
  linkResult = false,
  className = "",
}: {
  action: (s: ActionResult, f: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  confirm?: string;
  linkResult?: boolean;
  className?: string;
}) {
  const [state, submit, pending] = useActionState(action, {
    ok: false,
    message: "",
  });
  const router = useRouter();
  useEffect(() => {
    if (state.ok) {
      if (state.url && !linkResult) router.push(state.url);
      router.refresh();
    }
  }, [state, router, linkResult]);
  return (
    <form
      action={submit}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      <fieldset disabled={pending}>{children}</fieldset>
      {pending && <p role="status">Salvataggio…</p>}
      {state.message && (
        <p
          role={state.ok ? "status" : "alert"}
          className={state.ok ? "success" : "error"}
        >
          {state.message}
        </p>
      )}
      {linkResult && state.url && (
        <div className="link-result">
          <label>
            Link monouso, valido 24 ore
            <input
              readOnly
              value={state.url}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <button
            type="button"
            className="secondary"
            onClick={() => navigator.clipboard.writeText(state.url!)}
          >
            Copia link
          </button>
        </div>
      )}
    </form>
  );
}
export function Hidden({
  name,
  value,
}: {
  name: string;
  value: string | number;
}) {
  return <input type="hidden" name={name} value={value} />;
}
export function SignOut() {
  const router = useRouter();
  return (
    <button
      className="text-button"
      onClick={async () => {
        await logoutAction();
        router.push("/login");
        router.refresh();
      }}
    >
      Esci
    </button>
  );
}
