import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { parseHinario } from "./parseHinario";
import { detectInitialLang, pick } from "./lang";
import type { Hinario } from "./types";
import { DEFAULT_SETTINGS, type HinarioSettings } from "./settings";
import SettingsPanel from "./components/SettingsPanel";
import PrintPreviewPane from "./components/PrintPreviewPane";
import type { BuildSheetStats } from "./buildSheetStats";
import { cssUrl } from "./cssUrl";
import { needsSystemPrintDialogHint } from "./systemPrintDialog";
import "./App.css";

function usePrintHead(settings: HinarioSettings) {
  useEffect(() => {
    const href = cssUrl(
      settings.pageSize === "A4" ? "print-a4.css" : "print-a6.css"
    );
    const link = document.getElementById(
      "print-page-size-link"
    ) as HTMLLinkElement | null;
    if (link) link.href = href;
  }, [settings.pageSize]);

  useEffect(() => {
    let link = document.getElementById(
      "print-duplex-link"
    ) as HTMLLinkElement | null;
    if (settings.isDuplex) {
      if (!link) {
        link = document.createElement("link");
        link.id = "print-duplex-link";
        link.rel = "stylesheet";
        link.href = cssUrl("print-duplex.css");
        link.setAttribute("media", "print");
        document.head.appendChild(link);
      }
    } else {
      link?.remove();
    }
  }, [settings.isDuplex]);
}

const DEFAULT_TAB_TITLE = "Hinário Publisher";

/**
 * `?embedded=workspace`: inside the lvr-editor workspace. The parent hands the
 * .lvr in via postMessage (protocol in README.md, "Embedded in the editor
 * workspace"), so upload, intro and footer are hidden.
 */
const IS_WORKSPACE =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("embedded") === "workspace";

type BrowserAmpelLevel = "green" | "yellow" | "red";

interface BrowserAmpelInfo {
  level: BrowserAmpelLevel;
  browserLabel: string;
  versionLabel: string;
  recommended: string;
  isApplePlatform: boolean;
  isIosPlatform: boolean;
  isWindowsPlatform: boolean;
  isSafariBrowser: boolean;
}

function detectBrowserAmpel(): BrowserAmpelInfo {
  if (typeof window === "undefined") {
    return {
      level: "green",
      browserLabel: "your browser",
      versionLabel: "unknown version",
      recommended:
        "We recommend Google Chrome 90+ (desktop) for the most reliable PDF layout.",
      isApplePlatform: false,
      isIosPlatform: false,
      isWindowsPlatform: false,
      isSafariBrowser: false,
    };
  }

  const ua = window.navigator.userAgent;
  const platform = (window.navigator.platform || "").toLowerCase();
  const uaLower = ua.toLowerCase();
  const isIosPlatform = /iphone|ipad|ipod/.test(uaLower);
  const isApplePlatform =
    /macintosh|macintel|macppc|mac68k/.test(platform) ||
    isIosPlatform;
  const isWindowsPlatform = /win32|win64|windows/.test(platform);

  const isEdge = /Edg\//.test(ua);
  const edgeMatch = ua.match(/Edg\/(\d+)/);
  const edgeVersion = edgeMatch ? parseInt(edgeMatch[1], 10) : null;

  const isChrome = !isEdge && /Chrome\//.test(ua);
  const chromeMatch = ua.match(/Chrome\/(\d+)/);
  const chromeVersion = chromeMatch ? parseInt(chromeMatch[1], 10) : null;

  const isFirefox = /Firefox\//.test(ua);
  const firefoxMatch = ua.match(/Firefox\/(\d+)/);
  const firefoxVersion = firefoxMatch ? parseInt(firefoxMatch[1], 10) : null;

  const isSafari = /Safari\//.test(ua) && !isChrome && !isEdge;
  const safariVersionMatch = ua.match(/Version\/(\d+)/);
  const safariVersion = safariVersionMatch
    ? parseInt(safariVersionMatch[1], 10)
    : null;

  // Defaults
  let level: BrowserAmpelLevel = "green";
  let browserLabel = "your browser";
  let versionLabel = "unknown version";

  // iOS/iPadOS browsers are not supported (printing/layout is unreliable)
  if (isIosPlatform) {
    level = "red";
    browserLabel = "Unsupported browser";
    versionLabel = "";
  } else if (isChrome) {
    browserLabel = "Google Chrome";
    versionLabel = chromeVersion ? `version ${chromeVersion}` : "unknown version";
    if (!chromeVersion || chromeVersion < 60) {
      level = "red";
    } else if (chromeVersion < 90) {
      level = "yellow";
    } else {
      level = "green";
    }
  } else if (isFirefox) {
    browserLabel = "Firefox";
    versionLabel = firefoxVersion ? `version ${firefoxVersion}` : "unknown version";
    // All Firefox versions are considered red (not officially supported)
    level = "red";
  } else if (isEdge) {
    browserLabel = "Microsoft Edge";
    versionLabel = edgeVersion ? `version ${edgeVersion}` : "unknown version";
    if (!edgeVersion || edgeVersion < 79) {
      level = "red";
    } else if (edgeVersion < 90) {
      level = "yellow";
    } else {
      level = "green";
    }
  } else if (isSafari) {
    browserLabel = "Safari";
    versionLabel = safariVersion ? `version ${safariVersion}` : "unknown version";
    if (!safariVersion || safariVersion < 18) {
      level = "red";
    } else {
      level = "yellow";
    }
  } else {
    // Other/unknown browser engines -> red (not tested)
    level = "red";
    browserLabel = "your browser";
  }

  const recommended =
    "Please use Google Chrome 90+ on a desktop computer for the most reliable PDF layout.";

  return {
    level,
    browserLabel,
    versionLabel,
    recommended,
    isApplePlatform,
    isIosPlatform,
    isWindowsPlatform,
    isSafariBrowser: isSafari,
  };
}

