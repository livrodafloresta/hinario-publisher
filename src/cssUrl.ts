declare const __PRINT_CSS_VERSION__: string;

/** A print stylesheet from public/, versioned by its content (see vite.config.ts). */
export function cssUrl(name: string): string {
  return `${name}?v=${__PRINT_CSS_VERSION__}`;
}
