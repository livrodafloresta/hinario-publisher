import { useEffect, useMemo, useRef, useState } from "react";
import { useFitZoom } from "../useFitZoom";
import type { BookletPageSize, DuplexPass, PageOrdering } from "../settings";
import { pick, type Lang } from "../lang";
import { imposePages, MIN_DUPLEX_PAGES, type SheetSide } from "../imposition";

interface ImpositionLayoutProps {
  pages: HTMLElement[];
  targetPaperSize: "A4";
  bookletPageSize: BookletPageSize;
  isDuplex: boolean;
  /** Cut & stack = stacks imposition; sequential = 1–4, 5–8, … per sheet. */
  pageOrdering: PageOrdering;
  showCutMarks: boolean;
  lang: Lang;
  /** When manual duplex pass: booklet page numbers (1-based) for slot labels. */
  bookletPageNumbers?: number[] | null;
  isManualPass?: boolean;
  duplexPass?: DuplexPass;
}

interface SheetSlots {
  front: (HTMLElement | null)[];
  back: (HTMLElement | null)[] | null;
}

function ImpositionSlot({
  page,
  bookletPageNum,
  lang,
}: {
  page: HTMLElement | null;
  /** 1-based booklet page number for label (when null, no label). */
  bookletPageNum: number | null;
  lang: Lang;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.innerHTML = "";
    if (page) {
      container.appendChild(page.cloneNode(true) as HTMLElement);
    }
  }, [page]);

  return (
    <div className="imposition-slot">
      <div className="imposition-slot__inner" ref={containerRef} />
      {bookletPageNum != null && (
        <div className="imposition-slot__debug-label">
          {pick(lang, {
            en: `A6-Page #${bookletPageNum}`,
            pt: `Página A6 nº ${bookletPageNum}`,
            es: `Página A6 n.º ${bookletPageNum}`,
          })}
        </div>
      )}
    </div>
  );
}

/** Center cross + 1 cm ticks at mid of each edge (dotted). */
function SheetCutMarks() {
  return (
    <div className="imposition-sheet__cut-marks" aria-hidden="true">
      <span className="imposition-cut-line imposition-cut-line--vertical" />
      <span className="imposition-cut-line imposition-cut-line--horizontal" />
      <span className="imposition-cut-line imposition-cut-line--edge-top" />
      <span className="imposition-cut-line imposition-cut-line--edge-bottom" />
      <span className="imposition-cut-line imposition-cut-line--edge-left" />
      <span className="imposition-cut-line imposition-cut-line--edge-right" />
    </div>
  );
}

function ImpositionSheetA4({
  slots,
  label,
  pages,
  bookletPageNumbers,
  showPageNumbers,
  keyPrefix,
  showCutMarks,
  lang,
}: {
  slots: (HTMLElement | null)[];
  label: string;
  pages: HTMLElement[];
  bookletPageNumbers: number[] | null;
  showPageNumbers: boolean;
  keyPrefix: string;
  showCutMarks: boolean;
  lang: Lang;
}) {
  return (
    <section className="imposition-sheet" aria-label={label}>
      {showCutMarks ? <SheetCutMarks /> : null}
      <div className="imposition-sheet__side imposition-sheet__side--front">
        <div className="imposition-grid">
          {slots.map((page, slotIndex) => {
            const idx = page ? pages.indexOf(page as HTMLElement) : -1;
            const bookletPageNum = !showPageNumbers
              ? null
              : idx >= 0 && bookletPageNumbers && bookletPageNumbers[idx] != null
                ? bookletPageNumbers[idx]
                : idx >= 0
                  ? idx + 1
                  : null;
            return (
              <ImpositionSlot
                key={`${keyPrefix}-${slotIndex}`}
                page={page}
                bookletPageNum={bookletPageNum}
                lang={lang}
              />
            );
          })}
        </div>
        {showPageNumbers && (
          <div className="imposition-sheet__label">{label}</div>
        )}
      </div>
    </section>
  );
}

