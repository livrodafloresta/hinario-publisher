import type { Stanza } from "@livrodafloresta/lvr";

export interface HinarioSong {
  /** Unique in this session, for React lists. */
  key: string;
  /** Printed verbatim; may be alphanumeric ("1a"). Order comes from the array, not this. */
  hinarioNumber: string;
  title: string;
  recebidopor: string;
  /** "Offered to" dedication, name only */
  ofereceupara?: string;
  /** Musical/form notation of the whole hino */
  notation?: string;
  words: Stanza[];
}

export interface Hinario {
  title: string;
  recebidopor: string;
  songs: HinarioSong[];
}
