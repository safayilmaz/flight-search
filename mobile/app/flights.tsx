import { Stack, router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import {
  ApiError,
  type FlightPage,
  type FlightSearch,
  searchFlights,
} from "../../web/api/client";
import { formatDay, getErrorText, sorts } from "../../web/api/format";
import { CheapestDays } from "../components/cheapest-days";
import { FlightCard } from "../components/flight-card";
import { Loading } from "../components/plane";
import { ErrorText, Text } from "../components/text";
import { colors, fonts } from "../theme";

// The first search shows the plane, sorting and refreshing keep the old list
type SearchRequest = {
  kind: "search" | "sort" | "refresh";
  date: string;
  sort?: FlightSearch["sort"];
  refreshes: number;
};
type Result = { page?: FlightPage; error?: unknown };

// Long enough to see the plane, like on the website
const planeTime = 600;

export default function FlightsScreen() {
  const { title, from, to, ...params } =
    useLocalSearchParams<
      Record<"title" | "from" | "to" | "date" | "passengers", string>
    >();
  const passengers = Number(params.passengers);
  const [request, setRequest] = useState<SearchRequest>({
    kind: "search",
    date: params.date,
    refreshes: 0,
  });
  const { date, sort } = request;
  const [answer, setAnswer] = useState<Result & { request: SearchRequest }>();

  const isWaiting = answer?.request !== request;
  const isSearching =
    isWaiting && (request.kind === "search" || answer?.request.date !== date);
  const page = isSearching ? undefined : answer?.page;

  useEffect(() => {
    const controller = new AbortController();
    const planeEnd = new Promise((resolve) =>
      setTimeout(resolve, request.kind === "search" ? planeTime : 0),
    );
    searchFlights(
      { from, to, passengers, date: request.date, sort: request.sort },
      controller.signal,
    )
      .then(
        (page): Result => ({ page }),
        (error: unknown): Result => ({ error }),
      )
      .then(async (result) => {
        await planeEnd;
        if (!controller.signal.aborted) {
          setAnswer({ ...result, request });
          AccessibilityInfo.announceForAccessibilityWithOptions(
            result.page
              ? getSummary(result.page, passengers)
              : getErrorMessage(result.error),
            { queue: true },
          );
        }
      });
    return () => controller.abort();
  }, [from, to, passengers, request]);

  function chooseDay(date: string) {
    setRequest({ ...request, kind: "search", date });
    // The form reads its date from here
    router.setParams({ date });
  }

  return (
    <>
      <Stack.Screen options={{ title }} />
      <FlatList
        data={page?.items}
        keyExtractor={({ id }) => id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.page}
        refreshing={isWaiting && request.kind === "refresh"}
        onRefresh={() =>
          setRequest({
            ...request,
            kind: "refresh",
            refreshes: request.refreshes + 1,
          })
        }
        renderItem={({ item }) => (
          <FlightCard
            flight={item}
            passengers={passengers}
            isPale={isWaiting && request.kind === "sort"}
          />
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            <CheapestDays
              from={from}
              to={to}
              date={date}
              passengers={passengers}
              refreshes={request.refreshes}
              onChoose={chooseDay}
            />
            <Text role="heading" style={styles.day}>
              {formatDay(date)}
            </Text>
            {page && page.totalCount > 0 && (
              <Text style={styles.muted}>{getSummary(page, passengers)}</Text>
            )}
            {page && page.totalCount > 1 && (
              <SortButtons
                sort={sort}
                onChange={(sort) =>
                  setRequest({ ...request, kind: "sort", sort })
                }
              />
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.message}>
            {isSearching ? (
              <Loading />
            ) : page ? (
              <>
                <Text role="heading" style={styles.messageTitle}>
                  No flights found
                </Text>
                <Text style={styles.muted}>Try another date or route.</Text>
              </>
            ) : (
              <>
                <Text role="heading" style={styles.messageTitle}>
                  The search did not work
                </Text>
                <ErrorText>{getErrorMessage(answer?.error)}</ErrorText>
                <Pressable
                  role="button"
                  onPress={() => setRequest({ ...request, kind: "search" })}
                  style={({ pressed }) => [
                    styles.button,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.link}>Try again</Text>
                </Pressable>
              </>
            )}
          </View>
        }
      />
    </>
  );
}

function getSummary({ totalCount }: FlightPage, passengers: number) {
  if (totalCount === 0) {
    return "No flights found. Try another date or route.";
  }

  const flights = `${totalCount} ${totalCount === 1 ? "flight" : "flights"}`;
  return passengers === 1
    ? `${flights} for 1 passenger.`
    : `${flights} for ${passengers} passengers. Prices are per passenger.`;
}

function getErrorMessage(error: unknown) {
  if (!(error instanceof ApiError)) {
    return "The app can't reach the server. Check your internet connection and try again.";
  }

  // For example a date from yesterday, when the app was open all night
  const [fieldError] = Object.values(error.fieldErrors).flat();
  return fieldError ?? getErrorText(error);
}

function SortButtons({
  sort,
  onChange,
}: {
  sort: FlightSearch["sort"];
  onChange: (sort: FlightSearch["sort"]) => void;
}) {
  return (
    <View role="radiogroup" aria-label="Sort by" style={styles.sorts}>
      {sorts.map((option) => {
        const isChosen = option.sort === sort;
        return (
          <Pressable
            key={option.title}
            role="radio"
            aria-label={option.title}
            aria-checked={isChosen}
            onPress={() => !isChosen && onChange(option.sort)}
            style={({ pressed }) => [
              styles.button,
              styles.sort,
              isChosen && styles.chosen,
              pressed && styles.pressed,
            ]}
          >
            {isChosen && (
              <SymbolView
                name={{ ios: "checkmark", android: "check" }}
                size={16}
                tintColor={colors.foreground}
              />
            )}
            <Text style={[styles.sortText, !isChosen && styles.muted]}>
              {option.title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 12, padding: 16, paddingBottom: 48 },
  header: { gap: 4 },
  day: { fontFamily: fonts.bold, fontSize: 22 },
  muted: { color: colors.muted },
  sorts: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  button: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.control,
    borderRadius: 8,
  },
  sort: { flexDirection: "row", flexGrow: 1, gap: 6 },
  sortText: { fontSize: 15 },
  chosen: { borderColor: colors.red },
  pressed: { opacity: 0.6 },
  message: { alignItems: "center", gap: 12, paddingVertical: 48 },
  messageTitle: { fontFamily: fonts.bold, fontSize: 20 },
  link: { color: colors.accent },
});
