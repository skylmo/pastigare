import Link from "next/link";
export default function NotFound() {
  return (
    <main>
      <h1>Pagina non disponibile</h1>
      <Link href="/">Torna alle prenotazioni</Link>
    </main>
  );
}
