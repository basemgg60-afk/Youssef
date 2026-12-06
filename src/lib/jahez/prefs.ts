export type Locale = "ar" | "en";
export type ThemeName = "dark" | "light";

export type Prefs = {
  locale: Locale;
  theme: ThemeName;
  tips: boolean;
};

export const defaultPrefs: Prefs = { locale: "ar", theme: "dark", tips: true };
const KEY = "jahez-prefs";

export function readPrefs(): Prefs {
  if (typeof window === "undefined") return defaultPrefs;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}") as Partial<Prefs>;
    return {
      locale: raw.locale === "en" ? "en" : "ar",
      theme: raw.theme === "light" ? "light" : "dark",
      tips: raw.tips !== false,
    };
  } catch {
    return defaultPrefs;
  }
}

export function applyPrefs(prefs: Prefs) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.lang = prefs.locale === "en" ? "en" : "ar";
  root.dir = prefs.locale === "en" ? "ltr" : "rtl";
  root.classList.toggle("light", prefs.theme === "light");
}

export function writePrefs(partial: Partial<Prefs>) {
  const next = { ...readPrefs(), ...partial };
  localStorage.setItem(KEY, JSON.stringify(next));
  applyPrefs(next);
  window.dispatchEvent(new CustomEvent("jahez-prefs"));
  return next;
}
