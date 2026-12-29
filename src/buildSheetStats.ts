import type { HinarioSettings } from "./settings";
import { MIN_DUPLEX_PAGES } from "./imposition.ts";

export interface BuildSheetStats {
  /** Logical booklet pages (A6 or A4 depending on settings). */
  bookletPages: number;
  /**
   * Physical A4 sheets to print: simplex = one page per face; duplex = two
   * logical pages per sheet (A4 one-up) or 8 booklet pages per sheet pair (A6 4-up).
   */
  a4Sheets: number;
  /** Label for the first count (A6 or A4 pages). */
  bookletLabel: "A6" | "A4";
}

/**
 * How many A4 sheets are needed for this build, given imposition settings.
 */
export function computeBuildSheetStats(
  bookletPages: number,
  settings: HinarioSettings
): BuildSheetStats {
  const n = bookletPages;
  if (settings.pageSize === "A4") {
    // One logical page per sheet face; duplex uses both faces → half as many sheets.
    const a4Sheets = settings.isDuplex ? Math.ceil(n / 2) : n;
    return {
      bookletPages: n,
      a4Sheets,
      bookletLabel: "A4",
    };
  }
  // A6 booklet: always 4-up (or 8-up duplex); sheet count same for sequential vs cut-stack
  const duplex4Up = settings.isDuplex && n >= MIN_DUPLEX_PAGES;
  const a4Sheets = duplex4Up ? Math.ceil(n / 8) : Math.ceil(n / 4);
  return {
    bookletPages: n,
    a4Sheets,
    bookletLabel: "A6",
  };
}
