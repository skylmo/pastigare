export function Icon({ name }: { name: string }) {
  const paths: Record<string, string> = {
    Panoramica: "M3 10 10 3l7 7M5 9v8h10V9M8 17v-5h4v5",
    Eventi: "M4 5h12v12H4zM6 3v4M14 3v4M4 9h12",
    Gestori:
      "M7 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M2 17v-2c0-4 10-4 10 0v2M13 4a3 3 0 0 1 0 6M14 12c3 0 4 1 4 3v2",
    "Società e accessi": "M4 17V3h9v14M13 8h4v9M2 17h16M7 6h3M7 9h3M7 12h3",
    Impostazioni:
      "M10 3v2M10 15v2M3 10h2M15 10h2M5 5l1 1M14 14l1 1M5 15l1-1M14 6l1-1M10 6a4 4 0 1 0 0 8 4 4 0 0 0 0-8",
    "Ordini e pagamenti": "M4 3h12v14H4zM7 7h6M7 10h6M7 13h3",
    Cucina:
      "M5 3v6M3 3v4c0 3 4 3 4 0V3M5 10v7M14 3c-3 3-3 7 0 7h2V3h-2M16 10v7",
    "Ritiro pasti": "M3 6h14v11H3zM6 6V3h8v3M7 11l2 2 4-4",
    "Registro invii email": "M2 4h16v12H2zM2 4l8 6 8-6",
    Configurazione: "M3 5h14M3 10h14M3 15h14M6 3v4M14 8v4M8 13v4",
  };
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.Configurazione} />
    </svg>
  );
}
