import { useState, useRef, useLayoutEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

const SIDEBAR_SELECTOR = ".settings-panel";
const TOOLTIP_OFFSET_PX = 6;

interface InfoTooltipProps {
  /** Tooltip text (string). Use either text or content. */
  text?: string;
  /** Tooltip content (string or ReactNode). Use either text or content. */
  content?: ReactNode;
  ariaLabel?: string;
}

export default function InfoTooltip({ text, content, ariaLabel }: InfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const displayContent = content ?? text;

  useLayoutEffect(() => {
    if (!open || displayContent == null || !anchorRef.current) {
      setPosition(null);
      return;
    }
    const sidebar = document.querySelector(SIDEBAR_SELECTOR);
    if (!sidebar) {
      setPosition(null);
      return;
    }
    const sidebarRect = sidebar.getBoundingClientRect();
    const iconRect = anchorRef.current.getBoundingClientRect();
    setPosition({
      left: sidebarRect.left + sidebarRect.width / 2,
      top: iconRect.bottom + TOOLTIP_OFFSET_PX,
    });
  }, [open, displayContent]);

  return (
    <>
      <span
        ref={anchorRef}
        className="sidebar-print__info-wrap"
        role="presentation"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <span className="sidebar-print__info-icon" aria-label={ariaLabel}>
          <svg
            className="sidebar-print__info-svg"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <circle
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="1.35"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"
              stroke="currentColor"
              strokeWidth="1.35"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d="M12 17h.01"
              stroke="currentColor"
              strokeWidth="1.35"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </span>
      </span>
      {open &&
        displayContent != null &&
        position != null &&
        createPortal(
          <div
            className="sidebar-print__info-tooltip sidebar-print__info-tooltip--centered"
            role="tooltip"
            style={{
              position: "fixed",
              left: position.left,
              top: position.top,
              transform: "translate(-50%, 0)",
              zIndex: 10000,
            }}
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={() => setOpen(false)}
          >
            {displayContent}
          </div>,
          document.body
        )}
    </>
  );
}

