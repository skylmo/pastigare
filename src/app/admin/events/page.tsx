import { EventOverview } from "@/components/event-overview";
export default async function Events({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  return <EventOverview values={await searchParams} list />;
}
