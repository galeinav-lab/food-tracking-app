import { useSyncExternalStore } from "react";

// Theme choice (mode + accent), saved per device in localStorage. Not Redux:
// only auth lives there, and logout must not reset it. index.css holds the
// tokens; this file only sets data-theme / data-accent on <html>.
// The pre-paint script in public/index.html repeats readThemePrefs + applyTheme
// in plain JS so the first frame is already themed. Keep the two in sync.

export type ThemeMode = "light" | "dark" | "system";
export type ThemeAccent = "lime" | "blue" | "purple" | "orange";

export interface ThemePrefs {
    mode: ThemeMode;
    accent: ThemeAccent;
}

export const THEME_MODES: ThemeMode[] = ["light", "dark", "system"];
export const THEME_ACCENTS: ThemeAccent[] = ["lime", "blue", "purple", "orange"];

const STORAGE_KEY = "ft_theme";
const DEFAULT_PREFS: ThemePrefs = { mode: "light", accent: "lime" };
const darkQuery = typeof window !== "undefined" ? window.matchMedia?.("(prefers-color-scheme: dark)") : undefined;

let current: ThemePrefs = readThemePrefs();
const listeners = new Set<() => void>();

// Anything unreadable or unknown falls back to the default, field by field.
function readThemePrefs(): ThemePrefs {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
        return {
            mode: THEME_MODES.includes(saved.mode) ? saved.mode : DEFAULT_PREFS.mode,
            accent: THEME_ACCENTS.includes(saved.accent) ? saved.accent : DEFAULT_PREFS.accent,
        };
    }
    catch {
        return DEFAULT_PREFS;
    }
}

function resolveMode(mode: ThemeMode): "light" | "dark" {
    if (mode === "system") return darkQuery?.matches ? "dark" : "light";
    return mode;
}

function applyTheme(prefs: ThemePrefs): void {
    const root = document.documentElement;
    root.dataset.theme = resolveMode(prefs.mode);
    root.dataset.accent = prefs.accent;
    // The pre-paint script paints the canvas inline until the CSS loads; from here
    // the --bg token owns it, or a later switch to light would stay dark.
    root.style.removeProperty("background-color");

    // Browser chrome matches the canvas. Read after the attributes change so it
    // is the token's value for the new theme, not a second copy of the hex.
    const meta = document.querySelector('meta[name="theme-color"]');
    const bg = getComputedStyle(root).getPropertyValue("--bg").trim();
    if (meta && bg) meta.setAttribute("content", bg);
}

// Called once at startup: applies the saved theme and follows the phone's
// light/dark switch live while the mode is "system".
export function initTheme(): void {
    applyTheme(current);
    darkQuery?.addEventListener("change", () => {
        if (current.mode === "system") applyTheme(current);
    });
}

// Applies instantly; there is no save button.
export function setThemePrefs(change: Partial<ThemePrefs>): void {
    current = { ...current, ...change };
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    }
    catch {
        // Storage full or blocked (private mode): the theme still applies for this visit.
    }
    applyTheme(current);
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function getSnapshot(): ThemePrefs {
    return current;
}

export function useThemePrefs(): ThemePrefs {
    return useSyncExternalStore(subscribe, getSnapshot);
}
