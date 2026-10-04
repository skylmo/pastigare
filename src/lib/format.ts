export const money = (n: number) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(
    n / 100,
  );
export const dateLabel = (s: string) => s.split("-").reverse().join("/");
export const countLabel = (n: number, singular: string, plural: string) =>
  `${n} ${n === 1 ? singular : plural}`;
export const timeLabel = (d: Date | string) =>
  new Intl.DateTimeFormat("it-IT", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Rome",
  }).format(new Date(d));
export const todayRome = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(
    new Date(),
  );
export const statusLabel: Record<string, string> = {
  DRAFT: "Bozza",
  SUBMITTED: "In attesa di pagamento",
  PAID: "Pagata",
  CANCELLED: "Annullata",
  PUBLISHED: "Pubblicato",
  CLOSED: "Chiuso",
};
export function localRomeToUtc(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))
    throw new Error("Data e ora non valide.");
  const guess = new Date(value + "Z");
  const formatter = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  let result = guess;
  for (let i = 0; i < 3; i++) {
    const local = formatter.format(result).replace(" ", "T");
    result = new Date(
      result.getTime() + guess.getTime() - new Date(local + "Z").getTime(),
    );
  }
  if (formatter.format(result).replace(" ", "T") !== value)
    throw new Error(
      "Ora non esistente per il cambio dell’ora: scegli un altro orario.",
    );
  return result;
}
export function utcToRomeInput(d: Date) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Rome",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(d)
    .replace(" ", "T");
}
