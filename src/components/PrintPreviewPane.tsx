import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Hinario } from "../types";
import type { HinarioSettings } from "../settings";
import PrintLayout from "./PrintLayout";
import ImpositionLayout from "./ImpositionLayout";
import OneUpPreview from "./OneUpPreview";
import { computeBuildSheetStats } from "../buildSheetStats";
import Spinner from "./Spinner";
import { pick, type Lang } from "../lang";
import cutterImgUrl from "../assets/hinario-cutter.jpg";

interface PrintPreviewPaneProps {
  hinario: Hinario | null;
  settings: HinarioSettings;
  lang: Lang;
  onRegisterBuild: (run: () => void) => void;
  onBuildingChange: (v: boolean) => void;
  onBuildSuccess: (stats: {
    bookletPages: number;
    a4Sheets: number;
    bookletLabel: "A6" | "A4";
  }) => void;
  onBuildStart: () => void;
  /** "preview" drops the print-specific hints (no Build button in that UI). */
  variant?: "print" | "preview";
}

const BOOKLET_CSS: Record<"A6" | "A4", string> = {
  A6: "print-a6.css",
  A4: "print-a4.css",
};

function pageHtmlStringsToElements(pageStrings: string[]): HTMLElement[] {
  const parser = new DOMParser();
  return pageStrings.map((html, i) => {
    const doc = parser.parseFromString(html.trim(), "text/html");
    const el = doc.body.firstElementChild as HTMLElement | null;
    if (!el || el.nodeName === "PARSERERROR") {
      throw new Error(`Invalid page HTML at index ${i}`);
    }
    return el.cloneNode(true) as HTMLElement;
  });
}

