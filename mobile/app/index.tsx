import { router, useGlobalSearchParams } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import type { Airport } from "../../web/api/client";
import {
  getDateInDays,
  getSampleDate,
  sampleSearches,
} from "../../web/api/format";
import { AirportSheet } from "../components/airport-sheet";
import { DateField } from "../components/date-field";
import { Landscape } from "../components/landscape";
import { PassengerField } from "../components/passenger-field";
import { RoundButton, Row } from "../components/row";
import { Text } from "../components/text";
import { card, colors, fonts, smallCard } from "../theme";

// The picture goes up behind the large title. Android has no large title
const pictureTop = Platform.OS === "ios" ? -180 : -90;

type Place = Pick<Airport, "iataCode" | "city">;

const getTitle = (airport?: Place) =>
  airport && `${airport.city} (${airport.iataCode})`;

export default function SearchScreen() {
  const [from, setFrom] = useState<Place>();
  const [to, setTo] = useState<Place>();
  const [date, setDate] = useState(() => getDateInDays(1));
  const [passengers, setPassengers] = useState(1);
  const [isFrom, setIsFrom] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const { date: shownDate } = useGlobalSearchParams<{ date?: string }>();
  const { fontScale } = useWindowDimensions();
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

  function search(from: Place, to: Place, date: string) {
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

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.page}
    >
      <Landscape top={pictureTop} />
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
        onPress={() => canSearch && search(from, to, date)}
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
      <Text role="heading" style={styles.samplesTitle}>
        Try one of these searches
      </Text>
      <View style={styles.samples}>
        {sampleSearches.map(({ from, to }) => {
          const title = `${from.city} to ${to.city}`;
          return (
            <Pressable
              key={title}
              role="button"
              aria-label={title}
              onPress={() => {
                setFrom(from);
                setTo(to);
                search(from, to, getSampleDate());
              }}
              style={({ pressed }) => [
                styles.sample,
                // Large text needs the whole width
                { flexBasis: fontScale > 1 ? "100%" : 0 },
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.city, styles.muted]}>{from.city}</Text>
              <View style={styles.route}>
                <View style={styles.routeLine} />
                <SymbolView
                  name={{ ios: "airplane", android: "flight" }}
                  size={16}
                  tintColor={colors.accent}
                  style={Platform.OS === "android" && styles.turned}
                />
                <View style={styles.routeLine} />
              </View>
              <Text style={[styles.city, styles.bold]}>{to.city}</Text>
            </Pressable>
          );
        })}
      </View>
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
  airport?: Place;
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
  // The form starts below the bridge
  page: { padding: 16, paddingTop: 290 + pictureTop, paddingBottom: 48 },
  card,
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
  samplesTitle: { marginTop: 32, fontFamily: fonts.bold, fontSize: 20 },
  samples: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  sample: { ...smallCard, flexGrow: 1, gap: 6, paddingVertical: 12 },
  city: { fontSize: 14, textAlign: "center" },
  muted: { color: colors.muted },
  route: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    gap: 8,
    paddingHorizontal: 12,
  },
  routeLine: {
    flexGrow: 1,
    height: 1,
    backgroundColor: colors.control,
    opacity: 0.5,
  },
  // This plane looks up, the one of the iPhone to the right
  turned: { transform: [{ rotate: "90deg" }] },
  pressed: { opacity: 0.6 },
});
