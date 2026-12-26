import { DatePicker, Host } from "@expo/ui/swift-ui";
import {
  datePickerStyle,
  environment,
  labelsHidden,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { colors } from "../theme";

export type DateFieldProps = {
  date: string;
  min: string;
  max: string;
  onChange: (date: string) => void;
};

// For iPhone. Android has its own file
export function DateField({ date, min, max, onChange }: DateFieldProps) {
  return (
    <Host matchContents>
      <DatePicker
        testID="date"
        title="Date"
        selection={new Date(date)}
        range={{ start: new Date(min), end: new Date(max) }}
        onDateChange={(day) => onChange(day.toISOString().slice(0, 10))}
        modifiers={[
          datePickerStyle("compact"),
          labelsHidden(),
          tint(colors.accent),
          environment("locale", "en_GB"),
          // The dates are UTC days, so the time zone of the phone cannot move them
          environment("timeZone", "UTC"),
        ]}
      />
    </Host>
  );
}
