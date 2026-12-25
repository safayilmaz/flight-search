import { Text as NativeText, type TextProps } from "react-native";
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
