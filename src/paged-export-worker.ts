/**
 * Export iframe: measurement-based pagination (no Paged.js chunker).
 * Output .pagedjs_page shells for ImpositionLayout.
 */
import { cssUrl } from "./cssUrl";

const MM_TO_PX = (mm: number) => (mm * 96) / 25.4;

const M_TOP_MM = 18;
const M_BOT_MM = 12;
const M_L_MM = 22;
// Simplex: left=22mm, right=12mm
// Duplex (outside=14mm, inside/binding=22mm): content width uses left=22mm and outside/right=14mm.
const M_R_SIMPLEX_MM = 12;
const M_R_DUPLEX_OUTER_MM = 14;
const A6_PAGE_HEIGHT_MM = 148.4;
/** A4 logical height: 0.2mm under ISO 297mm — Safari (macOS) often inserts blank pages at full A4. */
const A4_PAGE_HEIGHT_MM = 296.8;
// Must match the CSS print-time "Safari 17 Emergency Patch" shrink:
// `.imposition-root .pagedjs_pagebox { max-height: calc(... - 0.5mm) }`
// Without this, pages that exactly fit can get clipped at the bottom.
const PAGEBOX_SHRINK_BUFFER_MM = 0.5;

function loadStylesheet(href: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = cssUrl(href);
    link.onload = () => resolve();
    link.onerror = () => reject(new Error(`CSS failed: ${href}`));
    document.head.appendChild(link);
  });
}

const PAGE_SHELL_HTML = `
<div class="pagedjs_page">
	<div class="pagedjs_sheet">
		<div class="pagedjs_bleed pagedjs_bleed-top"><div class="pagedjs_marks-crop"></div><div class="pagedjs_marks-middle"><div class="pagedjs_marks-cross"></div></div><div class="pagedjs_marks-crop"></div></div>
		<div class="pagedjs_bleed pagedjs_bleed-bottom"><div class="pagedjs_marks-crop"></div><div class="pagedjs_marks-middle"><div class="pagedjs_marks-cross"></div></div><div class="pagedjs_marks-crop"></div></div>
		<div class="pagedjs_bleed pagedjs_bleed-left"><div class="pagedjs_marks-crop"></div><div class="pagedjs_marks-middle"><div class="pagedjs_marks-cross"></div></div><div class="pagedjs_marks-crop"></div></div>
		<div class="pagedjs_bleed pagedjs_bleed-right"><div class="pagedjs_marks-crop"></div><div class="pagedjs_marks-middle"><div class="pagedjs_marks-cross"></div></div><div class="pagedjs_marks-crop"></div></div>
		<div class="pagedjs_pagebox">
			<div class="pagedjs_margin-top-left-corner-holder"><div class="pagedjs_margin pagedjs_margin-top-left-corner"><div class="pagedjs_margin-content"></div></div></div>
			<div class="pagedjs_margin-top"><div class="pagedjs_margin pagedjs_margin-top-left"><div class="pagedjs_margin-content"></div></div><div class="pagedjs_margin pagedjs_margin-top-center"><div class="pagedjs_margin-content"></div></div><div class="pagedjs_margin pagedjs_margin-top-right"><div class="pagedjs_margin-content"></div></div></div>
			<div class="pagedjs_margin-top-right-corner-holder"><div class="pagedjs_margin pagedjs_margin-top-right-corner"><div class="pagedjs_margin-content"></div></div></div>
			<div class="pagedjs_margin-right"><div class="pagedjs_margin pagedjs_margin-right-top"><div class="pagedjs_margin-content"></div></div><div class="pagedjs_margin pagedjs_margin-right-middle"><div class="pagedjs_margin-content"></div></div><div class="pagedjs_margin pagedjs_margin-right-bottom"><div class="pagedjs_margin-content"></div></div></div>
			<div class="pagedjs_margin-left"><div class="pagedjs_margin pagedjs_margin-left-top"><div class="pagedjs_margin-content"></div></div><div class="pagedjs_margin pagedjs_margin-left-middle"><div class="pagedjs_margin-content"></div></div><div class="pagedjs_margin pagedjs_margin-left-bottom"><div class="pagedjs_margin-content"></div></div></div>
			<div class="pagedjs_margin-bottom-left-corner-holder"><div class="pagedjs_margin pagedjs_margin-bottom-left-corner"><div class="pagedjs_margin-content"></div></div></div>
			<div class="pagedjs_margin-bottom"><div class="pagedjs_margin pagedjs_margin-bottom-left"><div class="pagedjs_margin-content"></div></div><div class="pagedjs_margin pagedjs_margin-bottom-center"><div class="pagedjs_margin-content"></div></div><div class="pagedjs_margin pagedjs_margin-bottom-right"><div class="pagedjs_margin-content"></div></div></div>
			<div class="pagedjs_margin-bottom-right-corner-holder"><div class="pagedjs_margin pagedjs_margin-bottom-right-corner"><div class="pagedjs_margin-content"></div></div></div>
			<div class="pagedjs_area">
				<div class="pagedjs_page_content"></div>
				<div class="pagedjs_footnote_area"><div class="pagedjs_footnote_content pagedjs_footnote_empty"><div class="pagedjs_footnote_inner_content"></div></div></div>
			</div>
		</div>
	</div>
</div>`;

