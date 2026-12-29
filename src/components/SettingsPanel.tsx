import { useState, useCallback } from "react";
import type { Hinario } from "../types";
import type { HinarioSettings } from "../settings";
import type { BuildSheetStats } from "../buildSheetStats";
import JsonSourceSelector from "./JsonSourceSelector";
import SidebarPrintLayout from "./SidebarPrintLayout";
import { pick, type Lang } from "../lang";

interface SettingsPanelProps {
  uploadedFileName: string | null;
  parseError: string | null;
  hinario: Hinario | null;
  settings: HinarioSettings;
  lang: Lang;
  onFileUpload: (file: File, text: string) => void;
  onLoadExample: () => void | Promise<void>;
  onSettingsChange: (updates: Partial<HinarioSettings>) => void;
  onBuild: () => void;
  onPrint: () => void;
  canBuild: boolean;
  isBuilding: boolean;
  buildDisabled: boolean;
  showPrintButton: boolean;
  printDisabled: boolean;
  buildStats: BuildSheetStats | null;
  /** Hide the upload step (the editor workspace hands the file in). */
  hideSource?: boolean;
}

export default function SettingsPanel({
  uploadedFileName,
  parseError,
  hinario,
  settings,
  lang,
  onFileUpload,
  onLoadExample,
  onSettingsChange,
  onBuild,
  onPrint,
  canBuild,
  isBuilding,
  buildDisabled,
  showPrintButton,
  printDisabled,
  buildStats,
  hideSource = false,
}: SettingsPanelProps) {
  const hasHinario = !!hinario;
  const [accordion, setAccordion] = useState({
    upload: true,
    print: true,
    layout: true,
  });

  const collapseUploadOnly = useCallback(() => {
    setAccordion((s) => ({ ...s, upload: false }));
  }, []);

  const handleBuild = useCallback(() => {
    collapseUploadOnly();
    onBuild();
  }, [collapseUploadOnly, onBuild]);

  return (
    <aside className="settings-panel">
      {!hideSource && (
      <section className="settings-panel__card settings-panel__section settings-panel__section--upload">
        <button
          type="button"
          className="settings-panel__accordion-trigger"
          aria-expanded={accordion.upload}
          id="settings-acc-upload-head"
          aria-controls="settings-acc-upload-panel"
          onClick={() =>
            setAccordion((s) => ({ ...s, upload: !s.upload }))
          }
        >
          <h2 className="settings-panel__card-title settings-panel__card-title--accordion">
            <span className="settings-panel__card-step">1</span>
            {pick(lang, { en: "Upload .lvr", pt: "Enviar .lvr", es: "Subir .lvr" })}
          </h2>
          <span
            className={
              "settings-panel__accordion-chevron" +
              (accordion.upload ? " settings-panel__accordion-chevron--open" : "")
            }
            aria-hidden
          />
        </button>
        {accordion.upload && (
          <div
            id="settings-acc-upload-panel"
            className="settings-panel__accordion-panel"
            role="region"
            aria-labelledby="settings-acc-upload-head"
          >
            <JsonSourceSelector
              uploadedFileName={uploadedFileName}
              parseError={parseError}
              hinario={hinario}
              onFileUpload={onFileUpload}
              onLoadExample={() => onLoadExample()}
              lang={lang}
            />
          </div>
        )}
      </section>
      )}
      <div
        className={
          "settings-panel__below-upload" +
          (!hasHinario ? " settings-panel__below-upload--locked" : "")
        }
        aria-hidden={!hasHinario}
      >
        <SidebarPrintLayout
          settings={settings}
          onChange={onSettingsChange}
          onBuild={handleBuild}
          onPrint={onPrint}
          lang={lang}
          canBuild={canBuild}
          isBuilding={isBuilding}
          buildDisabled={buildDisabled}
          showPrintButton={showPrintButton}
          printDisabled={printDisabled}
          controlsDisabled={!hasHinario}
          buildStats={buildStats}
          printSectionOpen={accordion.print}
          pageLayoutSectionOpen={accordion.layout}
          onTogglePrintSection={() =>
            setAccordion((s) => ({ ...s, print: !s.print }))
          }
          onTogglePageLayoutSection={() =>
            setAccordion((s) => ({ ...s, layout: !s.layout }))
          }
          firstStep={hideSource ? 1 : 2}
        />
      </div>
    </aside>
  );
}
