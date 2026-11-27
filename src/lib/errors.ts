import { ZodError } from "zod";

/**
 * One readable sentence for a failed action.
 *
 * Zod errors stringify as JSON, which is unreadable in a redirect query, so
 * these are flattened to their issue messages. Everything else keeps its own
 * message; unknown values fall back to the caller's wording.
 */
export function messageOf(error: unknown, fallback: string): string {
  if (error instanceof ZodError) {
    const messages = error.issues.map((issue) => issue.message).filter(Boolean);
    return messages.length > 0 ? messages.join("; ") : fallback;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
