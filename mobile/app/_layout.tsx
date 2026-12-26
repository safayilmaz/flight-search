import { Figtree_400Regular } from "@expo-google-fonts/figtree/400Regular";
import { Figtree_700Bold } from "@expo-google-fonts/figtree/700Bold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { colors, fonts } from "../theme";

export default function Layout() {
  const [hasFonts, fontError] = useFonts({
    [fonts.regular]: Figtree_400Regular,
    [fonts.bold]: Figtree_700Bold,
  });
  if (!hasFonts && !fontError) {
    return null;
  }

  return (
    <Stack
      screenOptions={{
        headerLargeTitleEnabled: true,
        headerLargeTitleStyle: { fontFamily: fonts.bold },
        headerTitleStyle: { fontFamily: fonts.bold },
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.foreground,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: "Flight search" }} />
      <Stack.Screen
        name="flights"
        options={{ title: "", headerLargeTitleEnabled: false }}
      />
      <Stack.Screen
        name="flight"
        options={{ title: "Flight details", headerLargeTitleEnabled: false }}
      />
    </Stack>
  );
}
