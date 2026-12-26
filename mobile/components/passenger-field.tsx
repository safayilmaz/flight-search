import { StyleSheet, View } from "react-native";
import { fonts } from "../theme";
import { RoundButton, Row } from "./row";
import { Text } from "./text";

const maxPassengers = 9;

export function PassengerField({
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
    <Row
      icon={{ ios: "person", android: "person" }}
      label="Passengers"
      style={styles.lastRow}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Passengers"
      accessibilityValue={{ text: String(count) }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={({ nativeEvent }) =>
        change(nativeEvent.actionName === "increment" ? 1 : -1)
      }
    >
      <View style={styles.stepper}>
        <RoundButton
          testID="minus"
          icon={{ ios: "minus", android: "remove" }}
          disabled={count === 1}
          onPress={() => change(-1)}
        />
        <Text style={styles.count}>{count}</Text>
        <RoundButton
          testID="plus"
          icon={{ ios: "plus", android: "add" }}
          disabled={count === maxPassengers}
          onPress={() => change(1)}
        />
      </View>
    </Row>
  );
}

const styles = StyleSheet.create({
  lastRow: { borderBottomWidth: 0 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 8 },
  count: { minWidth: 28, fontFamily: fonts.bold, textAlign: "center" },
});
