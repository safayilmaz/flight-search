import { SymbolView, type SymbolViewProps } from "expo-symbols";
import {
  Pressable,
  type PressableProps,
  StyleSheet,
  View,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import { colors } from "../theme";
import { Text } from "./text";

export function Row({
  icon,
  label,
  style,
  children,
  ...props
}: ViewProps & { icon: SymbolViewProps["name"]; label?: string }) {
  return (
    <View {...props} style={[styles.row, style]}>
      <SymbolView name={icon} size={24} tintColor={colors.muted} />
      {label && <Text style={styles.label}>{label}</Text>}
      {children}
    </View>
  );
}

export function RoundButton({
  icon,
  style,
  ...props
}: Omit<PressableProps, "style"> & {
  icon: SymbolViewProps["name"];
  style?: ViewStyle;
}) {
  return (
    <Pressable
      {...props}
      style={({ pressed }) => [
        styles.roundButton,
        style,
        pressed && styles.pressed,
      ]}
    >
      <SymbolView
        name={icon}
        size={18}
        tintColor={props.disabled ? colors.control : colors.accent}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
  label: { flexGrow: 1, color: colors.muted },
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
  pressed: { opacity: 0.6 },
});
