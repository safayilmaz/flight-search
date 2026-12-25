import { Stack } from "expo-router";
import { colors } from "../theme";

export default function Layout() {
  return (
    <Stack
      screenOptions={{
        headerLargeTitleEnabled: true,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.foreground,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: "Airports" }} />
    </Stack>
  );
}
