import { router, useGlobalSearchParams } from "expo-router";
import type { SymbolViewProps } from "expo-symbols";
import { useState } from "react";
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import type { Airport } from "../../web/api/client";
import { getDateInDays } from "../../web/api/format";
import { AirportSheet } from "../components/airport-sheet";
import { DateField } from "../components/date-field";
import { PassengerField } from "../components/passenger-field";
import { RoundButton, Row } from "../components/row";
import { Text } from "../components/text";
import { cardGradient, colors, fonts } from "../theme";

const getTitle = (airport?: Airport) =>
  airport && `${airport.city} (${airport.iataCode})`;

export default function SearchScreen() {
  const [from, setFrom] = useState<Airport>();
  const [to, setTo] = useState<Airport>();
  const [date, setDate] = useState(() => getDateInDays(1));
  const [passengers, setPassengers] = useState(1);
  const [isFrom, setIsFrom] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const { date: shownDate } = useGlobalSearchParams<{ date?: string }>();
  const canSearch = from !== undefined && to !== undefined;

  // Another day was chosen above the flights
  if (shownDate && shownDate !== date) {
    setDate(shownDate);
  }

  function open(isFromField: boolean) {
    setIsFrom(isFromField);
    setIsOpen(true);
  }

  function swap() {
    setFrom(to);
    setTo(from);
    AccessibilityInfo.announceForAccessibility(
      `From: ${getTitle(to) ?? "empty"}. To: ${getTitle(from) ?? "empty"}.`,
    );
  }

  function choose(airport: Airport) {
    setIsOpen(false);
    const other = isFrom ? to : from;
    if (airport.iataCode === other?.iataCode) {
      swap();
    } else if (isFrom) {
      setFrom(airport);
    } else {
      setTo(airport);
    }
  }

  function search() {
    if (from && to) {
      router.navigate({
        pathname: "/flights",
        params: {
          title: `${from.city} to ${to.city}`,
          from: from.iataCode,
          to: to.iataCode,
          date,
          passengers,
        },
      });
    }
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.page}
    >
      <View style={styles.card}>
        <View>
          <AirportField
            label="From"
            icon={{ ios: "airplane.departure", android: "flight_takeoff" }}
            airport={from}
            onPress={() => open(true)}
          />
          <AirportField
            label="To"
            icon={{ ios: "airplane.arrival", android: "flight_land" }}
            airport={to}
            onPress={() => open(false)}
          />
          <RoundButton
            role="button"
            aria-label="Swap From and To"
            icon={{ ios: "arrow.up.arrow.down", android: "swap_vert" }}
            onPress={swap}
            style={styles.swap}
          />
        </View>
        <Row icon={{ ios: "calendar", android: "calendar_month" }} label="Date">
          <DateField
            date={date}
            min={getDateInDays(0)}
            max={getDateInDays(330)}
            onChange={setDate}
          />
        </Row>
        <PassengerField count={passengers} onChange={setPassengers} />
      </View>
      <Pressable
        role="button"
        disabled={!canSearch}
        onPress={search}
        style={({ pressed }) => [
          styles.search,
          pressed && styles.searchPressed,
          !canSearch && styles.searchDisabled,
        ]}
      >
        <Text style={[styles.searchText, !canSearch && styles.placeholder]}>
          Search flights
        </Text>
      </Pressable>
      <AirportSheet
        title={isFrom ? "From" : "To"}
        isOpen={isOpen}
        onChoose={choose}
        onClose={() => setIsOpen(false)}
      />
    </ScrollView>
  );
}

function AirportField({
  label,
  icon,
  airport,
  onPress,
}: {
  label: string;
  icon: SymbolViewProps["name"];
  airport?: Airport;
  onPress: () => void;
}) {
  const title = getTitle(airport) ?? "Choose an airport";
  return (
    <Pressable
      role="button"
      aria-label={`${label}, ${title}`}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Row icon={icon}>
        <View style={styles.airport}>
          <Text style={styles.label}>{label}</Text>
          <Text style={airport ? styles.bold : styles.placeholder}>
            {title}
          </Text>
        </View>
      </Row>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 48 },
  card: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    experimental_backgroundImage: cardGradient,
  },
  // The space on the right is for the swap button
  airport: { flexShrink: 1, gap: 2, marginRight: 56 },
  label: { color: colors.muted, fontSize: 15 },
  bold: { fontFamily: fonts.bold },
  placeholder: { color: colors.passive },
  swap: { position: "absolute", top: "50%", right: 16, marginTop: -22 },
  search: {
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: "transparent",
    borderRadius: 12,
    backgroundColor: colors.red,
  },
  searchPressed: { backgroundColor: colors.redPressed },
  searchDisabled: {
    borderColor: colors.control,
    backgroundColor: "transparent",
  },
  searchText: { color: colors.onRed, fontFamily: fonts.bold },
  pressed: { opacity: 0.6 },
});
