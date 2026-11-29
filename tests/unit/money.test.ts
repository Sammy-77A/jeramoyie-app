import { describe, expect, it } from "vitest";
import { decimal, formatKes, toNumber } from "@/lib/money";

describe("money", () => {
  it("formats shillings with two decimals", () => {
    expect(formatKes(1500)).toBe("KSh 1,500.00");
    expect(formatKes("250.5")).toBe("KSh 250.50");
  });

  it("never prints NaN to a member", () => {
    expect(formatKes(undefined)).toBe("KSh 0.00");
    expect(formatKes("not a number")).toBe("KSh 0.00");
  });

  it("rounds to the precision Postgres columns accept", () => {
    expect(decimal(10.005)).toBe("10.01");
    expect(decimal(10.004)).toBe("10.00");
    expect(decimal(0.1 + 0.2)).toBe("0.30");
  });

  it("treats null and garbage as zero", () => {
    expect(toNumber(null)).toBe(0);
    expect(toNumber("42.5")).toBe(42.5);
    expect(toNumber("abc")).toBe(0);
  });
});
