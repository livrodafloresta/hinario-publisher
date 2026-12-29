/**
 * PrintLayout renders the full Hinario as HTML for print/PDF output.
 * Plain HTML/CSS; src/paged-export-worker.ts cuts it into pages.
 */

import {
  computeRepeatBarSegments,
  type Line,
  type RepeatBarSegment,
  type Stanza,
} from "@livrodafloresta/lvr";
import type { Hinario, HinarioSong } from "../types";
import type { HinarioSettings } from "../settings";
import { pick, type Lang } from "../lang";
import { SLE } from "./SLE";

interface PrintLayoutProps {
  hinario: Hinario;
  settings: HinarioSettings;
  lang?: Lang;
  /** The "this hinario belongs to" page is dead weight in the preview app. */
  showOwnerPage?: boolean;
}

interface SongLineRowProps {
  line: Line;
  barSegmentsForStanza: RepeatBarSegment[][];
  lineIndex: number;
  maxLevelInStanza: number;
}

function SongLineRow({ line, barSegmentsForStanza, lineIndex, maxLevelInStanza }: SongLineRowProps) {
  const hasRepeat = !!line.r;
  const classes = [
    "print-line",
    hasRepeat ? "print-line--repeat" : "",
    line.p ? "print-line--paragraph" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const segs = barSegmentsForStanza[lineIndex] ?? [];
  const sorted = segs.slice().sort((a, b) => a.level - b.level);
  const clampedMax = Math.max(1, maxLevelInStanza || 1);

  const bars =
    sorted.length > 0 ? (
      <div className="print-line__bars" aria-hidden="true">
        {sorted.map((seg) => {
          // Map bar levels to columns: highest level as inner column near the text.
          const columnIndex = Math.max(0, clampedMax - seg.level);
          const COLUMN_EM = 0.25;
          const heightEm = 1 + seg.extendUp + seg.extendDown;
          return (
            <span
              key={seg.level}
              className="print-line__bar-layer"
              style={{
                insetInlineEnd: `${columnIndex * COLUMN_EM}em`,
                top: `${-seg.extendUp}em`,
                height: `${heightEm}em`,
              }}
            />
          );
        })}
      </div>
    ) : (
      <div className="print-line__bars" aria-hidden="true" />
    );

  return (
    <div className={classes}>
      <div className="print-line__lnotation">
        {line.ln ?? ""}
      </div>
      {bars}
      <div className="print-line__content">
        <span className="print-line__text">{line.t}</span>
      </div>
    </div>
  );
}

function StropheBlock({ strophe, stropheIndex }: { strophe: Stanza; stropheIndex: number }) {
  // Use 1 "unit" as base line height and map units to em in CSS.
  const lineHeight = 1;
  const paragraphGap = 0;
  const barSegmentsForStanza = computeRepeatBarSegments(strophe.l, {
    lineHeight,
    paragraphGap,
    // No overhang; the connector closes the gaps between lines.
    overhangTopPortion: 0,
    overhangBottomPortion: 0,
    connectorPx: 1,
  });
  const maxLevelInStanza = strophe.l.reduce((max, l) => Math.max(max, Number(l.r ?? 0)), 0);

  return (
    <div className="print-strophe" key={stropheIndex}>
      {strophe.l.map((line, i) => (
        <SongLineRow
          key={i}
          line={line}
          barSegmentsForStanza={barSegmentsForStanza}
          lineIndex={i}
          maxLevelInStanza={maxLevelInStanza}
        />
      ))}
    </div>
  );
}

/** "Offered to: X" in the hinário's language, as in the app and the web editor. */
function offeredLabel(lang: Lang, name: string): string {
  return pick(lang, {
    en: `Offered to: ${name}`,
    pt: `Ofertado a: ${name}`,
    es: `Ofrecido a: ${name}`,
  });
}

function HinoBlock({
  song,
  showAuthor: authorWanted,
  lang,
}: {
  song: HinarioSong;
  showAuthor: boolean;
  lang: Lang;
}) {
  // As on the app's hino screen: the author shows only when the hinário has several
  // (one author is on the cover already). Where it is hidden, "offered to" takes its
  // place under the title; with the author shown, it goes below the last stanza.
  const showAuthor = authorWanted && !!song.recebidopor;
  const offered = song.ofereceupara ? offeredLabel(lang, song.ofereceupara) : "";
  const offeredInHeader = !!offered && !showAuthor;
  /* Always break-before: page. break-before: right per hino with duplex used to
   * force recto starts but inserts blank versos whenever the previous hino ended
   * on a recto — roughly doubling page count in the PDF. Mirrored margins still
   * follow page index in the export worker (pagedjs_left/right_page). */
  return (
    <article className="print-hino" style={{ breakBefore: "page" }}>
      <header className="print-hino__header">
        <div className="print-hino__heading">
          <div className="print-hino__number">{song.hinarioNumber}</div>
          <div className="print-hino__rule" />
          <h2 className="print-hino__title">{song.title}</h2>
        </div>
        {showAuthor || offeredInHeader || song.notation ? (
          <div className="print-hino__meta">
            {showAuthor && (
              <p className="print-hino__author">{song.recebidopor}</p>
            )}
            {offeredInHeader && (
              <p className="print-hino__author">{offered}</p>
            )}
            {song.notation && (
              <p className="print-hino__notation">{song.notation}</p>
            )}
          </div>
        ) : null}
      </header>
      <div className="print-hino__body">
        {song.words.map((strophe, i) => {
          const isLast = i === song.words.length - 1;
          if (isLast) {
            return (
              <div key={i} className="print-hino__last-block">
                <StropheBlock strophe={strophe} stropheIndex={i} />
                {offered && !offeredInHeader && (
                  <p className="print-hino__offered">{offered}</p>
                )}
                <SLE />
              </div>
            );
          }
          return <StropheBlock key={i} strophe={strophe} stropheIndex={i} />;
        })}
      </div>
    </article>
  );
}

export default function PrintLayout({
  hinario,
  settings,
  lang = "en",
  showOwnerPage = true,
}: PrintLayoutProps) {
  const { fontScale, pageSize, bindingType, isDuplex } = settings;
  const fontSizeBase = settings.fontSizeBase * fontScale;

  const uniqueAuthors = new Set(
    hinario.songs
      .map((s) => s.recebidopor?.trim())
      .filter((name): name is string => !!name)
  );
  const hasSingleAuthor = uniqueAuthors.size === 1;

  return (
    <div
      className="print-layout"
      data-page-size={pageSize}
      data-binding={bindingType}
      data-duplex={isDuplex ? "true" : "false"}
      style={{ "--font-size-base": `${fontSizeBase}pt` } as React.CSSProperties}
    >
      <div className="print-layout__cover">
        <h1 className="print-cover__title">{hinario.title}</h1>
        <div className="print-hino__rule" />
        {hinario.recebidopor && (
          <p className="print-cover__author">{hinario.recebidopor}</p>
        )}
      </div>
      {/* Short block + separate break sentinel: Paged.js cannot split one tall
          flex/padding block; break-after must sit on a zero-height node. */}
      {showOwnerPage && (
        <>
          <div className="print-owner-content">
            <p className="print-owner-page__label">
              {pick(lang, {
                en: "This hinário belongs to:",
                pt: "Este hinário pertence a:",
                es: "Este hinario pertenece a:",
              })}
            </p>
            <div className="print-owner-page__box" />
            <div className="print-owner-page__post-box-gap" aria-hidden="true" />
            <p className="print-footer-page__text">
              {pick(lang, {
                en: "This hinário was created on ",
                pt: "Este hinário foi criado em ",
                es: "Este hinario se creó en ",
              })}
              <u>LivroDaFloresta.com</u>
              <br />
              {pick(lang, {
                en: "with help from the smartphone app",
                pt: "com a ajuda do app para celular",
                es: "con la ayuda de la app móvil",
              })}
              <br />
              <i>O Livro Da Floresta</i>
            </p>
          </div>
          <div className="print-page-break-after" aria-hidden="true" />
        </>
      )}
      {hinario.songs.map((song) => (
        <HinoBlock
          key={song.key}
          song={song}
          showAuthor={!hasSingleAuthor}
          lang={lang}
        />
      ))}
    </div>
  );
}
