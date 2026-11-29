import { describe, expect, it } from "vitest";
import { amountSchema, normalizePhone, phoneSchema } from "@/lib/validation";

describe("phone normalisation", () => {
  it("accepts every shape a member might type", () => {
    const expected = "254712345678";
    expect(normalizePhone("0712345678")).toBe(expected);
    expect(normalizePhone("712345678")).toBe(expected);
    expect(normalizePhone("254712345678")).toBe(expected);
    expect(normalizePhone("+254 712 345 678")).toBe(expected);
    expect(normalizePhone("0712-345-678")).toBe(expected);
  });

  it("rejects numbers that cannot receive M-Pesa", () => {
    expect(normalizePhone("0212345678")).toBeNull();
    expect(normalizePhone("0712345")).toBeNull();
    expect(normalizePhone("")).toBeNull();
  });

  it("stores the canonical form through the schema", () => {
    expect(phoneSchema.parse("0712 345 678")).toBe("254712345678");
    expect(() => phoneSchema.parse("12345")).toThrow();
  });
});

describe("amounts", () => {
  it("accepts positive amounts and rounds to cents", () => {
    expect(amountSchema.parse("1000")).toBe(1000);
    expect(amountSchema.parse("99.999")).toBe(100);
  });

  it("refuses zero, negatives and absurd totals", () => {
    expect(() => amountSchema.parse("0")).toThrow();
    expect(() => amountSchema.parse("-50")).toThrow();
    expect(() => amountSchema.parse("9999999")).toThrow();
  });
});
