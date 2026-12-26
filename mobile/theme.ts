import type { ViewStyle } from "react-native";

export const colors = {
  background: "#0B0B0C",
  foreground: "#F5F5F7",
  muted: "#CBC9D0",
  passive: "#B3ADAF",
  red: "#CF2338",
  redPressed: "#A51A2C",
  onRed: "#FFFFFF",
  accent: "#F4808A",
  line: "rgba(255,255,255,0.10)",
  control: "#7E7276",
  error: "#F5B942",
  cheapest: "#7FD6A8",
};

export const cardGradient =
  "linear-gradient(135deg, #151315, #1C1719, #26191C)";

export const card: ViewStyle = {
  borderWidth: 1,
  borderColor: colors.line,
  borderRadius: 12,
  experimental_backgroundImage: cardGradient,
};

export const fonts = { regular: "Figtree", bold: "Figtree-Bold" };
