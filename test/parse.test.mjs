import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLvr } from "@livrodafloresta/lvr";
import { parseHinario } from "../src/parseHinario.ts";
import { exampleText } from "./helpers.mjs";

test("the example is a clean .lvr file", () => {
  assert.deepEqual(parseLvr(exampleText).warnings, []);
});

test("keeps order, numbers and the fields the layout prints", () => {
  const { title, recebidopor, songs } = parseHinario(exampleText);
  assert.equal(title, "Hinário de Exemplo");
  assert.equal(recebidopor, "Autora de Exemplo");
  assert.deepEqual(songs.map((s) => s.hinarioNumber), ["1", "2", "3", "4", "5", "5a", "6", "7"]);
  assert.equal(songs[1].notation, "Valsa");
  assert.equal(songs[2].ofereceupara, "Quem imprime");
  assert.equal(songs[0].notation, undefined);
  assert.equal(songs[6].words[0].l[0].ln, "M");
  assert.equal(songs[1].words[2].l[1].sdepth, 2);
});

test("hinos have unique keys, even with the same noss_id", () => {
  const song = { hnumero: "1", title: "A", recebidopor: "", noss_id: "7", words: [{ l: [{ t: "x" }] }] };
  const { songs } = parseHinario(JSON.stringify({ hinario: { title: "T" }, songs: [song, song] }));
  assert.notEqual(songs[0].key, songs[1].key);
});

test("rejects a file that is no hinário", () => {
  assert.throws(() => parseHinario("not json"));
  assert.throws(() => parseHinario('{"songs": []}'));
});
