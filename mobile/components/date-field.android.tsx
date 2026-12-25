import { DateTimePicker } from "@expo/ui/community/datetime-picker";
import { useState } from "react";
import { Pressable } from "react-native";
import type { DateFieldProps } from "./date-field";
import { Text } from "./text";
import { colors, fonts } from "../theme";

// This picker reads the local day, so every date is noon on the phone
const toLocalDate = (date: string) => new Date(`${date}T12:00`);

export function DateField({ date, min, max, onChange }: DateFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const title = toLocalDate(date).toLocaleDateString("en-GB", {
    dateStyle: "medium",
  });

  return (
    <>
      <Pressable
        role="button"
        aria-label={`Date, ${title}`}
        onPress={() => setIsOpen(true)}
        style={({ pressed }) => ({
          minHeight: 44,
          justifyContent: "center",
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Text style={{ color: colors.accent, fontFamily: fonts.bold }}>
          {title}
        </Text>
      </Pressable>
      {isOpen && (
        <DateTimePicker
          value={toLocalDate(date)}
          minimumDate={toLocalDate(min)}
          maximumDate={toLocalDate(max)}
          accentColor={colors.accent}
          themeVariant="dark"
          onValueChange={(_, day) => {
            setIsOpen(false);
            onChange(day.toLocaleDateString("sv-SE"));
          }}
          onDismiss={() => setIsOpen(false)}
        />
      )}
    </>
  );
}
