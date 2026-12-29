import { parseLvr } from "@livrodafloresta/lvr";
import type { Hinario } from "./types";

/**
 * Reads the text of a `.lvr` file into what the print layout needs. Throws
 * `LvrParseError` for a file that is no hinário. The hinos keep the order of the file.
 */
export function parseHinario(text: string): Hinario {
  const { document } = parseLvr(text);
  return {
    title: document.title,
    recebidopor: document.recebidopor,
    songs: document.hinos.map((hino) => ({
      key: hino.key,
      hinarioNumber: hino.hnumero,
      title: hino.title,
      recebidopor: hino.recebidopor,
      ofereceupara: hino.ofereceupara || undefined,
      notation: hino.notation || undefined,
      words: hino.stanzas,
    })),
  };
}
