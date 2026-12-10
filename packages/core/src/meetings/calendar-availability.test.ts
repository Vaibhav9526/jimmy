import { expect, it } from "vitest";
import { showCalendarStatusRetry } from "./calendar-availability.js";

const empty = { data: undefined, isError: false, isFetched: true, isFetching: false };

it("keeps a failed first read retryable", () => {
  expect(showCalendarStatusRetry({ ...empty, isError: true })).toBe(true);
});

it("keeps the retry while the first read is still in flight", () => {
  expect(showCalendarStatusRetry({ ...empty, isFetching: true })).toBe(true);
  expect(showCalendarStatusRetry({ ...empty, isFetched: false, isFetching: true })).toBe(false);
});

it("stops offering retry once a successful answer arrives", () => {
  expect(
    showCalendarStatusRetry({
      data: { available: true },
      isError: false,
      isFetched: true,
      isFetching: false,
    }),
  ).toBe(false);
});

it("does not offer retry before the first fetch starts", () => {
  expect(showCalendarStatusRetry({ ...empty, isFetched: false })).toBe(false);
});
