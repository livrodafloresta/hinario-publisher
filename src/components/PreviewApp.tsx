import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { parseHinario } from "../parseHinario";
import { detectInitialLang, pick } from "../lang";
import type { Hinario } from "../types";
import { DEFAULT_SETTINGS, type HinarioSettings } from "../settings";
import JsonSourceSelector from "./JsonSourceSelector";
import PrintPreviewPane from "./PrintPreviewPane";
import "../App.css";

/**
 * Read-only preview of a .lvr file, embedded by the import pages. Same parsing,
 * pagination and layout as the print tool — only the print options are gone.
 *
 * Module-level constant: PrintPreviewPane compares settings by identity and would
 * reset the built pages on every render if this object were recreated.
 */
const PREVIEW_SETTINGS: HinarioSettings = {
  ...DEFAULT_SETTINGS,
  pageSize: "A4",
  pageOrdering: "sequential",
  isDuplex: false,
  duplexStrategy: "auto",
  duplexPass: "all",
  showCutMarks: false,
};

export default function PreviewApp() {
  const lang = useMemo(() => detectInitialLang(), []);
  const [rawJsonText, setRawJsonText] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const buildRef = useRef<(() => void) | null>(null);

  const hinario = useMemo((): Hinario | null => {
    if (!rawJsonText) return null;
    try {
      return parseHinario(rawJsonText);
    } catch {
      return null;
    }
  }, [rawJsonText]);

  const parseError =
    rawJsonText && !hinario
      ? pick(lang, {
          en: "Invalid file content or export structure",
          pt: "Conteúdo do arquivo inválido ou estrutura inesperada",
          es: "Contenido del archivo no válido o estructura inesperada",
        })
      : null;

  /** Child effects run before parent ones, so buildRef already holds the new runBuild. */
  useEffect(() => {
    if (hinario) buildRef.current?.();
  }, [hinario]);

  const handleFileUpload = useCallback((file: File, text: string) => {
    setRawJsonText(text);
    setUploadedFileName(file.name);
  }, []);

  const noop = useCallback(() => {}, []);

  return (
    <div className="hinario-publisher hinario-preview">
      <div className="hinario-publisher__container">
        <section className="settings-panel__card hinario-preview__source">
          <h2 className="settings-panel__card-title">
            {pick(lang, { en: "Upload .lvr", pt: "Enviar .lvr", es: "Subir .lvr" })}
          </h2>
          <JsonSourceSelector
            uploadedFileName={uploadedFileName}
            parseError={parseError}
            hinario={hinario}
            onFileUpload={handleFileUpload}
            onLoadExample={noop}
            lang={lang}
            showExample={false}
          />
        </section>
        <PrintPreviewPane
          hinario={hinario}
          settings={PREVIEW_SETTINGS}
          lang={lang}
          variant="preview"
          onRegisterBuild={(run) => {
            buildRef.current = run;
          }}
          onBuildingChange={noop}
          onBuildSuccess={noop}
          onBuildStart={noop}
        />
      </div>
    </div>
  );
}
