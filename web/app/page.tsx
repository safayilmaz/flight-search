import { connection } from "next/server";
import { getDateInDays, getSampleDate } from "../api/format";
import { CurrentPage } from "./flight-details";

// One page for every address, so a click never waits for the web server
export default async function Page() {
  // Without this, Next.js builds the page once and its scripts have no nonce
  await connection();

  return (
    <CurrentPage tomorrow={getDateInDays(1)} sampleDate={getSampleDate()} />
  );
}
