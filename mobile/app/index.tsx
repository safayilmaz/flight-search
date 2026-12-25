import { SymbolView, type SymbolViewProps } from "expo-symbols";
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
import { AirportSheet } from "../airport-sheet";
import { DateField } from "../date-field";
import { Text } from "../text";
import { cardGradient, colors, fonts } from "../theme";

const maxPassengers = 9;

const getTitle = (airport?: Airport) =>
  airport && `${airport.city} (${airport.iataCode})`;

export default function SearchScreen() {
  const [from, setFrom] = useState<Airport>();
  const [to, setTo] = useState<Airport>();
  const [date, setDate] = useState(() => getDateInDays(1));
  const [passengers, setPassengers] = useState(1);
  const [isFrom, setIsFrom] = useState(true);
  const [isOpen, setIsOpen] = useState(false);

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
          <Pressable
            role="button"
            aria-label="Swap From and To"
            onPress={swap}
            style={({ pressed }) => [
              styles.roundButton,
              styles.swap,
              pressed && styles.pressed,
            ]}
          >
            <SymbolView
              name={{ ios: "arrow.up.arrow.down", android: "swap_vert" }}
              size={18}
              tintColor={colors.accent}
            />
          </Pressable>
        </View>
        <View style={styles.row}>
          <SymbolView
            name={{ ios: "calendar", android: "calendar_month" }}
            size={24}
            tintColor={colors.muted}
          />
          <Text style={styles.wideLabel}>Date</Text>
          <DateField
            date={date}
            min={getDateInDays(0)}
            max={getDateInDays(330)}
            onChange={setDate}
          />
        </View>
        <PassengerField count={passengers} onChange={setPassengers} />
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
      <View style={styles.row}>
        <SymbolView name={icon} size={24} tintColor={colors.muted} />
        <View style={styles.airport}>
          <Text style={styles.label}>{label}</Text>
          <Text style={airport ? styles.bold : styles.placeholder}>
            {title}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function PassengerField({
  count,
  onChange,
}: {
  count: number;
  onChange: (count: number) => void;
}) {
  const change = (step: number) =>
    onChange(Math.min(Math.max(count + step, 1), maxPassengers));

  return (
    // One element for VoiceOver: swipe up or down to change the number
    <View
      style={[styles.row, styles.lastRow]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Passengers"
      accessibilityValue={{ text: String(count) }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) =>
        change(nativeEvent.actionName === "increment" ? 1 : -1)
      }
    >
      <SymbolView
        name={{ ios: "person", android: "person" }}
        size={24}
        tintColor={colors.muted}
      />
      <Text style={styles.wideLabel}>Passengers</Text>
      <View style={styles.stepper}>
        <StepButton
          icon="minus"
          disabled={count === 1}
          onPress={() => change(-1)}
        />
        <Text style={[styles.bold, styles.count]}>{count}</Text>
        <StepButton
          icon="plus"
          disabled={count === maxPassengers}
          onPress={() => change(1)}
        />
      </View>
    </View>
  );
}

function StepButton({
  icon,
  disabled,
  onPress,
}: {
  icon: "minus" | "plus";
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      testID={icon}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.roundButton, pressed && styles.pressed]}
    >
      <SymbolView
        name={{ ios: icon, android: icon === "plus" ? "add" : "remove" }}
        size={18}
        tintColor={disabled ? colors.control : colors.accent}
      />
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
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignContent: "center",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  lastRow: { borderBottomWidth: 0 },
  // The space on the right is for the swap button
  airport: { flexShrink: 1, gap: 2, marginRight: 56 },
  label: { color: colors.muted, fontSize: 15 },
  wideLabel: { flexGrow: 1, color: colors.muted },
  bold: { fontFamily: fonts.bold },
  placeholder: { color: colors.passive },
  roundButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.control,
    borderRadius: 22,
    backgroundColor: colors.background,
  },
  swap: { position: "absolute", top: "50%", right: 16, marginTop: -22 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 8 },
  count: { minWidth: 28, textAlign: "center" },
  pressed: { opacity: 0.6 },
});
