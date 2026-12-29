import { useRef, useState } from "react";
import type { Hinario } from "../types";
import Spinner from "./Spinner";
import { pick, type Lang } from "../lang";

interface JsonSourceSelectorProps {
  uploadedFileName: string | null;
  parseError: string | null;
  hinario: Hinario | null;
  onFileUpload: (file: File, text: string) => void;
  /** May be async (e.g. fetch); spinner stays until the promise settles. */
  onLoadExample: () => void | Promise<void>;
  lang: Lang;
  /** Hidden in the preview app, where only the user's own file is relevant. */
  showExample?: boolean;
}

export default function JsonSourceSelector({
  uploadedFileName,
  parseError,
  hinario,
  onFileUpload,
  onLoadExample,
  lang,
  showExample = true,
}: JsonSourceSelectorProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  /** null | file read | example fetch */
  const [sourceBusy, setSourceBusy] = useState<"upload" | "example" | null>(
    null
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSourceBusy("upload");
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      onFileUpload(file, text);
    };
    reader.onerror = () => setSourceBusy(null);
    reader.onloadend = () => setSourceBusy(null);
    reader.readAsText(file);
    e.target.value = "";
  };

  const loadExampleClick = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    if (sourceBusy != null) return;
    setSourceBusy("example");
    try {
      await Promise.resolve(onLoadExample());
    } finally {
      setSourceBusy(null);
    }
  };

  return (
    <div className="json-source-selector">
      <button
        type="button"
        className={
          "sidebar-btn sidebar-btn--block" +
          (sourceBusy ? " sidebar-btn--with-spinner sidebar-btn--busy" : "")
        }
        disabled={!!sourceBusy}
        aria-busy={!!sourceBusy}
        onClick={() => inputRef.current?.click()}
      >
        {sourceBusy === "upload" ? (
          <>
            <Spinner
              onAccent
              label={pick(lang, { en: "Uploading file", pt: "Enviando arquivo", es: "Subiendo archivo" })}
            />
            <span>{pick(lang, { en: "Uploading…", pt: "Enviando…", es: "Subiendo…" })}</span>
          </>
        ) : sourceBusy === "example" ? (
          <>
            <Spinner
              onAccent
              label={pick(lang, { en: "Loading example", pt: "Carregando exemplo", es: "Cargando ejemplo" })}
            />
            <span>{pick(lang, { en: "Loading example…", pt: "Carregando exemplo…", es: "Cargando ejemplo…" })}</span>
          </>
        ) : (
          pick(lang, { en: "Upload hinário (.lvr)", pt: "Enviar hinário (.lvr)", es: "Subir hinario (.lvr)" })
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json,application/x-lvr,.lvr"
        onChange={handleFileChange}
        className="json-source-selector__input"
        aria-label={
          pick(lang, {
            en: "Upload hinário .lvr file",
            pt: "Enviar arquivo hinário .lvr",
            es: "Subir archivo de hinario .lvr",
          })
        }
      />
      {showExample && (
        <p className="json-source-selector__example-wrap">
          <a
            href="#"
            className="json-source-selector__example-link"
            aria-disabled={!!sourceBusy}
            onClick={loadExampleClick}
          >
            {pick(lang, { en: "Load example", pt: "Carregar exemplo", es: "Cargar ejemplo" })}
          </a>
        </p>
      )}
      {parseError && (
        <p className="json-source-selector__error" role="alert">
          {parseError}
        </p>
      )}
      {hinario && (
        <div className="json-source-selector__info">
          <p>
            <strong>{hinario.title}</strong>
          </p>
          <p>
            {hinario.songs.length} {pick(lang, { en: "hinos", pt: "hinos", es: "hinos" })}
          </p>
          {uploadedFileName && (
            <p className="json-source-selector__filename">{uploadedFileName}</p>
          )}
        </div>
      )}
    </div>
  );
}
