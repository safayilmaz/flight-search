import { Figtree_400Regular } from "@expo-google-fonts/figtree/400Regular";
import { Figtree_700Bold } from "@expo-google-fonts/figtree/700Bold";
import { useFonts } from "expo-font";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { Appearance } from "react-native";
import { colors, fonts } from "../theme";

// In Expo Go, app.json does not reach the calendar and the keyboard
Appearance.setColorScheme("dark");

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.background,
    card: colors.background,
  },
};

export default function Layout() {
  const [hasFonts, fontError] = useFonts({
    [fonts.regular]: Figtree_400Regular,
    [fonts.bold]: Figtree_700Bold,
  });
  if (!hasFonts && !fontError) {
    return null;
  }

  return (
    <ThemeProvider value={theme}>
      <Stack
        screenOptions={{
          headerTitleAlign: "center",
          headerTitleStyle: { fontFamily: fonts.bold },
          // On iOS, the header gets its colour only when the page moves up
          headerTransparent: { ios: true },
          headerStyle: { backgroundColor: colors.background },
          headerLargeStyle: { backgroundColor: "transparent" },
          headerShadowVisible: false,
          headerTintColor: colors.foreground,
          headerBackButtonDisplayMode: "minimal",
        }}
      >
        <Stack.Screen
          name="index"
          options={{
            title: "Flight search",
            headerLargeTitleEnabled: true,
            headerLargeTitleStyle: { fontFamily: fonts.bold },
            // iOS 26 draws this colour over the large title
            headerStyle: undefined,
          }}
        />
        <Stack.Screen name="flights" options={{ title: "" }} />
        <Stack.Screen name="flight" options={{ title: "Flight details" }} />
      </Stack>
    </ThemeProvider>
  );
}
