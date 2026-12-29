import { pick, type Lang } from "./lang";

/**
 * Chrome, Edge and Firefox open their own print panel on the desktop, with a link
 * to the operating system's dialog at the bottom. Safari already shows the system
 * dialog; iOS and Android browsers hand printing to the OS. Those get no hint.
 */
export function needsSystemPrintDialogHint(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  if (/Android|iPhone|iPad|iPod/.test(ua)) return false;
  return /Chrome\/|Chromium\/|Edg\/|Firefox\//.test(ua);
}

export function systemPrintDialogHint(lang: Lang): string {
  return pick(lang, {
    en: "At the bottom of the print panel, click the link with the words “system dialog”.",
    pt: "No fim do painel de impressão, clique no link com as palavras “caixa de diálogo do sistema”.",
    es: "Al final del panel de impresión, haz clic en el enlace con las palabras “diálogo del sistema”.",
  });
}
