import { connection } from "next/server";
import { getDateInDays, getSampleDate } from "../../shared/format";
import { CurrentPage } from "./components/flight-details";

export default async function Page() {
  await connection();

  return (
    <CurrentPage tomorrow={getDateInDays(1)} sampleDate={getSampleDate()} />
  );
}
