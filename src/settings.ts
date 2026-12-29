/**
 * Layout and print settings for Hinario PDF generation.
 */

/** Booklet page dimensions (each logical page in the hinario). */
export type BookletPageSize = "A6" | "A4";

/** Physical sheet sent to the printer (fixed A4 for 4-up). */
export type TargetPaperSize = "A4";

export type BindingType = "staple" | "ring";

export type PageOrdering = "sequential" | "cutStack";

export type DuplexStrategy = "auto" | "manual";

export type DuplexPass = "all" | "odd" | "even";

export interface HinarioSettings {
  fontSizeBase: number;
  fontScale: number;
  /** Final size of each booklet page (A6 = small booklet; A4 = full sheet per page). */
  pageSize: BookletPageSize;
  bindingType: BindingType;
  isDuplex: boolean;
  /** How double-sided printing is handled: printer duplex or manual two-pass. */
  duplexStrategy: DuplexStrategy;
  /** Current pass when duplexStrategy = "manual". */
  duplexPass: DuplexPass;
  /** Sequential = 1-up preview; Cut & stack = 4-up on A4 (only when pageSize is A6). */
  pageOrdering: PageOrdering;
  /** Registration marks on 4-up A4 sheets (print + preview). */
  showCutMarks: boolean;
}

export const DEFAULT_SETTINGS: HinarioSettings = {
  fontSizeBase: 8,
  fontScale: 1,
  pageSize: "A6",
  bindingType: "ring",
  isDuplex: false,
  duplexStrategy: "auto",
  duplexPass: "all",
  pageOrdering: "sequential",
  showCutMarks: true,
};
