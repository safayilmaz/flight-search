import { SymbolView } from "expo-symbols";
import {
  Text as NativeText,
  StyleSheet,
  type TextProps,
  View,
} from "react-native";
import { colors, fonts } from "../theme";

// React Native has no font for the whole app
export function Text({ style, ...props }: TextProps) {
  return (
    <NativeText
      {...props}
      style={[
        { color: colors.foreground, fontFamily: fonts.regular, fontSize: 17 },
        style,
      ]}
    />
  );
}

export function ErrorText({ children }: { children: string }) {
  return (
    <View role="alert" accessible style={styles.error}>
      <SymbolView
        name={{ ios: "exclamationmark.circle", android: "error" }}
        tintColor={colors.error}
      />
      <Text style={styles.errorText}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  error: { flexDirection: "row", alignItems: "center", gap: 8 },
  errorText: { flexShrink: 1, color: colors.error },
});
