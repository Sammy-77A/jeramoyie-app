import { beforeEach, describe, expect, it } from "vitest";
import { isRateLimited, recordAttempt } from "@/lib/rate-limit";
import { resetDb } from "../helpers/db";

beforeEach(resetDb);

describe("rate limiting", () => {
  it("counts only attempts inside the window", async () => {
    expect(await isRateLimited("register_ip", "10.0.0.1", 2, 60)).toBe(false);
    await recordAttempt("register_ip", "10.0.0.1");
    await recordAttempt("register_ip", "10.0.0.1");
    expect(await isRateLimited("register_ip", "10.0.0.1", 2, 60)).toBe(true);

    // A different identifier has its own budget.
    expect(await isRateLimited("register_ip", "10.0.0.2", 2, 60)).toBe(false);
    // And so does a different action.
    expect(await isRateLimited("password_reset_ip", "10.0.0.1", 2, 60)).toBe(false);
  });
});
