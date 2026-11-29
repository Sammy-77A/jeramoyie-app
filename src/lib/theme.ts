/** Shared by the server layouts and the client toggle, so no Node-only imports here. */
export const THEME_COOKIE = "jm_theme";

export type Theme = "system" | "light" | "dark";

export const THEMES: Theme[] = ["system", "light", "dark"];

export function isTheme(value: unknown): value is Theme {
  return value === "system" || value === "light" || value === "dark";
}
