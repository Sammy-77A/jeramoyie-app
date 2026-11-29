import "server-only";
import { cookies } from "next/headers";
import { THEME_COOKIE, isTheme, type Theme } from "@/lib/theme";

/**
 * System is the default and is stored as no choice at all, so a first visit —
 * or a cleared cookie — always follows the device.
 */
export async function readTheme(): Promise<Theme> {
  const jar = await cookies();
  const value = jar.get(THEME_COOKIE)?.value;
  return isTheme(value) ? value : "system";
}
