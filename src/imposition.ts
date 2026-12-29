/** Which booklet page goes where on an A4 sheet that holds four A6 pages. */

/** Page indices (0-based) at top left, top right, bottom left, bottom right; null = empty. */
export type SheetSide = (number | null)[];

export interface ImposedSheet {
  front: SheetSide;
  back: SheetSide | null;
}

/** Four-up duplex needs a full sheet of eight pages; below that it prints single-sided. */
export const MIN_DUPLEX_PAGES = 8;

export function imposePages(
  pageCount: number,
  { sequential, duplex }: { sequential: boolean; duplex: boolean }
): ImposedSheet[] {
  const side = (...indices: number[]): SheetSide =>
    indices.map((i) => (i < pageCount ? i : null));
  const sheetCount = Math.ceil(pageCount / (duplex ? 8 : 4));

  return Array.from({ length: sheetCount }, (_, i) => {
    if (sequential) {
      const first = (duplex ? 8 : 4) * i;
      return {
        front: side(first, first + 1, first + 2, first + 3),
        back: duplex ? side(first + 4, first + 5, first + 6, first + 7) : null,
      };
    }
    // Cut & stack: each quarter of the sheets is one stack, so the four stacks laid on
    // each other (top left, top right, bottom left, bottom right) are in reading order.
    if (!duplex) {
      const s = sheetCount;
      return { front: side(i, i + s, i + 2 * s, i + 3 * s), back: null };
    }
    const s = 2 * sheetCount;
    const [tl, tr, bl, br] = [2 * i, 2 * i + s, 2 * i + 2 * s, 2 * i + 3 * s];
    // Flipped on the long edge, left and right swap on the back.
    return { front: side(tl, tr, bl, br), back: side(tr + 1, tl + 1, br + 1, bl + 1) };
  });
}
