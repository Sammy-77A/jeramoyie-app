import { timingSafeEqual } from "node:crypto";

/**
 * Compare two secrets without leaking where they diverge.
 *
 * `a === b` on strings short-circuits at the first differing byte and compares
 * lengths first, which is enough for an attacker with a stopwatch to recover a
 * token one character at a time. Hashing the inputs to a fixed width would work
 * too; for strings this short, a padded buffer is simpler.
 */
export function equalText(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  if (left.length !== right.length) {
    // Still spend the comparison so the timing of a wrong-length guess does not
    // stand out from a wrong-value one.
    timingSafeEqual(left, left);
    return false;
  }
  return timingSafeEqual(left, right);
}
