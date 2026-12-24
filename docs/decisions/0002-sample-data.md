# 2. Sample data

## Context

The airline is made up, so there are no real flights to show. A fixed list of flights would soon be in the past, and random prices would look wrong. The database also has to stay small, because a free Supabase project can hold 500 MB.

## Decision

- A small program, `Flights.Generator`, creates the flights from a timetable with 72 flights a day.
- Flight numbers start with ZZ. No airline uses this code in the lists on Wikipedia and Wikidata.
- The price depends on the distance, the weekday and the days left. Closer to departure the price goes up and there are fewer seats.
- A hash of the flight ID adds a small difference between flights, so two runs on the same day give the same result.
- The program fills today and the next 332 days. The search will allow 330 days, so a late run leaves no empty days.
- It deletes flights older than 30 days. A run saves everything or nothing.

## Consequences

- The program has to run every day. A scheduled GitHub Actions workflow does this.
- Prices change in five steps, when fewer than 60, 30, 14, 7 and 3 days are left.
- After 46 daily runs in a test there were about 26,000 flights. They took about 6 MB with the indexes, so size is not a problem.
