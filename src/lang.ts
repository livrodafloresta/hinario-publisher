/**
 * UI language. Driven by the URL: /print/ is English, /print/pt/ is Portuguese,
 * /print/es/ is Spanish (Spain); each shell passes ?lang= to the app iframe.
 * No storage, no runtime switching.
 */

export type Lang = "en" | "pt" | "es";

/** One value per language; every site lists all three, so none falls back silently. */
export function pick<T>(lang: Lang, v: { en: T; pt: T; es: T }): T {
  return v[lang];
}

export function readPrintLangFromQuery(): Lang | null {
  if (typeof window === "undefined") return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("lang");
    if (q === "en" || q === "pt" || q === "es") return q;
  } catch {
    /* ignore */
  }
  return null;
}

/**
 * Fallback for the embedded app: the shell around us declares the language on
 * <html lang>. Needed because some static servers drop the query string when
 * they redirect "app.html" to its clean URL.
 */
function readLangFromEmbeddingShell(): Lang | null {
  if (typeof window === "undefined") return null;
  try {
    const parent = window.parent;
    if (!parent || parent === window) return null;
    const declared = parent.document.documentElement.lang.toLowerCase();
    if (declared.startsWith("pt")) return "pt";
    if (declared.startsWith("es")) return "es";
    if (declared.startsWith("en")) return "en";
  } catch {
    /* cross-origin embed */
  }
  return null;
}

export function detectInitialLang(): Lang {
  const fromQuery = readPrintLangFromQuery();
  if (fromQuery) return fromQuery;
  const fromShell = readLangFromEmbeddingShell();
  if (fromShell) return fromShell;
  if (typeof navigator !== "undefined") {
    const primary =
      (navigator.languages && navigator.languages[0]) || navigator.language || "";
    if (primary.toLowerCase().startsWith("pt")) return "pt";
    if (primary.toLowerCase().startsWith("es")) return "es";
  }
  return "en";
}
