import { useState } from "react";
import { addDays } from "../../../shared/format";
import { AirportFields } from "./airport-fields";
import { Field, controlProps } from "./fields";
import { Trip } from "./search-query";

export function SearchFields({
  search,
  tomorrow,
  errors,
}: {
  search: Trip | null;
  tomorrow: string;
  errors: Record<string, string[]>;
}) {
  const [isRoundTrip, setIsRoundTrip] = useState(
    search?.returnDate !== undefined,
  );
  const [date, setDate] = useState(search?.date ?? tomorrow);
  const [returnDate, setReturnDate] = useState(search?.returnDate);

  return (
    <div className="contents">
      <fieldset className="col-span-full flex gap-6">
        <legend className="sr-only">Trip</legend>
        {["One-way", "Round trip"].map((title, index) => (
          <label key={title} className="flex items-center gap-2 py-1">
            <input
              type="radio"
              name="trip"
              form="none"
              checked={isRoundTrip === (index === 1)}
              onChange={() => setIsRoundTrip(index === 1)}
              className="size-4 accent-red"
            />
            {title}
          </label>
        ))}
      </fieldset>
      <AirportFields
        from={search?.from ?? ""}
        to={search?.to ?? ""}
        errors={errors}
      />
      <Field
        name="date"
        label={isRoundTrip ? "Departure date" : "Date"}
        error={errors.date?.[0]}
      >
        <input
          {...controlProps("date", errors.date?.[0])}
          type="date"
          name="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </Field>
      {isRoundTrip && (
        <Field
          name="returnDate"
          label="Return date"
          error={errors.returnDate?.[0]}
        >
          <input
            {...controlProps("returnDate", errors.returnDate?.[0])}
            type="date"
            name="returnDate"
            value={returnDate ?? addDays(date, 7)}
            onChange={(event) => setReturnDate(event.target.value)}
          />
        </Field>
      )}
      <Field
        name="passengers"
        label="Passengers"
        error={errors.passengers?.[0]}
      >
        <select
          {...controlProps("passengers", errors.passengers?.[0])}
          name="passengers"
          defaultValue={String(search?.passengers ?? 1)}
        >
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((count) => (
            <option key={count}>{count}</option>
          ))}
        </select>
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          className="pointer-events-none absolute top-11 right-3 size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="m3 6 5 5 5-5" />
        </svg>
      </Field>
    </div>
  );
}
