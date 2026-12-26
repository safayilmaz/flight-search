import { router, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import type { Airport, Flight } from "../../web/api/client";
import {
  demoText,
  formatDay,
  formatDuration,
  formatPrice,
  formatTimeZone,
} from "../../web/api/format";
import { Landscape } from "../components/landscape";
import { Text } from "../components/text";
import { button, card, colors, fonts } from "../theme";

export default function FlightScreen() {
  const params =
    useLocalSearchParams<Record<"flight" | "passengers", string>>();
  const flight: Flight = JSON.parse(params.flight);
  const passengers = Number(params.passengers);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.page}
    >
      <View>
        <Landscape />
        <Text role="heading" style={styles.title}>
          {flight.from.city} to {flight.to.city}
        </Text>
        <Text>
          Flight {flight.flightNumber}, {formatDuration(flight)}
        </Text>
      </View>
      <View style={styles.card}>
        <Stop label="Departure" time={flight.departsAt} airport={flight.from} />
        <View style={styles.line} />
        <Stop label="Arrival" time={flight.arrivesAt} airport={flight.to} />
        <Fact label="Seats" value={`${flight.seatsAvailable} left`} />
        <Fact label="Price per passenger" value={formatPrice(flight)} />
        {passengers > 1 && (
          <Fact
            label={`Price for ${passengers} passengers`}
            value={formatPrice(flight, passengers)}
          />
        )}
      </View>
      <Text style={styles.muted}>{demoText}</Text>
    </ScrollView>
  );
}

// All data comes from the address, so an error means a broken link
export function ErrorBoundary() {
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.page}
    >
      <View>
        <Landscape />
        <Text role="heading" style={styles.title}>
          Flight not found
        </Text>
        <Text>This link is not complete or has a mistake.</Text>
      </View>
      <Pressable
        role="button"
        onPress={() => router.dismissTo("/")}
        style={({ pressed }) => [button, pressed && styles.pressed]}
      >
        <Text style={styles.link}>Search for flights</Text>
      </Pressable>
    </ScrollView>
  );
}

function Stop({
  label,
  time,
  airport,
}: {
  label: string;
  time: string;
  airport: Airport;
}) {
  const clock = time.slice(11, 16);
  const day = formatDay(time);
  const timeZone = formatTimeZone(time, airport);
  const name = `${airport.name} (${airport.iataCode})`;
  const place = `${airport.city}, ${airport.country}`;

  return (
    <View
      accessible
      aria-label={[label, clock, day, timeZone, name, place].join(". ")}
    >
      <Text style={styles.small}>{label}</Text>
      <Text style={styles.time}>{clock}</Text>
      <Text>{day}</Text>
      <Text style={styles.small}>{timeZone}</Text>
      <Text style={styles.airport}>{name}</Text>
      <Text style={styles.small}>{place}</Text>
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View accessible aria-label={`${label}, ${value}`} style={styles.fact}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 16, padding: 16, paddingBottom: 48 },
  title: { fontFamily: fonts.bold, fontSize: 28 },
  link: { color: colors.accent },
  pressed: { opacity: 0.6 },
  muted: { color: colors.muted },
  small: { color: colors.muted, fontSize: 15 },
  card: { ...card, gap: 16, padding: 16 },
  line: { height: 1, backgroundColor: colors.line },
  time: { fontFamily: fonts.bold, fontSize: 34, fontVariant: ["tabular-nums"] },
  airport: { marginTop: 10, fontFamily: fonts.bold },
  fact: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  value: {
    fontFamily: fonts.bold,
    fontSize: 20,
    fontVariant: ["tabular-nums"],
  },
});
