import { useEffect, useRef } from "react";
import { useFitZoom } from "../useFitZoom";
import type { BookletPageSize, DuplexPass } from "../settings";
import { pick, type Lang } from "../lang";

function PageSlot({
  page,
  bookletPageNum,
  lang,
}: {
  page: HTMLElement;
  /** 1-based booklet page number to display. */
  bookletPageNum: number;
  lang: Lang;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = "";
    el.appendChild(page.cloneNode(true) as HTMLElement);
  }, [page]);
  return (
    <div className="one-up-preview__slot">
      <span className="one-up-preview__num">
        {pick(lang, { en: `Page ${bookletPageNum}`, pt: `Página ${bookletPageNum}`, es: `Página ${bookletPageNum}` })}
      </span>
      <div className="one-up-preview__clone" ref={ref} />
    </div>
  );
}

interface OneUpPreviewProps {
  pages: HTMLElement[];
  bookletPageSize: BookletPageSize;
  isDuplex: boolean;
  lang: Lang;
  bookletPageNumbers?: number[] | null;
  isManualPass?: boolean;
  duplexPass?: DuplexPass;
  /** Ordering is not a choice in the preview app, so its label is noise there. */
  showLabel?: boolean;
}

export default function OneUpPreview({
  pages,
  bookletPageSize,
  isDuplex,
  lang,
  bookletPageNumbers = null,
  isManualPass = false,
  duplexPass = "all",
  showLabel = true,
}: OneUpPreviewProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const zoom = useFitZoom(rootRef);
  const passSuffix =
    isManualPass && duplexPass !== "all"
      ? duplexPass === "odd"
        ? pick(lang, { en: " – odd pages only", pt: " – só páginas ímpares", es: " – solo páginas impares" })
        : pick(lang, { en: " – even pages only", pt: " – só páginas pares", es: " – solo páginas pares" })
      : "";

  return (
    <div
      className={
        "imposition-root one-up-preview" +
        (isDuplex ? " imposition-root--duplex" : "")
      }
      aria-label={
        pick(lang, { en: "Sequential page preview", pt: "Pré-visualização sequencial de páginas", es: "Vista previa secuencial de las páginas" })
      }
      ref={rootRef}
      style={{ "--fit-zoom": zoom } as React.CSSProperties}
    >
      {showLabel && (
        <p className="one-up-preview__label">
          {pick(lang, {
            en: `Sequential order (${bookletPageSize} pages)${passSuffix}`,
            pt: `Ordem sequencial (páginas ${bookletPageSize})${passSuffix}`,
            es: `Orden secuencial (páginas ${bookletPageSize})${passSuffix}`,
          })}
        </p>
      )}
      <div className="one-up-preview__stack">
        {pages.map((page, i) => (
          <PageSlot
            key={i}
            page={page}
            bookletPageNum={
              bookletPageNumbers && bookletPageNumbers[i] != null
                ? bookletPageNumbers[i]
                : i + 1
            }
            lang={lang}
          />
        ))}
      </div>
    </div>
  );
}
