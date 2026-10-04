"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main>
      <h1>Operazione non riuscita</h1>
      <p>Riprova. Se il problema continua, contatta il gestore.</p>
      <button onClick={reset}>Riprova</button>
    </main>
  );
}
