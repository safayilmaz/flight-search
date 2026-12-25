import { StyleSheet, View } from "react-native";
import type { Flight } from "../../web/api/client";
import { formatDuration, formatPrice, getSeatText } from "../../web/api/format";
import { cardGradient, colors, fonts } from "../theme";
import { Text } from "./text";

export function FlightCard({
  flight,
  passengers,
  isPale,
}: {
  flight: Flight;
  passengers: number;
  isPale: boolean;
}) {
  const { flightNumber, from, to, departsAt, arrivesAt } = flight;
  const departure = departsAt.slice(11, 16);
  const arrival = arrivesAt.slice(11, 16);
  const nextDay =
    arrivesAt.slice(0, 10) === departsAt.slice(0, 10) ? "" : "+1 day";
  const duration = formatDuration(flight);
  const price = formatPrice(flight);
  const seatText = getSeatText(flight, passengers);

  return (
    <View
      accessible
      aria-label={[
        `Flight ${flightNumber}`,
        `Departs ${departure} from ${from.city}`,
        `Arrives ${arrival} in ${to.city}`,
        nextDay,
        duration,
        price,
        seatText,
      ]
        .filter(Boolean)
        .join(". ")}
      style={[styles.card, isPale && styles.pale]}
    >
      <View style={styles.line}>
        <Stop time={departure} code={from.iataCode} />
        <View style={styles.duration}>
          <Text style={styles.small}>{duration}</Text>
        </View>
        <Stop time={arrival} code={`${to.iataCode} ${nextDay}`.trim()} />
      </View>
      <View style={styles.line}>
        <Text style={styles.small}>Flight {flightNumber}</Text>
        <View style={styles.end}>
          <Text style={[styles.price, seatText !== "" && styles.mutedPrice]}>
            {price}
          </Text>
          {seatText !== "" && <Text style={styles.seats}>{seatText}</Text>}
        </View>
      </View>
    </View>
  );
}

function Stop({ time, code }: { time: string; code: string }) {
  return (
    <View>
      <Text style={styles.time}>{time}</Text>
      <Text style={styles.small}>{code}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    experimental_backgroundImage: cardGradient,
  },
  pale: { opacity: 0.65 },
  line: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  time: { fontFamily: fonts.bold, fontSize: 24, fontVariant: ["tabular-nums"] },
  small: { color: colors.muted, fontSize: 15 },
  duration: {
    flexGrow: 1,
    alignItems: "center",
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  end: { alignItems: "flex-end", marginLeft: "auto" },
  price: {
    fontFamily: fonts.bold,
    fontSize: 20,
    fontVariant: ["tabular-nums"],
  },
  mutedPrice: { color: colors.muted },
  seats: { fontSize: 15 },
});
