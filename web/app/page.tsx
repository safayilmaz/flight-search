import { connection } from "next/server";
import { CurrentPage } from "./flight-details";

// One page for every address, so a click never waits for the web server
export default async function Page() {
  // Without this, Next.js builds the page once and its scripts have no nonce
  await connection();

  return (
    <CurrentPage tomorrow={getDateInDays(1)} sampleDate={getDateInDays(7)} />
  );
}

function getDateInDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  // The airline flies from Oslo, the server runs in UTC. Swedish dates look like 2027-01-31
  return date.toLocaleDateString("sv-SE", { timeZone: "Europe/Oslo" });
}
