"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
export function RefreshManagers() {
  const router = useRouter(),
    [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="secondary"
      disabled={pending}
      onClick={() => start(() => router.refresh())}
    >
      {pending ? "Aggiornamento…" : "Aggiorna elenco gestori"}
    </button>
  );
}
