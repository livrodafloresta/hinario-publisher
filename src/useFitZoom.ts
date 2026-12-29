import { useEffect, useState } from "react";

/** `.imposition-root` is 210mm wide on screen (print.css), whatever the page size. */
const ROOT_WIDTH_PX = (210 * 96) / 25.4;

/**
 * Phones: the A4 pages are wider than the pane and got clipped. Scale them down to
 * the pane width via CSS `zoom` (affects layout, unlike `transform`); never up.
 * Used by both previews (one-up and 4-up); the factor goes into `--fit-zoom`.
 */
export function useFitZoom(rootRef: React.RefObject<HTMLDivElement | null>): number {
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const parent = rootRef.current?.parentElement;
    if (!parent) return;
    const update = () => {
      const cs = getComputedStyle(parent);
      const avail =
        parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      setZoom(avail > 0 ? Math.min(1, avail / ROOT_WIDTH_PX) : 1);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(parent);
    return () => ro.disconnect();
  }, [rootRef]);
  return zoom;
}
