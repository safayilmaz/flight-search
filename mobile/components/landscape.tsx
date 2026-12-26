import { Image, StyleSheet, useWindowDimensions } from "react-native";

// Starts higher than the page, so it is also behind the header
export function Landscape({ top = -144 }: { top?: number }) {
  const { width } = useWindowDimensions();
  return (
    <Image
      source={require("../assets/landscape.webp")}
      style={[styles.picture, { top, width, height: Math.max(width, 480) }]}
    />
  );
}

const styles = StyleSheet.create({
  // In the middle, because the pages have space on both sides
  picture: { position: "absolute", alignSelf: "center" },
});
