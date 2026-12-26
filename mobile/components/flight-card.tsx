import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import type { Flight } from "../../web/api/client";
import { formatDuration, formatPrice, getSeatText } from "../../web/api/format";
import { card, colors, fonts } from "../theme";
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

  const label = [
    `Flight ${flightNumber}`,
    `Departs ${departure} from ${from.city}`,
    `Arrives ${arrival} in ${to.city}`,
    nextDay,
    duration,
    price,
    seatText,
  ]
    .filter(Boolean)
    .join(". ");
  const cardStyle = [styles.card, isPale && styles.pale];

  const content = (
    <>
      <View style={styles.line}>
        <Stop time={departure} code={from.iataCode} />
        <View style={styles.duration}>
          <Text style={styles.small}>{duration}</Text>
        </View>
        <Stop
          time={arrival}
          code={`${to.iataCode} ${nextDay}`.trim()}
          style={styles.end}
        />
      </View>
      <View style={styles.line}>
        <View style={styles.flight}>
          <Text style={styles.small}>Flight {flightNumber}</Text>
          {seatText === "" && (
            <SymbolView
              name={{ ios: "chevron.right", android: "chevron_right" }}
              size={14}
              tintColor={colors.muted}
            />
          )}
        </View>
        <View style={styles.end}>
          <Text style={[styles.price, seatText !== "" && styles.mutedPrice]}>
            {price}
          </Text>
          {seatText !== "" && <Text style={styles.seats}>{seatText}</Text>}
        </View>
      </View>
    </>
  );

  // Without enough seats there is nothing to open, like on the website
  if (seatText) {
    return (
      <View accessible aria-label={label} style={cardStyle}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      role="button"
      aria-label={label}
      onPress={() =>
        router.navigate({
          pathname: "/flight",
          params: { flight: JSON.stringify(flight), passengers },
        })
      }
      style={({ pressed }) => [cardStyle, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

function Stop({
  time,
  code,
  style,
}: {
  time: string;
  code: string;
  style?: ViewStyle;
}) {
  return (
    <View style={style}>
      <Text style={styles.time}>{time}</Text>
      <Text style={styles.small}>{code}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...card, gap: 16, padding: 16 },
  pale: { opacity: 0.65 },
  pressed: { opacity: 0.6 },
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
  flight: { flexDirection: "row", alignItems: "center", gap: 6 },
  end: { alignItems: "flex-end", marginLeft: "auto" },
  price: {
    fontFamily: fonts.bold,
    fontSize: 20,
    fontVariant: ["tabular-nums"],
  },
  mutedPrice: { color: colors.muted },
  seats: { fontSize: 15 },
});
