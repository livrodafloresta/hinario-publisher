import { useMemo, useRef } from "react";
import type { HinarioSettings, BookletPageSize, PageOrdering } from "../settings";
import type { BuildSheetStats } from "../buildSheetStats";
import { computeBuildSheetStats } from "../buildSheetStats";
import Spinner from "./Spinner";
import InfoTooltip from "./InfoTooltip";
import { pick, type Lang } from "../lang";
import { needsSystemPrintDialogHint, systemPrintDialogHint } from "../systemPrintDialog";

interface SidebarPrintLayoutProps {
  settings: HinarioSettings;
  onChange: (updates: Partial<HinarioSettings>) => void;
  onBuild: () => void;
  onPrint: () => void;
  lang: Lang;
  canBuild: boolean;
  isBuilding: boolean;
  buildDisabled: boolean;
  showPrintButton: boolean;
  printDisabled: boolean;
  controlsDisabled: boolean;
  /** Set after a successful Build (cleared when settings change / new build). */
  buildStats: BuildSheetStats | null;
  printSectionOpen: boolean;
  pageLayoutSectionOpen: boolean;
  onTogglePrintSection: () => void;
  onTogglePageLayoutSection: () => void;
  /** Number of the first card here: 2 after the upload card, 1 without it. */
  firstStep?: number;
}

