import assert from "node:assert/strict";
import { test } from "node:test";
import { computeBuildSheetStats } from "../src/buildSheetStats.ts";
import { imposePages } from "../src/imposition.ts";
import { DEFAULT_SETTINGS } from "../src/settings.ts";

const modes = [true, false].flatMap((sequential) =>
  [true, false].map((duplex) => ({ sequential, duplex }))
);

test("every page is printed exactly once", () => {
  for (const mode of modes) {
    for (let n = 1; n <= 70; n++) {
      const used = imposePages(n, mode).flatMap((s) => [...s.front, ...(s.back ?? [])]);
      assert.deepEqual(
        used.filter((i) => i != null).sort((a, b) => a - b),
        Array.from({ length: n }, (_, i) => i),
        `${n} pages, ${JSON.stringify(mode)}`
      );
    }
  }
});

test("sequential order fills sheet after sheet", () => {
  assert.deepEqual(imposePages(6, { sequential: true, duplex: false }), [
    { front: [0, 1, 2, 3], back: null },
    { front: [4, 5, null, null], back: null },
  ]);
});

/** Cuts the printed pile into its four stacks and reads them from the top, as a binder does. */
function cutAndStack(sheets) {
  // Seen from behind, a sheet flipped on the long edge has left and right swapped.
  const behind = [1, 0, 3, 2];
  return [0, 1, 2, 3].flatMap((slot) =>
    sheets.flatMap((s) => (s.back ? [s.front[slot], s.back[behind[slot]]] : [s.front[slot]]))
  );
}

test("cut & stack is in reading order after cutting", () => {
  for (const duplex of [false, true]) {
    for (let n = 8; n <= 70; n++) {
      const order = cutAndStack(imposePages(n, { sequential: false, duplex })).filter((i) => i != null);
      assert.deepEqual(order, Array.from({ length: n }, (_, i) => i), `${n} pages, duplex ${duplex}`);
    }
  }
});

test("the sheet count matches the sheets", () => {
  for (const isDuplex of [false, true]) {
    for (let n = 1; n <= 70; n++) {
      const stats = computeBuildSheetStats(n, { ...DEFAULT_SETTINGS, pageSize: "A6", isDuplex });
      const sheets = imposePages(n, { sequential: true, duplex: isDuplex && n >= 8 });
      assert.equal(stats.a4Sheets, sheets.length);
    }
  }
});
