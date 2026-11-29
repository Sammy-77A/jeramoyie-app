import { describe, expect, it } from "vitest";
import { formatDay, formatStamp, isIsoDay, weekdayOf } from "@/lib/dates";

describe("calendar days", () => {
  it("prints the day that is stored, not the UTC-shifted one", () => {
    // new Date("2026-12-20") is UTC midnight; west of Greenwich that is the 19th.
    expect(formatDay("2026-12-20")).toBe("20 Dec 2026");
    expect(formatDay("2026-01-01")).toBe("01 Jan 2026");
  });

  it("names the weekday without a timezone shift", () => {
    expect(weekdayOf("2026-12-20")).toBe("Sunday");
    expect(weekdayOf("2026-11-28")).toBe("Saturday");
  });

  it("only accepts real calendar days", () => {
    expect(isIsoDay("2026-02-28")).toBe(true);
    expect(isIsoDay("2026-02-30")).toBe(false);
    expect(isIsoDay("2026-2-3")).toBe(false);
    expect(isIsoDay("today")).toBe(false);
  });

  it("stamps a date and time for revision history", () => {
    const stamp = formatStamp(new Date(2026, 10, 29, 9, 5));
    expect(stamp).toBe("29 Nov 2026 · 09:05");
  });
});