function parseShell(): { page: HTMLElement; content: HTMLElement } {
  const wrap = document.createElement("div");
  wrap.innerHTML = PAGE_SHELL_HTML.trim();
  const page = wrap.firstElementChild as HTMLElement;
  const content = page.querySelector(".pagedjs_page_content") as HTMLElement;
  return { page, content };
}

function indexPage(
  page: HTMLElement,
  i: number,
  pageWmm: number,
  pageHmm: number,
  isA4: boolean
) {
  page.dataset.pageNumber = String(i + 1);
  page.classList.toggle("pagedjs_right_page", i % 2 === 0);
  page.classList.toggle("pagedjs_left_page", i % 2 === 1);
  if (i === 0) page.classList.add("pagedjs_first_page");
  if (isA4) page.classList.add("pagedjs_page--a4");
  page.style.width = `${MM_TO_PX(pageWmm)}px`;
  page.style.height = `${MM_TO_PX(pageHmm)}px`;
}

function stripIds(el: Element) {
  el.querySelectorAll("[id^='page-']").forEach((n) => n.removeAttribute("id"));
  if (el.id?.startsWith("page-")) el.removeAttribute("id");
}

function measureHeight(
  wrapLayout: (el: HTMLElement) => HTMLElement,
  buildArticle: () => HTMLElement,
  contentWpx: number
): number {
  const root = wrapLayout(buildArticle());
  root.style.width = `${contentWpx}px`;
  root.style.boxSizing = "border-box";
  document.body.appendChild(root);
  const h = root.scrollHeight;
  root.remove();
  return h;
}

