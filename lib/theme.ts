const THEME_STORAGE_KEY = "erp-theme";

export function getStoredThemeIsDark(): boolean {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "dark";
  } catch {
    return false;
  }
}

export function applyDocumentTheme(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, dark ? "dark" : "light");
  } catch {
    // ignore storage errors
  }
}

/** Instant theme switch — no fade / delay. */
export function toggleThemeWithTransition(nextDark: boolean): void {
  applyDocumentTheme(nextDark);
}
