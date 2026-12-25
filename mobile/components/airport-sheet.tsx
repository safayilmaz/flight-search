import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { type Airport, getAirports } from "../../web/api/client";
import { filterAirports } from "../../web/api/format";
import { Text } from "./text";
import { colors, fonts } from "../theme";

type SheetProps = {
  title: string;
  onChoose: (airport: Airport) => void;
  onClose: () => void;
};

export function AirportSheet({
  isOpen,
  ...props
}: SheetProps & { isOpen: boolean }) {
  // Here and not in the list, so the airports are ready before the sheet opens
  const [airports, setAirports] = useState<Airport[]>();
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
    <Modal
      visible={isOpen}
      animationType="slide"
      presentationStyle="pageSheet"
      allowSwipeDismissal
      onRequestClose={props.onClose}
      backdropColor={colors.background}
    >
      <AirportList
        {...props}
        airports={airports}
        onTryAgain={hasFailed ? tryAgain : undefined}
      />
    </Modal>
  );
}

function AirportList({
  title,
  airports,
  onTryAgain,
  onChoose,
  onClose,
}: SheetProps & { airports?: Airport[]; onTryAgain?: () => void }) {
  const [text, setText] = useState("");
  const options = filterAirports(airports ?? [], text);

  function filter(newText: string) {
    setText(newText);
    if (airports) {
      AccessibilityInfo.announceForAccessibilityWithOptions(
        `${filterAirports(airports, newText).length} found`,
        { queue: true },
      );
    }
  }

  return (
    <View style={styles.sheet} onAccessibilityEscape={onClose}>
      <View style={styles.header}>
        <Text role="heading" style={styles.title}>
          {title}
        </Text>
        <LinkButton title="Cancel" onPress={onClose} />
      </View>
      <TextInput
        aria-label={title}
        placeholder="City or airport"
        placeholderTextColor={colors.passive}
        value={text}
        onChangeText={filter}
        onSubmitEditing={() => text && options[0] && onChoose(options[0])}
        autoFocus
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="done"
        style={styles.input}
      />
      <FlatList
        data={options}
        keyExtractor={({ iataCode }) => iataCode}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Pressable
            role="button"
            onPress={() => onChoose(item)}
            style={({ pressed }) => [styles.option, pressed && styles.pressed]}
          >
            <Text style={styles.city}>
              {item.city}, {item.country}
            </Text>
            <Text style={styles.code}>{item.iataCode}</Text>
          </Pressable>
        )}
        ListEmptyComponent={
          <View style={styles.message}>
            {onTryAgain ? (
              <>
                <View role="alert" accessible style={styles.error}>
                  <SymbolView
                    name={{ ios: "exclamationmark.circle", android: "error" }}
                    tintColor={colors.error}
                  />
                  <Text style={styles.errorText}>
                    The airports did not load.
                  </Text>
                </View>
                <LinkButton title="Try again" onPress={onTryAgain} />
              </>
            ) : airports ? (
              <Text style={styles.code}>No airport found.</Text>
            ) : (
              <ActivityIndicator
                accessibilityLabel="Loading airports"
                color={colors.foreground}
              />
            )}
          </View>
        }
      />
    </View>
  );
}

function LinkButton({
  title,
  onPress,
}: {
  title: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      role="button"
      onPress={onPress}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Text style={styles.linkText}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
    paddingHorizontal: 16,
    // Full screen on Android, below the status bar. Not defined on iPhone
    paddingTop: 12 + (StatusBar.currentHeight ?? 0),
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { fontFamily: fonts.bold, fontSize: 22 },
  input: {
    minHeight: 48,
    marginVertical: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.control,
    borderRadius: 12,
    color: colors.foreground,
    fontFamily: fonts.regular,
    fontSize: 17,
  },
  list: { paddingBottom: 48 },
  option: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  city: { flexShrink: 1 },
  code: { color: colors.muted },
  message: { alignItems: "center", gap: 8, padding: 32 },
  error: { flexDirection: "row", alignItems: "center", gap: 8 },
  errorText: { flexShrink: 1, color: colors.error },
  link: { minWidth: 44, minHeight: 44, justifyContent: "center" },
  linkText: { color: colors.accent },
  pressed: { opacity: 0.6 },
});
