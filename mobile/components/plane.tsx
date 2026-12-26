import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  View,
} from "react-native";
import { colors } from "../theme";
import { Text } from "./text";

// Not defined until the phone answers
export function useIsCalm() {
  const [isCalm, setIsCalm] = useState<boolean>();
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setIsCalm);
    const change = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setIsCalm,
    );
    return () => change.remove();
  }, []);
  return isCalm;
}

// The same curves as on the website
const steps = Array.from({ length: 23 }, (_, index) => index / 22);
const run = Easing.bezier(0.45, 0, 0.8, 0.6);
const climb = (part: number) => Easing.in(Easing.ease)(Math.max(part, 0));
const tilt = (part: number) =>
  Easing.inOut(Easing.ease)(Math.min(Math.max(part, 0), 1));

export function Loading() {
  const [isSlow, setIsSlow] = useState(false);
  const [time] = useState(() => new Animated.Value(0));
  const isCalm = useIsCalm();

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), 1000);
    const takeOff = Animated.loop(
      Animated.timing(time, {
        toValue: 1,
        duration: 2200,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    takeOff.start();
    return () => {
      clearTimeout(timer);
      takeOff.stop();
    };
  }, [time]);

  // The phone knows only straight lines between the steps
  const move = <Value extends number | string>(
    getValue: (step: number) => Value,
  ) =>
    time.interpolate({ inputRange: steps, outputRange: steps.map(getValue) });
  const takeOffStyle = {
    opacity: time.interpolate({
      inputRange: [0, 0.1, 0.85, 1],
      outputRange: [0, 1, 1, 0],
    }),
    transform: [
      { translateX: move((step) => -120 + 310 * run(step)) },
      { translateY: move((step) => -44 * climb((step - 0.55) / 0.45)) },
      { rotate: move((step) => `${-12 * tilt((step - 0.45) / 0.25)}deg`) },
    ],
  };

  return (
    <>
      <View style={styles.runway}>
        {isCalm !== undefined && (
          <Animated.Image
            source={require("./plane.png")}
            style={[styles.plane, !isCalm && takeOffStyle]}
          />
        )}
      </View>
      <Text style={styles.text}>
        {isSlow
          ? "Starting the server, please wait…"
          : "Searching for flights…"}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  text: { color: colors.muted },
  runway: {
    width: 320,
    maxWidth: "100%",
    height: 80,
    alignItems: "center",
    justifyContent: "flex-end",
    borderBottomWidth: 1,
    borderColor: colors.control,
  },
  // The wheels are at 46, 36
  plane: { width: 96, height: 36, transformOrigin: [46, 36, 0] },
});
