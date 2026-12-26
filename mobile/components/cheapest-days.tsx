import { selectionAsync } from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import {
  type Period,
  getWeek,
  isCovered,
  loadPeriod,
} from "../../web/api/cheapest-days";
import type { DayPrice, FlightSearch } from "../../web/api/client";
import { formatPart, formatPrice } from "../../web/api/format";
import { cardGradient, colors, fonts } from "../theme";
import { useIsCalm } from "./plane";
import { Text } from "./text";

const gap = 6;
const edge = 16;

export function CheapestDays({
  from,
  to,
  date,
  passengers,
  refreshes,
  onChoose,
}: FlightSearch & { refreshes: number; onChoose: (date: string) => void }) {
  const { width, fontScale } = useWindowDimensions();
  const isCalm = useIsCalm();
  const strip = useRef<ScrollViewInstance>(null);
  // Only after a tap: how far the days are from their new place
  const [slide, setSlide] = useState<Animated.Value>();
  const [answer, setAnswer] = useState<{ period: Period; refreshes: number }>();
  const period = answer?.period;
  const isMissing = !isCovered(date, period) || answer?.refreshes !== refreshes;

  useEffect(() => {
    if (!isMissing) {
      return;
    }

    const controller = new AbortController();
    loadPeriod({ from, to, date, passengers }, period, controller.signal).then(
      (period) => {
        if (!controller.signal.aborted) {
          setAnswer({ period, refreshes });
        }
      },
    );
    return () => controller.abort();
  }, [from, to, date, passengers, period, refreshes, isMissing]);

  const days = period?.days ?? [];
  const week = getWeek(days, date);
  const position = week.findIndex((day) => day.date === date);

  const scale = Math.max(fontScale, 1);
  const size = { width: 64 * scale, height: 80 * scale };
  const step = size.width + gap;
  const end = 2 * edge + week.length * step - gap - width;
  const middle = edge + position * step + (size.width - width) / 2;
  const offset = Math.max(0, Math.min(middle, end));

  useEffect(() => {
    strip.current?.scrollTo({ x: offset, animated: slide !== undefined });
    if (slide) {
      Animated.timing(slide, {
        toValue: 0,
        duration: 180,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start();
    }
  }, [date, offset, slide]);

  function choose(chosen: string, oldPosition: number) {
    selectionAsync();
    if (isCalm === false) {
      const newPosition = getWeek(days, chosen).findIndex(
        (day) => day.date === chosen,
      );
      setSlide(new Animated.Value((oldPosition - newPosition) * step));
    }
    onChoose(chosen);
  }

  if (period && week.length === 0) {
    return null;
  }

  const start = days.findIndex((day) => day.date === week[0]?.date);
  // Without the days next to the seven, the slide leaves a hole
  const neighbours = [
    { side: styles.before, days: days.slice(Math.max(start - 3, 0), start) },
    { side: styles.after, days: days.slice(start + 7, start + 10) },
  ];
  const opacity = slide?.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: [1, 0, 1],
    extrapolate: "clamp",
  });

  return (
    <ScrollView
      ref={strip}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.strip}
      contentContainerStyle={styles.content}
    >
      <Animated.View
        style={[styles.days, slide && { transform: [{ translateX: slide }] }]}
      >
        {!period &&
          [0, 1, 2, 3, 4, 5, 6].map((position) => (
            <View key={position} style={[styles.empty, size]} />
          ))}
        {week.map((day, position) => (
          <Pressable
            key={day.date}
            role="button"
            aria-label={getLabel(day)}
            aria-selected={day.date === date}
            onPress={() => day.date !== date && choose(day.date, position)}
            style={({ pressed }) => [
              styles.day,
              size,
              day.date === date && styles.chosen,
              pressed && styles.pressed,
            ]}
          >
            <DayTexts day={day} />
          </Pressable>
        ))}
        {opacity &&
          neighbours.map(({ side, days }, index) => (
            <Animated.View
              key={index}
              aria-hidden
              pointerEvents="none"
              style={[styles.days, side, { opacity }]}
            >
              {days.map((day) => (
                <View key={day.date} style={[styles.day, size]}>
                  <DayTexts day={day} />
                </View>
              ))}
            </Animated.View>
          ))}
      </Animated.View>
    </ScrollView>
  );
}

function DayTexts({ day }: { day: DayPrice & { isCheapest?: boolean } }) {
  return (
    <>
      <Text style={styles.date}>
        {formatPart(day.date, { weekday: "short" })}{" "}
        {formatPart(day.date, { day: "numeric" })}
      </Text>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.price, day.price !== null && styles.bold]}
      >
        {day.price === null ? "–" : formatPrice(day)}
      </Text>
      <Text style={styles.cheapest}>{day.isCheapest ? "Cheapest" : " "}</Text>
    </>
  );
}

function getLabel(day: DayPrice & { isCheapest: boolean }) {
  const date = [
    formatPart(day.date, { weekday: "long" }),
    formatPart(day.date, { day: "numeric" }),
    formatPart(day.date, { month: "long" }),
  ].join(" ");
  const price = day.price === null ? "no price" : formatPrice(day, 1, "name");
  return `${date}, ${price}${day.isCheapest ? ", cheapest" : ""}`;
}

const styles = StyleSheet.create({
  // From one edge of the screen to the other
  strip: { marginHorizontal: -edge, marginBottom: 16 },
  content: { paddingHorizontal: edge },
  days: { flexDirection: "row", gap },
  day: {
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: 2,
    borderWidth: 1,
    borderColor: colors.control,
    borderRadius: 8,
    experimental_backgroundImage: cardGradient,
  },
  empty: { borderWidth: 1, borderColor: colors.line, borderRadius: 8 },
  chosen: { borderWidth: 2, borderColor: colors.red },
  pressed: { opacity: 0.6 },
  date: { fontSize: 13 },
  price: { fontSize: 16, fontVariant: ["tabular-nums"] },
  bold: { fontFamily: fonts.bold },
  cheapest: { color: colors.cheapest, fontSize: 11 },
  before: { position: "absolute", right: "100%", marginRight: gap },
  after: { position: "absolute", left: "100%", marginLeft: gap },
});