export default function ImpositionLayout({
  pages,
  isDuplex,
  pageOrdering,
  showCutMarks,
  lang,
  bookletPageNumbers = null,
  isManualPass = false,
  duplexPass = "all",
}: ImpositionLayoutProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const zoom = useFitZoom(rootRef);
  const [showPageNumbers, setShowPageNumbers] = useState(true);
  const effectiveDuplex = isDuplex && pages.length >= MIN_DUPLEX_PAGES;
  const sequential = pageOrdering === "sequential";
  const passSuffix =
    isManualPass && duplexPass !== "all"
      ? duplexPass === "odd"
        ? pick(lang, { en: " – odd pages only", pt: " – só páginas ímpares", es: " – solo páginas impares" })
        : pick(lang, { en: " – even pages only", pt: " – só páginas pares", es: " – solo páginas pares" })
      : "";

  const sheets: SheetSlots[] = useMemo(() => {
    const toPages = (side: SheetSide) => side.map((i) => (i == null ? null : pages[i]));
    return imposePages(pages.length, { sequential, duplex: effectiveDuplex }).map(
      ({ front, back }) => ({ front: toPages(front), back: back && toPages(back) })
    );
  }, [pages, effectiveDuplex, sequential]);

  return (
    <div
      className={
        "imposition-root" +
        (isDuplex ? " imposition-root--duplex" : "")
      }
      aria-label={
        pick(lang, { en: "4-up A4 preview", pt: "Pré-visualização 4-em-1 em A4", es: "Vista previa 4 en 1 en A4" })
      }
      ref={rootRef}
      style={{ "--fit-zoom": zoom } as React.CSSProperties}
    >
      <div className="imposition-root__header">
        <p className="one-up-preview__label">
          {pick(lang, {
            en: `4× A6 per A4 sheet (${
                sequential
                  ? "sequential order"
                  : "cut & stack imposition"
              })${passSuffix}`,
            pt: `4× A6 por folha A4 (${
                sequential
                  ? "ordem sequencial"
                  : "imposição Cut & Stack"
              })${passSuffix}`,
            es: `4× A6 por hoja A4 (${
                sequential
                  ? "orden secuencial"
                  : "imposición Cut & Stack"
              })${passSuffix}`,
          })}
        </p>
        {sheets.length > 0 && (
          <button
            type="button"
            className="imposition-root__toggle"
            onClick={() => setShowPageNumbers((v) => !v)}
          >
            {showPageNumbers
              ? pick(lang, {
                  en: "Hide page numbers",
                  pt: "Ocultar números de página",
                  es: "Ocultar números de página",
                })
              : pick(lang, {
                  en: "Show page numbers",
                  pt: "Mostrar números de página",
                  es: "Mostrar números de página",
                })}
          </button>
        )}
      </div>
      {isDuplex && !effectiveDuplex && pages.length > 0 && (
        <p
          className="imposition-root__hint"
          style={{ margin: "0 0 8px", fontSize: "0.85rem", color: "#64748b" }}
        >
          Duplex 4-up needs 8+ booklet pages; showing simplex until then (
          {pages.length} pages).
        </p>
      )}
      {sheets.map((sheet, sheetIndex) =>
        !effectiveDuplex || !sheet.back ? (
          <ImpositionSheetA4
            key={`s-${sheetIndex}-front`}
            slots={sheet.front}
            label={
              pick(lang, {
                en: `Sheet ${sheetIndex + 1} – front`,
                pt: `Folha ${sheetIndex + 1} – frente`,
                es: `Hoja ${sheetIndex + 1} – anverso`,
              })
            }
            pages={pages}
            bookletPageNumbers={bookletPageNumbers}
            showPageNumbers={showPageNumbers}
            keyPrefix={`f-${sheetIndex}`}
            showCutMarks={showCutMarks}
            lang={lang}
          />
        ) : effectiveDuplex ? (
          <div key={`s-${sheetIndex}`} className="imposition-duplex-pair">
            <ImpositionSheetA4
              slots={sheet.front}
              label={
                pick(lang, {
                  en: `Sheet ${sheetIndex + 1} – front (print first)`,
                  pt: `Folha ${sheetIndex + 1} – frente (imprimir primeiro)`,
                  es: `Hoja ${sheetIndex + 1} – anverso (imprimir primero)`,
                })
              }
              pages={pages}
              bookletPageNumbers={bookletPageNumbers}
              showPageNumbers={showPageNumbers}
              keyPrefix={`f-${sheetIndex}`}
              showCutMarks={showCutMarks}
              lang={lang}
            />
            <ImpositionSheetA4
              slots={sheet.back}
              label={
                pick(lang, {
                  en: `Sheet ${sheetIndex + 1} – back (flip long edge)`,
                  pt: `Folha ${sheetIndex + 1} – verso (virar na borda longa)`,
                  es: `Hoja ${sheetIndex + 1} – reverso (voltear por el borde largo)`,
                })
              }
              pages={pages}
              bookletPageNumbers={bookletPageNumbers}
              showPageNumbers={showPageNumbers}
              keyPrefix={`b-${sheetIndex}`}
              showCutMarks={showCutMarks}
              lang={lang}
            />
          </div>
        ) : null
      )}
    </div>
  );
}
