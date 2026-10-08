import type { Metadata } from "next";
import "./globals.css";
import "@fontsource/noto-sans/400.css";
import "@fontsource/noto-sans/600.css";
import "@fontsource/noto-sans/700.css";
export const metadata: Metadata = {
  title: "My Food",
  description: "Prenotazione pasti per gare sportive",
  icons: { icon: "/my-food-symbol.svg" },
  robots: { index: false, follow: false },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
