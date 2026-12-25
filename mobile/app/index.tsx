import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { type Airport, getAirports } from "../../web/api/client";
import { colors } from "../theme";

export default function Airports() {
  const [airports, setAirports] = useState<Airport[]>([]);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(1);

  useEffect(() => {
    getAirports().then(setAirports, () => setHasFailed(true));
  }, [attempt]);

  function tryAgain() {
    setHasFailed(false);
    setAttempt(attempt + 1);
  }

  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      data={airports}
      keyExtractor={({ iataCode }) => iataCode}
      renderItem={({ item: { city, country, iataCode } }) => (
        <View accessible style={styles.row}>
          <Text style={styles.city}>
            {city}, {country}
          </Text>
          <Text style={styles.code}>{iataCode}</Text>
        </View>
      )}
      ListEmptyComponent={
        hasFailed ? (
          <View style={styles.message}>
            <Text role="alert" style={styles.error}>
              The airports did not load.
            </Text>
            <Pressable role="button" onPress={tryAgain} style={styles.button}>
              <Text style={styles.buttonText}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <ActivityIndicator
            accessibilityLabel="Loading airports"
            color={colors.foreground}
            style={styles.message}
          />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    marginHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  city: { flexShrink: 1, color: colors.foreground, fontSize: 17 },
  code: { color: colors.muted, fontSize: 17 },
  message: { alignItems: "center", padding: 32 },
  error: { color: colors.error, fontSize: 17 },
  button: { minHeight: 44, justifyContent: "center", paddingHorizontal: 16 },
  buttonText: { color: colors.accent, fontSize: 17 },
});