function paginateHino(
  header: HTMLElement | null,
  stropheEls: HTMLElement[],
  contentMaxH: number,
  wrapLayout: (el: HTMLElement) => HTMLElement,
  contentWpx: number
): HTMLElement[] {
  const out: HTMLElement[] = [];
  let firstPageOfHino = true;
  let bucket: HTMLElement[] = [];

  const emit = (hasNextPage: boolean) => {
    if (bucket.length === 0) return;
    const { page, content } = parseShell();
    const isFirstPageForHino = firstPageOfHino;
    const article = document.createElement("article");
    article.className = "print-hino";
    if (firstPageOfHino && header) {
      article.appendChild(header.cloneNode(true) as HTMLElement);
      firstPageOfHino = false;
    }
    const body = document.createElement("div");
    body.className = "print-hino__body";

    // When an hino continues on a new page, add extra vertical gap before the text
    if (!isFirstPageForHino) {
      const resumeGap = document.createElement("div");
      resumeGap.className = "print-hino__resume-gap";
      body.appendChild(resumeGap);
    }

    for (const b of bucket) body.appendChild(b.cloneNode(true) as HTMLElement);

    // For pages that will be followed by another page of the same hino, add a page-turn marker
    if (hasNextPage) {
      const turn = document.createElement("div");
      turn.className = "print-page-turn-marker";
      turn.setAttribute("aria-hidden", "true");
      // Use a chevron-right style glyph (lighter than a bold arrow character).
      // Chosen because this export runs without icon component dependencies.
      turn.textContent = "›";
      body.appendChild(turn);
    }

    article.appendChild(body);
    content.appendChild(wrapLayout(article));
    out.push(page);
    bucket = [];
  };

  const heightWith = (strophies: HTMLElement[]) =>
    measureHeight(wrapLayout, () => {
      const article = document.createElement("article");
      article.className = "print-hino";
      if (firstPageOfHino && header) {
        article.appendChild(header.cloneNode(true) as HTMLElement);
      }
      const body = document.createElement("div");
      body.className = "print-hino__body";
      // Continuation pages add an extra gap before the first stanza.
      // The measurement must include it, otherwise we paginate too tightly
      // and the last text lines can get clipped at the bottom in the preview.
      if (!firstPageOfHino) {
        const resumeGap = document.createElement("div");
        resumeGap.className = "print-hino__resume-gap";
        body.appendChild(resumeGap);
      }
      for (const s of strophies) body.appendChild(s.cloneNode(true) as HTMLElement);
      article.appendChild(body);
      return article;
    }, contentWpx);

  for (const st of stropheEls) {
    const trial = [...bucket, st];
    let h = heightWith(trial);
    if (h <= contentMaxH) {
      bucket.push(st);
      continue;
    }
    if (bucket.length > 0) {
      emit(true);
      h = heightWith([st]);
      if (h <= contentMaxH) {
        bucket.push(st);
        continue;
      }
    }
    const lines = Array.from(st.querySelectorAll(".print-line")) as HTMLElement[];
    if (lines.length <= 1) {
      bucket.push(st);
      continue;
    }
    let lineBuf: HTMLElement[] = [];
    for (const line of lines) {
      const strophe = document.createElement("div");
      strophe.className = st.className;
      for (const x of lineBuf) strophe.appendChild(x.cloneNode(true) as HTMLElement);
      strophe.appendChild(line.cloneNode(true) as HTMLElement);
      h = heightWith([strophe]);
      if (h > contentMaxH && lineBuf.length > 0) {
        const st2 = document.createElement("div");
        st2.className = st.className;
        for (const x of lineBuf) st2.appendChild(x.cloneNode(true) as HTMLElement);
        bucket.push(st2);
        emit(true);
        lineBuf = [line];
      } else {
        lineBuf.push(line);
      }
    }
    if (lineBuf.length) {
      const st2 = document.createElement("div");
      st2.className = st.className;
      for (const x of lineBuf) st2.appendChild(x.cloneNode(true) as HTMLElement);
      bucket.push(st2);
    }
  }
  // Final page of the hino: no page-turn marker, but still emit remaining content
  emit(false);
  return out;
}

function articleBlocks(article: HTMLElement): {
  header: HTMLElement | null;
  strophes: HTMLElement[];
} {
  const header = article.querySelector(
    ".print-hino__header"
  ) as HTMLElement | null;
  const body = article.querySelector(".print-hino__body");
  const strophes: HTMLElement[] = [];
  if (body) {
    for (const c of Array.from(body.children)) {
      strophes.push(c as HTMLElement);
    }
  }
  return {
    header: header ? (header.cloneNode(true) as HTMLElement) : null,
    strophes,
  };
}