export default function PrintPreviewPane({
  hinario,
  settings,
  lang,
  onRegisterBuild,
  onBuildingChange,
  onBuildSuccess,
  onBuildStart,
  variant = "print",
}: PrintPreviewPaneProps) {
  const isPreviewVariant = variant === "preview";
  const isEmpty = !hinario;
  const exportSourceRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [isBuilding, setIsBuilding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageClones, setPageClones] = useState<HTMLElement[] | null>(null);
  const prevSettingsRef = useRef(settings);

  useEffect(() => {
    if (prevSettingsRef.current !== settings) {
      prevSettingsRef.current = settings;
      setPageClones(null);
      setError(null);
      onBuildStart();
    }
  }, [settings, onBuildStart]);

  const pagedExportHtmlUrl = `${(import.meta.env.BASE_URL || "/").replace(
    /\/?$/,
    "/"
  )}paged-export.html`;

  const runBuild = useCallback(() => {
    if (!hinario || !exportSourceRef.current || !iframeRef.current) return;

    const win = iframeRef.current.contentWindow;
    if (!win) {
      setError("Export iframe not ready");
      return;
    }

    onBuildStart();
    setIsBuilding(true);
    onBuildingChange(true);
    setError(null);
    setPageClones(null);

    const cssFiles = ["print.css", BOOKLET_CSS[settings.pageSize]];
    const html = exportSourceRef.current.innerHTML;

    const timeoutId = window.setTimeout(() => {
      window.removeEventListener("message", onMessage);
      setIsBuilding(false);
      onBuildingChange(false);
      setError("Build timed out. Try again.");
    }, 420_000);

    const onMessage = (e: MessageEvent) => {
      if (e.source !== win) return;

      if (e.data?.type === "paged-result") {
        window.clearTimeout(timeoutId);
        window.removeEventListener("message", onMessage);
        setIsBuilding(false);
        onBuildingChange(false);
        try {
          const pages = (e.data.pages as string[]) ?? [];
          const clones = pageHtmlStringsToElements(pages);
          setPageClones(clones);
          onBuildSuccess(computeBuildSheetStats(clones.length, settings));
        } catch (err) {
          setError(err instanceof Error ? err.message : String(err));
        }
        return;
      }

      if (e.data?.type === "paged-error") {
        window.clearTimeout(timeoutId);
        window.removeEventListener("message", onMessage);
        setIsBuilding(false);
        onBuildingChange(false);
        setError(
          typeof e.data.message === "string"
            ? e.data.message
            : "Build failed"
        );
      }
    };

    window.addEventListener("message", onMessage);

    const send = () =>
      win.postMessage(
        {
          type: "paged-run",
          html,
          cssFiles,
          isDuplex: settings.isDuplex,
        },
        window.location.origin
      );
    const iframe = iframeRef.current;
    // A fresh iframe holds a "complete" about:blank until its src has loaded; a build
    // right after mount (the one on load) would post into that and never hear back.
    const doc = iframe?.contentDocument;
    if (doc?.readyState === "complete" && doc.URL !== "about:blank") send();
    else if (iframe) iframe.onload = () => send();
  }, [
    hinario,
    settings,
    onBuildingChange,
    onBuildSuccess,
    onBuildStart,
  ]);

  useEffect(() => {
    onRegisterBuild(runBuild);
  }, [onRegisterBuild, runBuild]);

  /** A6 always 4-up on A4; ordering only changes slot assignment. */
  const show4UpA6 = settings.pageSize === "A6";
  const hasPreview = pageClones && pageClones.length > 0;

  /**
   * Full build (margins + page ordering) is always in pageClones. For manual duplex
   * we only show/print one pass: odd-numbered (indices 0,2,4,...) or even-numbered
   * (indices 1,3,5,...). Filter is applied after layout, not in the worker.
   */
  const visiblePages = useMemo(() => {
    if (!pageClones || pageClones.length === 0) return null;
    if (
      !settings.isDuplex ||
      settings.duplexStrategy !== "manual" ||
      settings.duplexPass === "all"
    ) {
      return pageClones;
    }
    return pageClones.filter((_, idx) =>
      settings.duplexPass === "odd" ? idx % 2 === 0 : idx % 2 === 1
    );
  }, [pageClones, settings.isDuplex, settings.duplexStrategy, settings.duplexPass]);

  /** Booklet page numbers for labels (1-based). Only set when manual duplex pass. */
  const bookletPageNumbers = useMemo(() => {
    if (!visiblePages || visiblePages.length === 0) return null;
    if (
      !settings.isDuplex ||
      settings.duplexStrategy !== "manual" ||
      settings.duplexPass === "all"
    )
      return null;
    return settings.duplexPass === "odd"
      ? visiblePages.map((_, i) => 2 * i + 1)
      : visiblePages.map((_, i) => 2 * i + 2);
  }, [visiblePages, settings.isDuplex, settings.duplexStrategy, settings.duplexPass]);

  const isManualPass =
    settings.isDuplex &&
    settings.duplexStrategy === "manual" &&
    (settings.duplexPass === "odd" || settings.duplexPass === "even");

  return (
    <main className="print-preview-pane">
      <iframe
        ref={iframeRef}
        src={pagedExportHtmlUrl}
        title="Print export"
        aria-hidden
        style={{
          position: "fixed",
          left: -10000,
          top: 0,
          width: 1,
          height: 1,
          border: 0,
          opacity: 0,
          pointerEvents: "none",
          zIndex: -1,
        }}
      />
      <h2 className="settings-panel__card-title print-preview-pane__title">
        {pick(lang, { en: "Preview", pt: "Pré-visualização", es: "Vista previa" })}
      </h2>
      <div
        className={
          "print-preview-pane__frame-wrapper" +
          (isEmpty ? " print-preview-pane__frame-wrapper--empty" : "")
        }
      >
        {isEmpty && (
          <div className="print-preview-pane__empty">
            <p className="print-preview-pane__placeholder print-preview-pane__placeholder--corner">
              {isPreviewVariant ? (
                pick(lang, {
                  en: (
                    <>
                      Upload a <strong>.lvr</strong> file to see a preview.
                    </>
                  ),
                  pt: (
                    <>
                      Envie um arquivo <strong>.lvr</strong> para ver a
                      pré-visualização.
                    </>
                  ),
                  es: (
                    <>
                      Sube un archivo <strong>.lvr</strong> para ver la vista
                      previa.
                    </>
                  ),
                })
              ) : (
                pick(lang, {
                  en: (
                    <>
                      Upload a <strong>.lvr</strong> file, then click{" "}
                      <strong>"Build printable pages"</strong> in the sidebar.
                    </>
                  ),
                  pt: (
                    <>
                      Envie um arquivo <strong>.lvr</strong> e depois clique em{" "}
                      <strong>"Gerar páginas para impressão"</strong> na barra lateral.
                    </>
                  ),
                  es: (
                    <>
                      Sube un archivo <strong>.lvr</strong> y luego haz clic en{" "}
                      <strong>“Generar páginas para imprimir”</strong> en la barra lateral.
                    </>
                  ),
                })
              )}
            </p>
            {!isPreviewVariant && (
              <div className="print-preview-pane__empty-hero" aria-hidden>
                <img
                  className="print-preview-pane__empty-image"
                  src={cutterImgUrl}
                  alt=""
                />
              </div>
            )}
          </div>
        )}
        {!isEmpty && (
          <div className="print-preview-pane__content print-preview-pane__content--preview">
            <div
              ref={exportSourceRef}
              className="print-export-source"
              aria-hidden
            >
              <PrintLayout
                hinario={hinario}
                settings={settings}
                lang={lang}
                showOwnerPage={!isPreviewVariant}
              />
            </div>

            {!hasPreview && !isBuilding && !error && !isPreviewVariant && (
              <p className="print-preview-pane__placeholder">
                {pick(lang, {
                  en: 'Click "Build printable pages" to generate the preview.',
                  pt: 'Clique em "Gerar páginas para impressão" para gerar a pré-visualização.',
                  es: "Haz clic en “Generar páginas para imprimir” para ver la vista previa.",
                })}
              </p>
            )}
            {isBuilding && (
              <p
                className="print-preview-pane__placeholder print-preview-pane__placeholder--building"
                role="status"
                aria-live="polite"
              >
                <Spinner label={pick(lang, { en: "Building pages", pt: "Gerando páginas", es: "Generando páginas" })} />
                <span>{pick(lang, { en: "Building pages…", pt: "Gerando páginas…", es: "Generando páginas…" })}</span>
              </p>
            )}
            {error && (
              <div className="print-export-status print-export-status--error">
                {error}
              </div>
            )}
            {hasPreview && show4UpA6 && visiblePages && (
              <ImpositionLayout
                pages={visiblePages}
                targetPaperSize="A4"
                bookletPageSize={settings.pageSize}
                isDuplex={settings.isDuplex}
                pageOrdering={settings.pageOrdering}
                showCutMarks={settings.showCutMarks}
                lang={lang}
                bookletPageNumbers={bookletPageNumbers}
                isManualPass={isManualPass}
                duplexPass={settings.duplexPass}
              />
            )}
            {hasPreview && !show4UpA6 && visiblePages && (
              <OneUpPreview
                pages={visiblePages}
                bookletPageSize={settings.pageSize}
                isDuplex={settings.isDuplex}
                lang={lang}
                bookletPageNumbers={bookletPageNumbers}
                isManualPass={isManualPass}
                duplexPass={settings.duplexPass}
                showLabel={!isPreviewVariant}
              />
            )}
          </div>
        )}
      </div>
    </main>
  );
}
