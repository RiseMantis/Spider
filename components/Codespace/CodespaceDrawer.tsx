"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  Check,
  Copy,
  Play,
  Sparkles,
  X,
} from "lucide-react";
import { useSpiderStore } from "@/store/useSpiderStore";
import { formatCodeWithPrettier } from "@/lib/codegen";
import { instrumentAndTranspileCode } from "@/lib/astEngine";

const MonacoCodeEditor = dynamic(
  () =>
    import("@/components/Codespace/MonacoCodeEditor").then(
      (mod) => mod.MonacoCodeEditor
    ),
  {
    ssr: false,
    loading: () => (
      <div
        className="w-full h-full flex items-center justify-center text-xs font-mono"
        style={{
          backgroundColor: "var(--spider-surface-secondary)",
          color: "var(--spider-text-muted)",
        }}
      >
        Loading Codespace editor...
      </div>
    ),
  }
);

export const CodespaceDrawer: React.FC = () => {
  const isCodespaceOpen = useSpiderStore((s) => s.isCodespaceOpen);
  const codeLanguage = useSpiderStore((s) => s.codeLanguage);
  const codeDraft = useSpiderStore((s) => s.codeDraft);
  const theme = useSpiderStore((s) => s.theme);
  const syncStatus = useSpiderStore((s) => s.syncStatus);
  const astError = useSpiderStore((s) => s.astError);
  const workspaceMode = useSpiderStore((s) => s.workspaceMode);

  const setCodespaceOpen = useSpiderStore((s) => s.setCodespaceOpen);
  const setCodeLanguage = useSpiderStore((s) => s.setCodeLanguage);
  const setCodeDraft = useSpiderStore((s) => s.setCodeDraft);
  const setAstError = useSpiderStore((s) => s.setAstError);
  const applyCodeToWorkstation = useSpiderStore((s) => s.applyCodeToWorkstation);

  const [copied, setCopied] = useState(false);
  const [formatting, setFormatting] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeDraft);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleFormat = async () => {
    setFormatting(true);
    try {
      const formatted = await formatCodeWithPrettier(codeDraft, codeLanguage);
      setCodeDraft(formatted);
    } finally {
      setFormatting(false);
    }
  };

  const handleApplyCode = () => {
    const check = instrumentAndTranspileCode(codeDraft);
    if (!check.ok) {
      setAstError(check.error ?? "Invalid JSX/TSX syntax.");
      return;
    }
    applyCodeToWorkstation(codeDraft);
  };

  return (
    <aside
      aria-hidden={!isCodespaceOpen}
      className={`fixed top-12 right-0 bottom-0 z-30 flex flex-col transition-transform duration-200 ease-out shadow-xl ${
        isCodespaceOpen ? "translate-x-0" : "translate-x-full pointer-events-none"
      }`}
      style={{
        width: "min(560px, 50vw)",
        minWidth: 360,
        backgroundColor: "var(--spider-surface)",
        borderLeft: "1px solid var(--spider-border)",
        color: "var(--spider-text)",
      }}
    >
      {/* Top Bar */}
      <div
        className="h-11 px-3 shrink-0 flex items-center justify-between gap-2"
        style={{ borderBottom: "1px solid var(--spider-border)" }}
      >
        {/* Left: JSX | TSX Segmented Toggle */}
        <div className="flex items-center gap-2">
          <div
            className="flex items-center p-0.5 rounded-md text-xs font-semibold"
            style={{
              backgroundColor: "var(--spider-surface-secondary)",
              border: "1px solid var(--spider-border)",
            }}
          >
            {(["jsx", "tsx"] as const).map((lang) => {
              const active = codeLanguage === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setCodeLanguage(lang)}
                  className="px-2.5 py-1 rounded uppercase tracking-wide text-[11px] transition-colors cursor-pointer"
                  style={{
                    backgroundColor: active ? "var(--spider-accent)" : "transparent",
                    color: active ? "#FFFFFF" : "var(--spider-text-muted)",
                  }}
                >
                  {lang}
                </button>
              );
            })}
          </div>

          {/* Sync Status Pill */}
          <span
            className="px-2 py-0.5 rounded text-[11px] font-medium"
            style={{
              backgroundColor: "var(--spider-surface-secondary)",
              border: "1px solid var(--spider-border)",
              color:
                syncStatus === "error"
                  ? "var(--spider-danger)"
                  : syncStatus === "dirty"
                  ? "var(--spider-warning)"
                  : "var(--spider-text-muted)",
            }}
          >
            {syncStatus === "error"
              ? "Syntax Error"
              : syncStatus === "dirty"
              ? "Modified"
              : workspaceMode === "imported"
              ? "AST Synced"
              : "Live Synced"}
          </span>
        </div>

        {/* Right: Format, Copy, Apply/Sync, Close */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleFormat}
            disabled={formatting}
            title="Format Code with Prettier"
            className="flex items-center gap-1 px-2 py-1 rounded text-xs cursor-pointer hover:opacity-85 disabled:opacity-50"
            style={{
              backgroundColor: "var(--spider-surface-secondary)",
              border: "1px solid var(--spider-border)",
              color: "var(--spider-text)",
            }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Format</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            title="Copy Code"
            className="flex items-center gap-1 px-2 py-1 rounded text-xs cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: "var(--spider-surface-secondary)",
              border: "1px solid var(--spider-border)",
              color: "var(--spider-text)",
            }}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" style={{ color: "var(--spider-accent)" }} />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleApplyCode}
            title="Apply / Render Code to Workstation (Ctrl+Enter)"
            className="flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer hover:opacity-90"
            style={{
              backgroundColor:
                syncStatus === "dirty"
                  ? "var(--spider-accent)"
                  : "var(--spider-surface-secondary)",
              color: syncStatus === "dirty" ? "#FFFFFF" : "var(--spider-text)",
              border: `1px solid ${
                syncStatus === "dirty"
                  ? "var(--spider-accent)"
                  : "var(--spider-border)"
              }`,
            }}
          >
            <Play className="w-3 h-3" />
            <span>Apply</span>
          </button>

          <button
            type="button"
            onClick={() => setCodespaceOpen(false)}
            title="Close Codespace"
            className="p-1 rounded cursor-pointer hover:opacity-80"
            style={{ color: "var(--spider-text-muted)" }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* AST / Syntax Error Banner */}
      {astError && (
        <div
          className="px-3 py-2 text-xs flex items-start gap-2 shrink-0"
          style={{
            backgroundColor: "var(--spider-surface-secondary)",
            borderBottom: "1px solid var(--spider-danger)",
            color: "var(--spider-danger)",
          }}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="font-mono text-[11px] whitespace-pre-wrap break-words flex-1">
            {astError}
          </div>
        </div>
      )}

      {/* Full-Height Syntax-Highlighted Editor */}
      <div className="flex-1 min-h-0">
        {isCodespaceOpen && (
          <MonacoCodeEditor
            value={codeDraft}
            language={codeLanguage}
            theme={theme}
            onChange={setCodeDraft}
            onApplyShortcut={handleApplyCode}
          />
        )}
      </div>

      {/* Subtle Footer Hint */}
      <div
        className="px-3 py-1.5 text-[11px] flex items-center justify-between shrink-0"
        style={{
          backgroundColor: "var(--spider-surface)",
          borderTop: "1px solid var(--spider-border)",
          color: "var(--spider-text-muted)",
        }}
      >
        <span>
          {workspaceMode === "canvas"
            ? "Canvas edits auto-generate JSX/TSX. Click Apply to switch to live AST editing."
            : "AST Mode: Drag/resize in Workstation writes directly back to your JSX/TSX."}
        </span>
        <span className="font-mono hidden sm:inline">Ctrl+Enter to Apply</span>
      </div>
    </aside>
  );
};