export default function SidebarPrintLayout({
  settings,
  onChange,
  onBuild,
  onPrint,
  lang,
  canBuild,
  isBuilding,
  buildDisabled,
  showPrintButton,
  printDisabled,
  controlsDisabled,
  buildStats,
  printSectionOpen,
  pageLayoutSectionOpen,
  onTogglePrintSection,
  onTogglePageLayoutSection,
  firstStep = 2,
}: SidebarPrintLayoutProps) {
  /**
   * Sheet count follows current sidebar settings. Build always produces the full booklet
   * (margins and page ordering applied); for manual duplex we show stats for the current
   * pass only (odd or even half, single-sided sheet count).
   */
  const summaryStats = useMemo(() => {
    if (buildStats == null) return null;
    const fullPages = buildStats.bookletPages;
    const isManualPass =
      settings.isDuplex &&
      settings.duplexStrategy === "manual" &&
      (settings.duplexPass === "odd" || settings.duplexPass === "even");
    if (!isManualPass) {
      return computeBuildSheetStats(fullPages, settings);
    }
    const effectivePages =
      settings.duplexPass === "odd"
        ? Math.ceil(fullPages / 2)
        : Math.floor(fullPages / 2);
    return computeBuildSheetStats(effectivePages, {
      ...settings,
      isDuplex: false,
    });
  }, [buildStats, settings]);


  const assetBase = (import.meta.env.BASE_URL || "/").replace(/\/?$/, "/");

  const setPageSize = (size: BookletPageSize) => {
    if (controlsDisabled) return;
    const updates: Partial<HinarioSettings> = { pageSize: size };
    if (size === "A4") updates.pageOrdering = "sequential";
    onChange(updates);
  };

  const setOrdering = (ordering: PageOrdering) => {
    if (controlsDisabled || (ordering === "cutStack" && settings.pageSize === "A4"))
      return;
    onChange({ pageOrdering: ordering });
  };

  const cutStackDisabled = settings.pageSize === "A4" || controlsDisabled;
  const cutMarksFieldRef = useRef<HTMLDivElement>(null);

  return (
    <>
      <section className="settings-panel__card settings-panel__section settings-panel__section--print-layout">
        <button
          type="button"
          className="settings-panel__accordion-trigger"
          aria-expanded={printSectionOpen}
          id="settings-acc-print-head"
          aria-controls="settings-acc-print-panel"
          onClick={onTogglePrintSection}
        >
          <h2 className="settings-panel__card-title settings-panel__card-title--accordion">
            <span className="settings-panel__card-step">{firstStep}</span>
            {pick(lang, { en: "Print setup", pt: "Configuração de impressão", es: "Configuración de impresión" })}
          </h2>
          <span
            className={
              "settings-panel__accordion-chevron" +
              (printSectionOpen
                ? " settings-panel__accordion-chevron--open"
                : "")
            }
            aria-hidden
          />
        </button>
        {printSectionOpen && (
          <div
            id="settings-acc-print-panel"
            className="settings-panel__accordion-panel"
            role="region"
            aria-labelledby="settings-acc-print-head"
          >
            {/* Paper Size Field */}
            <div className="sidebar-print__field sidebar-print__field--paper-size">
              <span className="sidebar-print__label sidebar-print__label--with-info">
                {pick(lang, { en: "Paper size", pt: "Tamanho do papel", es: "Tamaño del papel" })}
                <InfoTooltip
                  text={pick(lang, {
                    en: "Sheets are always A4 when you print (e.g. four A6 pages per sheet).",
                    pt: "As folhas são sempre A4 na impressão (por exemplo, quatro páginas A6 por folha).",
                    es: "Al imprimir, las hojas son siempre A4 (por ejemplo, cuatro páginas A6 por hoja).",
                  })}
                />
              </span>
              <div className="sidebar-pill-row" aria-label="Paper size (fixed)">
                <span className="sidebar-pill sidebar-pill--active sidebar-pill--fixed" aria-current="true">
                  A4
                </span>
              </div>
            </div>

            {/* Final Hinario Size Field */}
            <div className="sidebar-print__field">
              <span className="sidebar-print__label">
                {pick(lang, { en: "Final hinário size", pt: "Tamanho final do hinário", es: "Tamaño final del hinario" })}
              </span>
              <div className="sidebar-pill-row" role="group">
                {(["A6", "A4"] as const).map((size) => (
                  <button
                    key={size}
                    type="button"
                    disabled={controlsDisabled}
                    className={"sidebar-pill" + (settings.pageSize === size ? " sidebar-pill--active" : "")}
                    onClick={() => setPageSize(size)}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            {/* Page Ordering Cards */}
            <div className="sidebar-print__field">
              <span className="sidebar-print__label">
                {pick(lang, { en: "Page ordering", pt: "Ordenação das páginas", es: "Orden de las páginas" })}
              </span>
              <div className="ordering-cards">
                {/* Sequential Card */}
                <button
                  type="button"
                  disabled={controlsDisabled}
                  className={"ordering-card ordering-card--sequential" + (settings.pageOrdering === "sequential" ? " ordering-card--selected" : "")}
                  onClick={() => setOrdering("sequential")}
                >
                  <span className="ordering-card__title-row">
                    <span className="ordering-card__title">Sequential</span>
                    {settings.pageSize === "A6" && (
                      <InfoTooltip
                        text={pick(lang, {
                          en: "Pages ordered in sequential order. Recommended for manual cutting with scissors. Needs manual sorting.",
                          pt: "Páginas em ordem sequencial. Recomendado para corte manual com tesoura. Requer ordenação manual.",
                          es: "Páginas en orden secuencial. Recomendado si cortas a mano con tijeras. Después hay que ordenarlas a mano.",
                        })}
                      />
                    )}
                  </span>
                  <span className="ordering-card__figure">
                  <img
                    className="ordering-card__img"
                    src={`${assetBase}assets/sequential${settings.pageSize === "A4" ? "-a4" : ""}.svg`}
                    alt=""
                  />
                  </span>
                </button>

                {/* Cut & Stack Card */}
                <button
                  type="button"
                  disabled={cutStackDisabled}
                  className={"ordering-card ordering-card--cut-stack" + (settings.pageOrdering === "cutStack" ? " ordering-card--selected" : "")}
                  onClick={() => setOrdering("cutStack")}
                >
                  <span className="ordering-card__title-row">
                    <span className="ordering-card__title">{"Cut & Stack"}</span>
                    <InfoTooltip
                      content={pick(lang, {
                        en: (
                          <>
                            Pages ordered in four stacks for faster sorting. You will need a paper cutter.
                            <br />
                            <br />
                            First, cut the stack vertically and then horizontally. Then stack the resulting sections on top of each other in the following order: top left, top right, bottom left, and finally bottom right.
                          </>
                        ),
                        pt: (
                          <>
                            Páginas em quatro pilhas para ordenação mais rápida. Você precisará de um cortador de papel.
                            <br />
                            <br />
                            Corte a pilha primeiro na vertical e depois na horizontal. Em seguida, sobreponha as pilhas resultantes na seguinte ordem: canto superior esquerdo, canto superior direito, canto inferior esquerdo e, por último, canto inferior direito.
                          </>
                        ),
                        es: (
                          <>
                            Páginas repartidas en cuatro pilas para ordenarlas más rápido. Necesitarás una guillotina.
                            <br />
                            <br />
                            Corta primero la pila en vertical y después en horizontal. Luego coloca los montones resultantes uno encima de otro en este orden: arriba a la izquierda, arriba a la derecha, abajo a la izquierda y, por último, abajo a la derecha.
                          </>
                        ),
                      })}
                    />
                  </span>
                  <span className="ordering-card__figure">
                    <img className="ordering-card__img" src={`${assetBase}assets/cut-and-stack.svg`} alt="" />
                  </span>
                </button>
              </div>
            </div>

            {/* Print Mode Field */}
            <div className="sidebar-print__field">
              <span className="sidebar-print__label">
                {pick(lang, { en: "Print mode", pt: "Modo de impressão", es: "Modo de impresión" })}
                <InfoTooltip
                  text={pick(lang, { en: "Print on one or both sides of the paper?", pt: "Imprimir em um ou nos dois lados do papel?", es: "¿Imprimir por una cara o por las dos?" })}
                />
              </span>
              <div className="sidebar-pill-row" role="group">
                <button
                  type="button"
                  disabled={controlsDisabled}
                  className={"sidebar-pill" + (!settings.isDuplex ? " sidebar-pill--active" : "")}
                  onClick={() => onChange({ isDuplex: false, duplexStrategy: "auto", duplexPass: "all" })}
                >
                  {pick(lang, { en: "Single-sided", pt: "Somente frente", es: "A una cara" })}
                </button>
                <button
                  type="button"
                  disabled={controlsDisabled}
                  className={"sidebar-pill" + (settings.isDuplex ? " sidebar-pill--active" : "")}
                  onClick={() => onChange({ isDuplex: true, duplexStrategy: settings.duplexStrategy ?? "auto" })}
                >
                  {pick(lang, { en: "Double-sided", pt: "Frente e verso", es: "A doble cara" })}
                </button>
              </div>
            </div>

            {/* Manual Duplex Options */}
            {settings.isDuplex && (
              <div className="sidebar-print__field">
                <span className="sidebar-print__label">
                  {pick(lang, { en: "Double-sided printing", pt: "Modo de impressão frente e verso", es: "Impresión a doble cara" })}
                </span>
                <div className="sidebar-print__radio-group" role="radiogroup">
                  <label className="sidebar-print__radio">
                    <input
                      type="radio"
                      name="duplex-strategy"
                      checked={settings.duplexStrategy === "auto"}
                      disabled={controlsDisabled}
                      onChange={() => onChange({ duplexStrategy: "auto", duplexPass: "all" })}
                    />
                    <span className="sidebar-print__radio-text">
                      Automatic
                      <InfoTooltip text={pick(lang, { en: "Your printer can print on both sides.", pt: "Sua impressora imprime nos dois lados.", es: "Tu impresora puede imprimir por las dos caras." })} />
                    </span>
                  </label>
                  <label className="sidebar-print__radio">
                    <input
                      type="radio"
                      name="duplex-strategy"
                      checked={settings.duplexStrategy === "manual"}
                      disabled={controlsDisabled}
                      onChange={() => onChange({ duplexStrategy: "manual", duplexPass: "odd" })}
                    />
                    <span className="sidebar-print__radio-text">
                      {pick(lang, { en: "Manual", pt: "Manual", es: "Manual" })}
                      <InfoTooltip
                        text={pick(lang, {
                          en: "Print odd-numbered pages first, then rotate the paper stack and print even-numbered pages.",
                          pt: "Imprima primeiro as páginas ímpares, depois gire a pilha de papel e imprima as páginas pares.",
                          es: "Imprime primero las páginas impares; después gira la pila de papel e imprime las páginas pares.",
                        })}
                      />
                    </span>
                  </label>
                </div>
              </div>
            )}

            {/* Current print pass (only when manual duplex) */}
            {settings.isDuplex && settings.duplexStrategy === "manual" && (
              <div className="sidebar-print__field">
                <span className="sidebar-print__label">
                  Current print pass
                  <InfoTooltip
                    text={pick(lang, {
                      en: "Print in 2 passes. Rotate the paper stack in between.",
                      pt: "Imprima em 2 passagens. Gire a pilha de papel entre as passagens.",
                      es: "Imprime en 2 pasadas. Gira la pila de papel entre una y otra.",
                    })}
                  />
                </span>
                <div className="sidebar-print__radio-group" role="radiogroup">
                  <label className="sidebar-print__radio">
                    <input
                      type="radio"
                      name="duplex-pass"
                      checked={settings.duplexPass === "odd"}
                      disabled={controlsDisabled}
                      onChange={() => onChange({ duplexPass: "odd" })}
                    />
                    <span className="sidebar-print__radio-text">
                      {pick(lang, { en: "Print odd-numbered pages", pt: "Páginas ímpares", es: "Imprimir páginas impares" })}
                      <InfoTooltip
                        text={pick(lang, {
                          en: "All front sides / right-hand pages.",
                          pt: "Todas as frentes / páginas da direita.",
                          es: "Todos los anversos / páginas de la derecha.",
                        })}
                      />
                    </span>
                  </label>
                  <label className="sidebar-print__radio">
                    <input
                      type="radio"
                      name="duplex-pass"
                      checked={settings.duplexPass === "even"}
                      disabled={controlsDisabled}
                      onChange={() => onChange({ duplexPass: "even" })}
                    />
                    <span className="sidebar-print__radio-text">
                      {pick(lang, { en: "Print even-numbered pages", pt: "Páginas pares", es: "Imprimir páginas pares" })}
                      <InfoTooltip
                        text={pick(lang, {
                          en: "All back sides / left-hand pages.",
                          pt: "Todos os versos / páginas da esquerda.",
                          es: "Todos los reversos / páginas de la izquierda.",
                        })}
                      />
                    </span>
                  </label>
                </div>
              </div>
            )}
          </div>
        )}
    </section >

      <section className="settings-panel__card settings-panel__section settings-panel__section--page-layout">
        <button
          type="button"
          className="settings-panel__accordion-trigger"
          aria-expanded={pageLayoutSectionOpen}
          id="settings-acc-layout-head"
          aria-controls="settings-acc-layout-panel"
          onClick={onTogglePageLayoutSection}
        >
          <h2 className="settings-panel__card-title settings-panel__card-title--accordion">
            <span className="settings-panel__card-step">{firstStep + 1}</span>
            {pick(lang, { en: "Page layout", pt: "Layout das páginas", es: "Diseño de página" })}
          </h2>
          <span
            className={
              "settings-panel__accordion-chevron" +
              (pageLayoutSectionOpen
                ? " settings-panel__accordion-chevron--open"
                : "")
            }
            aria-hidden
          />
        </button>
        {pageLayoutSectionOpen && (
          <div
            id="settings-acc-layout-panel"
            className="settings-panel__accordion-panel"
            role="region"
            aria-labelledby="settings-acc-layout-head"
          >
        <div className="layout-controls__field">
          <label htmlFor="font-scale">
            {pick(lang, { en: "Scale the font size", pt: "Ajustar o tamanho da fonte", es: "Ajustar el tamaño de la letra" })}
          </label>
          <input
            id="font-scale"
            type="range"
            min={0.7}
            max={1.4}
            step={0.05}
            value={settings.fontScale}
            disabled={controlsDisabled}
            onChange={(e) =>
              onChange({ fontScale: parseFloat(e.target.value) })
            }
          />
          <span className="layout-controls__value">
            {Math.round(settings.fontScale * 100)}%
          </span>
        </div>
        {settings.pageSize === "A6" && (
          <div
            ref={cutMarksFieldRef}
            className="layout-controls__field layout-controls__field--cut-marks sidebar-print__field--cut-marks-tip"
          >
            <label className="layout-controls__check layout-controls__check--cut-marks">
              <input
                type="checkbox"
                checked={settings.showCutMarks}
                disabled={controlsDisabled}
                onChange={(e) => onChange({ showCutMarks: e.target.checked })}
              />
              <span className="layout-controls__check-text">
                {pick(lang, { en: "Show cut marks", pt: "Mostrar marcas de corte", es: "Mostrar marcas de corte" })}
                <InfoTooltip
                  ariaLabel={
                    pick(lang, { en: "Cut marks help", pt: "Ajuda sobre marcas de corte", es: "Ayuda sobre las marcas de corte" })
                  }
                  content={
                    pick(lang, {
                      en: "Show where to cut with a cross in the middle and 1\u00a0cm ticks at the edges. If you have a paper cutter that aligns the blade for you, you can omit them.",
                      pt: "Mostra onde cortar com uma cruz no meio e marcas de 1 cm nas bordas. Se você tiver um cortador de papel que alinhe a lâmina para você, pode omitir essas marcas.",
                      es: "Muestra dónde cortar con una cruz en el centro y marcas de 1\u00a0cm en los bordes. Si tienes una guillotina que alinea la cuchilla por ti, puedes omitirlas.",
                    })
                  }
                />
              </span>
            </label>
          </div>
        )}
          </div>
        )}
      </section>

      <div className="sidebar-print__build">
        {summaryStats != null && (
          <div
            className="sidebar-print__build-stats"
            aria-live="polite"
          >
            <div className="sidebar-print__build-stats-row">
              <span className="sidebar-print__build-stats-label">
                {pick(lang, {
                  en: `${summaryStats.bookletLabel} pages`,
                  pt: `Páginas ${summaryStats.bookletLabel}`,
                  es: `Páginas ${summaryStats.bookletLabel}`,
                })}
              </span>
              <span className="sidebar-print__build-stats-value">
                {summaryStats.bookletPages}
              </span>
            </div>
            <div className="sidebar-print__build-stats-row">
              <span className="sidebar-print__build-stats-label">
                {pick(lang, { en: "A4 paper sheets", pt: "Folhas A4", es: "Hojas A4" })}
              </span>
              <span className="sidebar-print__build-stats-value">
                {summaryStats.a4Sheets}
              </span>
            </div>
          </div>
        )}
        <button
          type="button"
          className={
            "sidebar-btn sidebar-btn--block" +
            (isBuilding
              ? " sidebar-btn--with-spinner sidebar-btn--busy"
              : "")
          }
          disabled={
            controlsDisabled || !canBuild || isBuilding || buildDisabled
          }
          onClick={onBuild}
        >
          {isBuilding ? (
            <>
              <Spinner
                onAccent
                label={pick(lang, { en: "Building pages", pt: "Gerando páginas", es: "Generando páginas" })}
              />
              <span>{pick(lang, { en: "Building…", pt: "Gerando…", es: "Generando…" })}</span>
            </>
          ) : (
            pick(lang, { en: "Build printable pages", pt: "Gerar páginas para impressão", es: "Generar páginas para imprimir" })
          )}
        </button>
        {showPrintButton && (
          <>
            <button
              type="button"
              className={
                "sidebar-btn sidebar-btn--block" +
                (controlsDisabled || printDisabled
                  ? " sidebar-btn--with-spinner sidebar-btn--busy"
                  : "")
              }
              disabled={controlsDisabled || printDisabled}
              onClick={onPrint}
            >
              {controlsDisabled || printDisabled ? (
                <>
                  <Spinner
                    onAccent
                    label={
                      controlsDisabled
                        ? pick(lang, { en: "Load an hinário", pt: "Envie um hinário", es: "Sube un hinario" })
                        : pick(lang, { en: "Preparing print", pt: "Preparando impressão", es: "Preparando la impresión" })
                    }
                  />
                  <span>
                    {controlsDisabled
                      ? pick(lang, { en: "Load an hinário…", pt: "Envie um hinário…", es: "Sube un hinario…" })
                      : pick(lang, { en: "Wait for preview…", pt: "Aguarde a pré-visualização…", es: "Espera a la vista previa…" })}
                  </span>
                </>
              ) : (
                "Print / Save as PDF"
              )}
            </button>
            {!printDisabled && (
              <ul className="sidebar-print__pdf-warning" role="note">
                <li>
                  <span className="sidebar-print__pdf-warning-heading-text">
                    {pick(lang, { en: "Important settings:", pt: "Configurações importantes:", es: "Configuración importante:" })}
                  </span>
                </li>
                {needsSystemPrintDialogHint() && (
                  <>
                    <li className="sidebar-print__pdf-warning-spacer" aria-hidden="true" />
                    <li>
                      <span className="sidebar-print__pdf-warning-text">{systemPrintDialogHint(lang)}</span>
                    </li>
                  </>
                )}
                <li className="sidebar-print__pdf-warning-spacer" aria-hidden="true" />
                <li className="sidebar-print__pdf-warning--numbered">
                  <span className="sidebar-print__pdf-warning-icon" aria-hidden="true">
                    1
                  </span>
                  <span className="sidebar-print__pdf-warning-text">
                    {pick(lang, { en: "Hide any footer or header", pt: "Desative rodapés e cabeçalhos", es: "Sin encabezados ni pies de página" })}
                  </span>
                </li>
                <li className="sidebar-print__pdf-warning--numbered">
                  <span className="sidebar-print__pdf-warning-icon" aria-hidden="true">
                    2
                  </span>
                  <span className="sidebar-print__pdf-warning-text">
                    {pick(lang, { en: "Set to A4", pt: "Defina o papel como A4", es: "Tamaño del papel: A4" })}
                  </span>
                </li>
                <li className="sidebar-print__pdf-warning--numbered">
                  <span className="sidebar-print__pdf-warning-icon" aria-hidden="true">
                    3
                  </span>
                  <span className="sidebar-print__pdf-warning-text">
                    {pick<React.ReactNode>(lang, {
                      en: (
                        <>
                          Set <em>Scaling</em> to 100%
                        </>
                      ),
                      pt: "Defina a opção de Escala para 100%",
                      es: (
                        <>
                          <em>Escala</em> al 100&nbsp;%
                        </>
                      ),
                    })}
                  </span>
                </li>
                <li className="sidebar-print__pdf-warning-spacer" aria-hidden="true" />
                <li className="sidebar-print__pdf-warning-spacer" aria-hidden="true" />
                <li>
                  <span
                    className="sidebar-print__pdf-warning-icon sidebar-print__pdf-warning-icon--triangle"
                    aria-hidden="true"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      aria-hidden="true"
                    >
                      <path
                        d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M12 9v4"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M12 17h.01"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <span className="sidebar-print__pdf-warning-text">
                    {pick(lang, {
                      en: "Don't print directly, save as PDF",
                      pt: "Não imprima diretamente, salve como PDF",
                      es: "No imprimas directamente: guárdalo como PDF",
                    })}
                  </span>
                </li>
                <li className="sidebar-print__pdf-warning-spacer" aria-hidden="true" />
                <li>
                  <span
                    className="sidebar-print__pdf-warning-icon sidebar-print__pdf-warning-icon--triangle"
                    aria-hidden="true"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      aria-hidden="true"
                    >
                      <path
                        d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M12 9v4"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M12 17h.01"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>
                  <span className="sidebar-print__pdf-warning-text">
                    {pick(lang, {
                      en: "Compare PDF with preview!",
                      pt: "Depois compare o PDF com a pré-visualização",
                      es: "¡Compara el PDF con la vista previa!",
                    })}
                  </span>
                </li>
              </ul>
            )}
          </>
        )}
      </div>
    </>
  );
}
