import { readFileSync } from "node:fs";

export const exampleText = readFileSync(new URL("../public/example.lvr", import.meta.url), "utf8");
