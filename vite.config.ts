import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
// Subpath deploy: VITE_BASE_PATH=/print/ or /repo-name/  (default "" = relative URLs)
const base = process.env.VITE_BASE_PATH ?? "";
const projectRoot = fileURLToPath(new URL(".", import.meta.url)).replace(/\/$/, "");

/**
 * The print stylesheets in public/ keep fixed names, and the host serves them with a
 * day's max-age: after a deploy, browsers went on with the old layout while the hashed
 * JS was new. Every URL to them carries `?v=` with a hash of their content instead —
 * `cssUrl()` in src/cssUrl.ts, and the `<link>`s in the HTML entries.
 */
const PRINT_CSS = /^(print(?:-[\w-]+)?|pagedjs-imposition-shell)\.css$/;
const printCssVersion = (() => {
  const dir = path.join(projectRoot, "public");
  const hash = crypto.createHash("sha256");
  for (const name of fs.readdirSync(dir).filter((n) => PRINT_CSS.test(n)).sort()) {
    hash.update(name).update(fs.readFileSync(path.join(dir, name)));
  }
  return hash.digest("hex").slice(0, 10);
})();

const printCssVersioning: Plugin = {
  name: "print-css-version",
  transformIndexHtml(html) {
    return html.replace(
      /(href="[^"]*\/)((?:print(?:-[\w-]+)?|pagedjs-imposition-shell)\.css)"/g,
      `$1$2?v=${printCssVersion}"`
    );
  },
};

export default defineConfig({
  plugins: [react(), printCssVersioning],
  define: { __PRINT_CSS_VERSION__: JSON.stringify(printCssVersion) },
  base: base === "/" ? "/" : base,
  build: {
    rollupOptions: {
      input: {
        app: path.resolve(projectRoot, "app.html"),
        preview: path.resolve(projectRoot, "preview.html"),
        pagedExport: path.resolve(projectRoot, "paged-export.html"),
      },
    },
  },
});
