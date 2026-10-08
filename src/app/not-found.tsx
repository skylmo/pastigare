import Link from "next/link";
import { Brand } from "@/components/brand";
export default function NotFound() {
  return (
    <main className="auth">
      <Brand />
      <h1>Pagina non disponibile</h1>
      <Link href="/">Torna alle prenotazioni</Link>
    </main>
  );
}