/** Safe segment for PDF default filename (browser uses document.title). */
function sanitizePrintFilenameBase(raw: string): string {
  const s = raw
    .replace(/[/\\:*?"<>|]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 96);
  return s.length > 0 ? s : "hinario";
}

function buildPrintPdfTitle(
  hinarioTitle: string,
  settings: HinarioSettings
): string {
  const name = sanitizePrintFilenameBase(hinarioTitle);
  const size = settings.pageSize.toLowerCase();
  const order = settings.pageOrdering === "cutStack" ? "cutandstack" : "sequential";
  const sides = settings.isDuplex ? "double" : "single";
  const passSuffix =
    settings.duplexStrategy === "manual" && settings.duplexPass !== "all"
      ? `-${settings.duplexPass}`
      : "";
  return `${name}-${size}-${order}-${sides}${passSuffix}.pdf`;
}

function App() {
  const lang = useMemo(() => detectInitialLang(), []);
  const [rawJsonText, setRawJsonText] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [settings, setSettings] = useState<HinarioSettings>(DEFAULT_SETTINGS);
  const buildRef = useRef<(() => void) | null>(null);
  /** Built output matches current settings (Print enabled, Build disabled). */
  const [previewReady, setPreviewReady] = useState(false);
  /** At least one successful build this session (show Print row). */
  const [hasPreviewPages, setHasPreviewPages] = useState(false);

  const [buildStats, setBuildStats] = useState<BuildSheetStats | null>(null);

  usePrintHead(settings);

  const hinario = useMemo((): Hinario | null => {
    if (!rawJsonText) return null;
    try {
      return parseHinario(rawJsonText);
    } catch {
      return null;
    }
  }, [rawJsonText]);

  useEffect(() => {
    if (hinario) setParseError(null);
    else if (rawJsonText)
      setParseError("Invalid file content or export structure");
  }, [hinario, rawJsonText]);

  /**
   * Build once as soon as an hinário is loaded, so the preview never starts empty.
   * Child effects run before parent ones, so buildRef already holds the new runBuild
   * (with any settings that arrived alongside the text). Later setting changes still
   * wait for Build.
   */
  useEffect(() => {
    if (hinario) buildRef.current?.();
  }, [hinario]);

  const handleFileUpload = useCallback((file: File, text: string) => {
    setPreviewReady(false);
    setHasPreviewPages(false);
    setBuildStats(null);
    setRawJsonText(text);
    setUploadedFileName(file.name);
    setParseError(null);
  }, []);

  const handleLoadExample = useCallback(async () => {
    try {
      const res = await fetch("./example.lvr");
      if (!res.ok) throw new Error("Failed to fetch");
      const text = await res.text();
      setPreviewReady(false);
      setHasPreviewPages(false);
      setBuildStats(null);
      setRawJsonText(text);
      setUploadedFileName("example.lvr");
      setParseError(null);
    } catch (e) {
      setParseError(e instanceof Error ? e.message : "Failed to load example");
    }
  }, []);

  /** The `id` of the last `lvr-load`, echoed as `loadId` in every `settings-change`. */
  const loadIdRef = useRef<unknown>(null);

  useEffect(() => {
    if (!IS_WORKSPACE || window.parent === window) return;
    const origin = window.location.origin;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin || event.source !== window.parent) return;
      const msg = event.data;
      if (!msg || msg.type !== "lvr-load" || typeof msg.text !== "string") return;
      loadIdRef.current = msg.id ?? null;
      setPreviewReady(false);
      setHasPreviewPages(false);
      setBuildStats(null);
      setRawJsonText(msg.text);
      setUploadedFileName(null);
      setParseError(null);
      if (msg.settings && typeof msg.settings === "object") {
        setSettings((prev) => ({ ...prev, ...msg.settings }));
      }
    };
    window.addEventListener("message", onMessage);
    window.parent.postMessage({ type: "ready" }, origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (!IS_WORKSPACE || window.parent === window) return;
    window.parent.postMessage(
      { type: "settings-change", settings, loadId: loadIdRef.current },
      window.location.origin
    );
  }, [settings]);

  const handleSettingsChange = useCallback(
    (updates: Partial<HinarioSettings>) => {
      setPreviewReady(false);
      setBuildStats(null);
      setSettings((prev) => ({ ...prev, ...updates }));
    },
    []
  );

  const [isBuilding, setIsBuilding] = useState(false);
  const onBuild = useCallback(() => {
    buildRef.current?.();
  }, []);

  const handlePrint = useCallback(() => {
    if (!previewReady || !hinario) return;
    const previousTitle = document.title || DEFAULT_TAB_TITLE;
    const parentDocument =
      typeof window !== "undefined" &&
      window.parent &&
      window.parent !== window &&
      window.parent.document
        ? window.parent.document
        : null;
    const previousParentTitle = parentDocument?.title || null;
    const pdfTitle = buildPrintPdfTitle(hinario.title, settings);
    const siteHeader = document.querySelector("header.site-header");
    const siteHeaderParent = siteHeader?.parentElement ?? null;
    const siteHeaderNext = siteHeader?.nextSibling ?? null;
    document.title = pdfTitle;
    if (parentDocument) {
      parentDocument.title = pdfTitle;
    }
    const restoreTitle = () => {
      document.title = previousTitle;
      if (parentDocument && previousParentTitle != null) {
        parentDocument.title = previousParentTitle;
      }
      if (siteHeader && siteHeaderParent) {
        if (siteHeaderNext) {
          siteHeaderParent.insertBefore(siteHeader, siteHeaderNext);
        } else {
          siteHeaderParent.appendChild(siteHeader);
        }
      }
      window.removeEventListener("afterprint", restoreTitle);
    };
    if (siteHeaderParent && siteHeader) {
      siteHeaderParent.removeChild(siteHeader);
    }
    window.addEventListener("afterprint", restoreTitle);
    // Ensure DOM update (header removed) is committed before print snapshot.
    void document.body.offsetHeight;
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.print();
      });
    });
    window.setTimeout(() => {
      if (document.title === pdfTitle) restoreTitle();
    }, 2500);
  }, [
    previewReady,
    hinario,
    settings.pageSize,
    settings.pageOrdering,
    settings.isDuplex,
    settings.duplexStrategy,
    settings.duplexPass,
  ]);

  const browserAmpel = useMemo(() => detectBrowserAmpel(), []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;

    const ua = window.navigator.userAgent;
    const isSafari =
      /Safari\//.test(ua) && !/Chrome\//.test(ua) && !/Edg\//.test(ua);

    let safariVersion: number | null = null;
    const safariVersionMatch = ua.match(/Version\/(\d+)/);
    if (safariVersionMatch) {
      safariVersion = parseInt(safariVersionMatch[1], 10);
    }

    const supportsContentVisibility =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("content-visibility:auto");

    const isLegacySafari =
      isSafari &&
      (!safariVersion || safariVersion < 18) &&
      !supportsContentVisibility;

    const root = document.documentElement;
    if (isLegacySafari) {
      root.classList.add("is-legacy-safari");
    } else {
      root.classList.remove("is-legacy-safari");
    }
  }, []);

  return (
    <div className="hinario-publisher">
      <div className="hinario-publisher__container">
        <header className="hinario-publisher__header">
          <h1>{pick(lang, { en: "Convert to paper hinário", pt: "Converter em hinário de papel", es: "Convertir en hinario de papel" })}</h1>
          <div className="hinario-publisher__lead">
            <p>
              {pick(lang, {
                en: "Turn any hinário into a print-ready PDF:",
                pt: "Transforme qualquer hinário em um PDF pronto para imprimir:",
                es: "Convierte cualquier hinario en un PDF listo para imprimir:",
              })}
            </p>
            <ul>
              {pick<string[]>(lang, {
                en: [
                  "Four pages on each A4 sheet for an A6 booklet, or an A4 booklet",
                  "In the right order for cutting and stacking, or in sequence",
                  "With a wider margin on the binding side, or uniform",
                  "Even and odd pages as separate PDFs for double-sided printing, or everything together",
                  "With or without cut marks",
                ],
                pt: [
                  "Quatro páginas em cada folha A4 para um livreto A6, ou um livreto A4",
                  "Na ordem certa para cortar e empilhar, ou em sequência",
                  "Com uma margem maior no lado da encadernação, ou uniforme",
                  "Páginas pares e ímpares em PDFs separados para impressão frente e verso, ou tudo junto",
                  "Com ou sem marcas de corte",
                ],
                es: [
                  "Cuatro páginas en cada hoja A4 para un cuadernillo A6, o un cuadernillo A4",
                  "En el orden correcto para cortar y apilar, o en secuencia",
                  "Con un margen más ancho en el lado de la encuadernación, o uniforme",
                  "Páginas pares e impares en PDF separados para impresión a doble cara, o todo junto",
                  "Con o sin marcas de corte",
                ],
              }).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p>
            {pick(lang, {
              en: "Every option is explained in the ",
              pt: "Cada opção é explicada no ",
              es: "Cada opción se explica en la ",
            })}
            <a href={pick(lang, { en: "https://livrodafloresta.com/en/paper-hinario/help/", pt: "https://livrodafloresta.com/pt/hinario-de-papel/ajuda/", es: "https://livrodafloresta.com/es/hinario-de-papel/ayuda/" })} target="_top">
              {pick(lang, { en: "printing guide", pt: "guia de impressão", es: "guía de impresión" })}
            </a>
            .
            {needsSystemPrintDialogHint() && (
              <>
                <br />
                <span className="hinario-publisher__lead-hint">
                  {pick<React.ReactNode>(lang, {
                    en: <>When saving as PDF: At the bottom of the print panel, click the link with the words <i>system dialog</i>.</>,
                    pt: <>Ao salvar como PDF: no fim do painel de impressão, clique no link com as palavras <i>caixa de diálogo do sistema</i>.</>,
                    es: <>Al guardar como PDF: al final del panel de impresión, haz clic en el enlace con las palabras <i>diálogo del sistema</i>.</>,
                  })}
                </span>
              </>
            )}
            </p>
          </div>
        </header>
        {(!IS_WORKSPACE || browserAmpel.level !== "green") && (
        <section className="hinario-publisher__intro">
          {!IS_WORKSPACE && (<>
          <p>
            {pick(lang, {
              en: "Preparing an hinário for printing used to be a headache—messy margins, awkward page breaks, and formatting chaos. This tool helps you create clean, print‑ready layouts directly from your computer.",
              pt: "Preparar um hinário para impressão costumava ser trabalhoso — margens desajustadas, quebras de página estranhas e formatação caótica. Esta ferramenta ajuda você a criar layouts limpos e prontos para impressão diretamente do seu computador.",
              es: "Preparar un hinario para imprimir solía ser un dolor de cabeza: márgenes descuadrados, saltos de página incómodos y un caos de formato. Esta herramienta te ayuda a crear diseños limpios y listos para imprimir directamente desde tu computadora.",
            })}
          </p>
          <p className="hinario-publisher__intro-steps">
            <strong>
              1.{" "}
              {pick(lang, {
                en: "Get the .lvr file:",
                pt: "Obtenha o arquivo .lvr:",
                es: "Consigue el archivo .lvr:",
              })}
            </strong>
            <span className="hinario-publisher__intro-steps-detail">
              a.{" "}
              {pick(lang, { en: "From the ", pt: "Pelo ", es: "Desde la " })}
              <a href={pick(lang, { en: "https://livrodafloresta.com/en/", pt: "https://livrodafloresta.com/", es: "https://livrodafloresta.com/es/" })}>
                <em>{pick(lang, { en: "O Livro app", pt: "app O Livro", es: "app O Livro" })}</em>
              </a>
              {pick(lang, {
                en: ": Open an hinário, tap the three‑dots menu in the footer, and export the ",
                pt: ": abra um hinário, toque no menu de três pontos no rodapé e exporte o arquivo ",
                es: ": abre un hinario, toca el menú de tres puntos de la parte inferior y exporta el archivo ",
              })}
              <strong>.lvr</strong>{pick(lang, { en: " file.", pt: ".", es: "." })}
            </span>
            <span className="hinario-publisher__intro-steps-detail">
              b.{" "}
              {pick(lang, {
                en: "From any other source: Use ",
                pt: "De qualquer outra fonte: use ",
                es: "Desde cualquier otra fuente: usa ",
              })}
              <a href={pick(lang, { en: "https://livrodafloresta.com/en/add-hinario/", pt: "https://livrodafloresta.com/pt/adicionar-hinario/", es: "https://livrodafloresta.com/es/agregar-hinario/" })}>
                <em>{pick(lang, { en: "this method", pt: "este método", es: "este método" })}</em>
              </a>{" "}
              {pick(lang, {
                en: "to create .lvr files from other hinário PDFs.",
                pt: "para criar arquivos .lvr a partir de PDFs de outros hinários.",
                es: "para crear archivos .lvr a partir de los PDF de otros hinarios.",
              })}
            </span>
          </p>
          <p className="hinario-publisher__intro-steps">
            <strong>
              2. {pick(lang, { en: "Upload & Customize:", pt: "Enviar & Ajustar:", es: "Sube y personaliza:" })}
            </strong>{" "}
            {pick(lang, {
              en: "Drop the file here. Consider if you want to cut the output and how. ",
              pt: "Solte o arquivo aqui. Decida se vai cortar o resultado e de que jeito. ",
              es: "Suelta el archivo aquí. Piensa si quieres cortar el resultado y cómo. ",
            })}
            <em>{"Cut & Stack"}</em>{" "}
            {pick(lang, {
              en: "is the way to go if you have a cutter that is strong enough for the number of sheets.",
              pt: "é ideal se você tiver um cortador que dê conta da quantidade de folhas.",
              es: "es la mejor opción si tienes una guillotina capaz de cortar todas esas hojas a la vez.",
            })}
          </p>
          </>)}
          {browserAmpel.level !== "green" && (
            <div
              className={"browser-ampel browser-ampel--" + browserAmpel.level}
              role="status"
              aria-live="polite"
            >
              {browserAmpel.level === "yellow" && (
                <ul>
                  <li>
                    <strong>{pick(lang, { en: "Heads up:", pt: "Atenção:", es: "Atención:" })}</strong>{" "}
                    {pick(lang, {
                      en: `With ${browserAmpel.browserLabel} (${browserAmpel.versionLabel}) there might be rendering issues in the final PDF. If you notice layout problems, please try a browser such as Google Chrome (version 90 or newer) on a desktop computer${
                          browserAmpel.isWindowsPlatform
                            ? " or Microsoft Edge (version 90 or newer)."
                            : "."
                        }`,
                      pt: `Com ${browserAmpel.browserLabel} (${browserAmpel.versionLabel}) podem ocorrer problemas de layout no PDF final. Se notar problemas, tente usar um navegador como Google Chrome (versão 90 ou superior)${
                          browserAmpel.isWindowsPlatform
                            ? " ou Microsoft Edge (versão 90 ou superior) em um computador."
                            : " em um computador."
                        }`,
                      es: `Con ${browserAmpel.browserLabel} (${browserAmpel.versionLabel}) puede haber problemas de visualización en el PDF final. Si notas problemas de diseño, prueba un navegador como Google Chrome (versión 90 o superior) en una computadora${
                          browserAmpel.isWindowsPlatform
                            ? " o Microsoft Edge (versión 90 o superior)."
                            : "."
                        }`,
                    })}
                  </li>
                </ul>
              )}
              {browserAmpel.level === "red" && (
                <>
                  <strong>{pick(lang, { en: "Warning:", pt: "Aviso:", es: "Aviso:" })}</strong>{" "}
                  {browserAmpel.isIosPlatform ? (
                    <>
                      {pick(lang, { en: "Unsupported browser.", pt: "Navegador não suportado.", es: "Navegador no compatible." })}{" "}
                      {pick(lang, {
                        en: "Please use Google Chrome (version 90 or newer) on a desktop computer.",
                        pt: "Use Google Chrome (versão 90 ou superior) em um computador.",
                        es: "Usa Google Chrome (versión 90 o superior) en una computadora.",
                      })}
                    </>
                  ) : (
                    <>
                      {pick(lang, {
                        en: "You are using an outdated or unsupported browser",
                        pt: "Você está usando um navegador desatualizado ou não suportado",
                        es: "Estás usando un navegador obsoleto o no compatible",
                      })}{" "}
                      ({browserAmpel.browserLabel} {browserAmpel.versionLabel}).{" "}
                      {pick(lang, {
                        en: "This tool does not work reliably with this browser and may produce incorrect PDFs. Please use a browser such as Google Chrome (version 90 or newer) on a desktop computer",
                        pt: "Esta ferramenta pode não funcionar corretamente e gerar PDFs incorretos. Use um navegador como Google Chrome (versão 90 ou superior) em um computador",
                        es: "Esta herramienta no funciona de forma fiable con este navegador y puede generar PDF incorrectos. Usa un navegador como Google Chrome (versión 90 o superior) en una computadora",
                      })}
                      {browserAmpel.isWindowsPlatform
                        ? pick(lang, {
                            en: " or Microsoft Edge (version 90 or newer).",
                            pt: " ou Microsoft Edge (versão 90 ou superior).",
                            es: " o Microsoft Edge (versión 90 o superior).",
                          })
                        : "."}
                    </>
                  )}
                </>
              )}
            </div>
          )}
          {!IS_WORKSPACE && (
          <div className="hinario-publisher__howto-link">
            <a
              href={pick(lang, { en: "https://livrodafloresta.com/en/paper-hinario/help/", pt: "https://livrodafloresta.com/pt/hinario-de-papel/ajuda/", es: "https://livrodafloresta.com/es/hinario-de-papel/ayuda/" })}
              className="hinario-publisher__howto-anchor"
              target="_top"
              rel="noopener"
            >
              {pick(lang, { en: "How this tool works", pt: "Como funciona esta ferramenta", es: "Cómo funciona esta herramienta" })}
            </a>
          </div>
          )}
        </section>
        )}
        <div className="hinario-publisher__layout">
          <SettingsPanel
            uploadedFileName={uploadedFileName}
            parseError={parseError}
            hinario={hinario}
            settings={settings}
            lang={lang}
            onFileUpload={handleFileUpload}
            onLoadExample={handleLoadExample}
            onSettingsChange={handleSettingsChange}
            onBuild={onBuild}
            onPrint={handlePrint}
            canBuild={!!hinario}
            isBuilding={isBuilding}
            buildDisabled={previewReady}
            showPrintButton={hasPreviewPages}
            printDisabled={!previewReady}
            buildStats={previewReady ? buildStats : null}
            hideSource={IS_WORKSPACE}
          />
          <PrintPreviewPane
            hinario={hinario}
            settings={settings}
            lang={lang}
            onRegisterBuild={(run) => {
              buildRef.current = run;
            }}
            onBuildingChange={setIsBuilding}
            onBuildSuccess={(stats) => {
              setBuildStats(stats);
              setPreviewReady(true);
              setHasPreviewPages(true);
            }}
            onBuildStart={() => {
              setPreviewReady(false);
              setHasPreviewPages(false);
              setBuildStats(null);
            }}
          />
        </div>
        {!IS_WORKSPACE && (
        <footer className="site-footer" role="contentinfo">
          <div className="site-footer__inner">
            <p className="site-footer__line">
              {pick(lang, {
                en: (
                  <>
                    Hinários from NossaIrmandade.com used with permission
                    <span className="site-footer__sep" aria-hidden="true">
                      {" | "}
                    </span>
                    <a href="https://livrodafloresta.com/en/privacy/" data-site-footer="privacy">
                      Privacy
                    </a>
                  </>
                ),
                pt: (
                  <>
                    Hinários de NossaIrmandade.com utilizados com permissão
                    <span className="site-footer__sep" aria-hidden="true">
                      {" | "}
                    </span>
                    <a
                      href="https://livrodafloresta.com/pt/privacidade/"
                      data-site-footer="privacy"
                    >
                      Privacidade
                    </a>
                  </>
                ),
                es: (
                  <>
                    Hinarios de NossaIrmandade.com utilizados con permiso
                    <span className="site-footer__sep" aria-hidden="true">
                      {" | "}
                    </span>
                    <a
                      href="https://livrodafloresta.com/es/privacidad/"
                      data-site-footer="privacy"
                    >
                      Privacidad
                    </a>
                  </>
                ),
              })}
            </p>
          </div>
        </footer>
        )}
      </div>
    </div>
  );
}

export default App;