window.addEventListener("message", async (e: MessageEvent) => {
  // The HTML lands in this document, so take it only from our own embedding page.
  if (e.origin !== window.location.origin || e.source !== window.parent) return;
  if (!e.data || e.data.type !== "paged-run") return;
  const { html, cssFiles, isDuplex } = e.data as {
    html: string;
    cssFiles: string[];
    isDuplex?: boolean;
  };
  const parent = window.parent;

  try {
    document.head.replaceChildren();
    document.body.replaceChildren();

    const sheets =
      Array.isArray(cssFiles) && cssFiles.length > 0
        ? cssFiles
        : ["print.css", "print-a6.css"];
    for (const href of sheets) await loadStylesheet(href);
    if (isDuplex) await loadStylesheet("print-duplex.css");
    await loadStylesheet("pagedjs-imposition-shell.css");
    if (isDuplex) {
      const dup = document.createElement("style");
      dup.textContent = `
        /* Mirrored L/R margins per sheet side (same as imposition-root--duplex preview) */
        body.paged-export--duplex .pagedjs_right_page .pagedjs_pagebox {
          --pagedjs-margin-left: 22mm;
          --pagedjs-margin-right: 14mm;
        }
        body.paged-export--duplex .pagedjs_left_page .pagedjs_pagebox {
          --pagedjs-margin-left: 14mm;
          --pagedjs-margin-right: 22mm;
        }
      `;
      document.head.appendChild(dup);
      document.body.classList.add("paged-export--duplex");
    }
    await document.fonts.ready;

    const doc = new DOMParser().parseFromString(
      `<div id="root">${html}</div>`,
      "text/html"
    );
    const layout = doc.getElementById("root")?.querySelector(".print-layout") as
      | HTMLElement
      | undefined;
    if (!layout) {
      parent.postMessage(
        { type: "paged-error", message: "No .print-layout in export HTML" },
        window.location.origin
      );
      return;
    }

    const layoutClass = layout.className;
    const pageSize = layout.getAttribute("data-page-size") || "A6";
    const pageWmm = pageSize === "A4" ? 210 : 105;
    const pageHmm = pageSize === "A4" ? A4_PAGE_HEIGHT_MM : A6_PAGE_HEIGHT_MM;
    const lrRightForContentMm = isDuplex ? M_R_DUPLEX_OUTER_MM : M_R_SIMPLEX_MM;
    const contentH =
      MM_TO_PX(pageHmm) -
      MM_TO_PX(M_TOP_MM) -
      MM_TO_PX(M_BOT_MM) -
      MM_TO_PX(PAGEBOX_SHRINK_BUFFER_MM);
    const contentWpx =
      MM_TO_PX(pageWmm) - MM_TO_PX(M_L_MM) - MM_TO_PX(lrRightForContentMm);
    const isA4 = pageSize === "A4";

    if (isA4) {
      const s = document.createElement("style");
      /* Match print.css @page margins so shell content area = paginateHino contentMaxH / contentWpx */
      s.textContent = `
        .pagedjs_page--a4, .pagedjs_page--a4 .pagedjs_sheet {
          --pagedjs-width: 210mm; --pagedjs-height: ${A4_PAGE_HEIGHT_MM}mm;
          --pagedjs-width-right: 210mm; --pagedjs-height-right: ${A4_PAGE_HEIGHT_MM}mm;
          --pagedjs-width-left: 210mm; --pagedjs-height-left: ${A4_PAGE_HEIGHT_MM}mm;
          --pagedjs-pagebox-width: 210mm; --pagedjs-pagebox-height: ${A4_PAGE_HEIGHT_MM}mm;
          --pagedjs-margin-top: ${M_TOP_MM}mm;
          --pagedjs-margin-bottom: ${M_BOT_MM}mm;
          --pagedjs-margin-left: ${M_L_MM}mm;
          --pagedjs-margin-right: ${lrRightForContentMm}mm;
        }
      `;
      document.head.appendChild(s);
    }
    const layoutStyle = layout.getAttribute("style");

    const wrapLayout = (inner: HTMLElement): HTMLElement => {
      const w = document.createElement("div");
      w.className = layoutClass;
      w.setAttribute("data-page-size", pageSize);
      if (layoutStyle) w.setAttribute("style", layoutStyle);
      w.appendChild(inner);
      return w;
    };

    const pages: HTMLElement[] = [];

    const cover = layout.querySelector(".print-layout__cover");
    if (cover) {
      const { page, content } = parseShell();
      const inner = document.createElement("div");
      inner.className = layoutClass;
      inner.setAttribute("data-page-size", pageSize);
      if (layoutStyle) inner.setAttribute("style", layoutStyle);
      inner.appendChild(cover.cloneNode(true) as HTMLElement);
      content.appendChild(inner);
      pages.push(page);
    }

    const owner = layout.querySelector(".print-owner-content");
    const breakAfter = layout.querySelector(".print-page-break-after");
    if (owner || breakAfter) {
      const { page, content } = parseShell();
      const inner = document.createElement("div");
      inner.className = layoutClass;
      inner.setAttribute("data-page-size", pageSize);
      if (layoutStyle) inner.setAttribute("style", layoutStyle);
      if (owner) inner.appendChild(owner.cloneNode(true) as HTMLElement);
      if (breakAfter) inner.appendChild(breakAfter.cloneNode(true) as HTMLElement);
      content.appendChild(inner);
      pages.push(page);
    }

    for (const art of layout.querySelectorAll("article.print-hino")) {
      const { header, strophes } = articleBlocks(art as HTMLElement);
      pages.push(
        ...paginateHino(header, strophes, contentH, wrapLayout, contentWpx)
      );
    }

    const pageStrings = pages.map((p, i) => {
      indexPage(p, i, pageWmm, pageHmm, isA4);
      stripIds(p);
      p.removeAttribute("id");
      return p.outerHTML;
    });

    parent.postMessage({ type: "paged-result", pages: pageStrings }, window.location.origin);
  } catch (err) {
    parent.postMessage(
      {
        type: "paged-error",
        message: err instanceof Error ? err.message : String(err),
      },
      window.location.origin
    );
  }
});
