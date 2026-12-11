"use client";

import React, { useState } from "react";
import {
  Code2,
  Download,
  FilePlus2,
  FolderOpen,
  Magnet,
  Moon,
  PanelLeft,
  Redo2,
  Save,
  Sun,
  Undo2,
} from "lucide-react";
import { useStore } from "zustand";
import { useSpiderStore } from "@/store/useSpiderStore";
import {
  clearStoredAssets,
  openCodeFileFromDisk,
  saveCachedFileHandle,
  saveCodeFileToDisk,
} from "@/lib/persistence";
import { detectLanguageFromCodeOrName } from "@/lib/astEngine";

export const TopBar: React.FC = () => {
  const fileName = useSpiderStore((s) => s.fileName);
  const hasUnsavedChanges = useSpiderStore((s) => s.hasUnsavedChanges);
  const fileHandle = useSpiderStore((s) => s.fileHandle);
  const code = useSpiderStore((s) => s.code);
  const codeDraft = useSpiderStore((s) => s.codeDraft);
  const syncStatus = useSpiderStore((s) => s.syncStatus);
  const workspaceMode = useSpiderStore((s) => s.workspaceMode);
  const snapEnabled = useSpiderStore((s) => s.snapEnabled);
  const theme = useSpiderStore((s) => s.theme);
  const isCodespaceOpen = useSpiderStore((s) => s.isCodespaceOpen);
  const isInspectorOpen = useSpiderStore((s) => s.isInspectorOpen);

  const newProject = useSpiderStore((s) => s.newProject);
  const loadOpenedFile = useSpiderStore((s) => s.loadOpenedFile);
  const markSaved = useSpiderStore((s) => s.markSaved);
  const setSnapEnabled = useSpiderStore((s) => s.setSnapEnabled);
  const toggleTheme = useSpiderStore((s) => s.toggleTheme);
  const setCodespaceOpen = useSpiderStore((s) => s.setCodespaceOpen);
  const setInspectorOpen = useSpiderStore((s) => s.setInspectorOpen);

  const pastCount = useStore(useSpiderStore.temporal, (s) => s.pastStates.length);
  const futureCount = useStore(useSpiderStore.temporal, (s) => s.futureStates.length);
  const undo = () => useSpiderStore.temporal.getState().undo();
  const redo = () => useSpiderStore.temporal.getState().redo();

  const [saving, setSaving] = useState(false);

  const handleNewProject = async () => {
    if (
      hasUnsavedChanges &&
      !window.confirm("Start a new blank canvas? Any unsaved changes will be replaced.")
    ) {
      return;
    }
    await saveCachedFileHandle(null);
    await clearStoredAssets();
    newProject();
    useSpiderStore.temporal.getState().clear();
  };

  const handleOpenFile = async () => {
    const result = await openCodeFileFromDisk();
    if (!result) return;
    const detectedLang = detectLanguageFromCodeOrName(result.fileName, result.content);
    await saveCachedFileHandle(result.handle);
    loadOpenedFile({
      fileName: result.fileName,
      content: result.content,
      language: detectedLang,
      handle: result.handle,
    });
    useSpiderStore.temporal.getState().clear();
  };

  const handleSave = async (forceSaveAs = false) => {
    setSaving(true);
    try {
      const activeContent = syncStatus === "dirty" ? codeDraft : code;
      const result = await saveCodeFileToDisk({
        content: activeContent,
        suggestedName: fileName,
        existingHandle: fileHandle,
        forceSaveAs,
      });
      if (result.saved) {
        await saveCachedFileHandle(result.handle);
        markSaved(result.fileName, result.handle);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <header
      className="h-12 shrink-0 px-3 flex items-center justify-between select-none z-30"
      style={{
        backgroundColor: "var(--spider-surface)",
        borderBottom: "1px solid var(--spider-border)",
        color: "var(--spider-text)",
      }}
    >
      {/* Left: Brand, Filename + Unsaved Dot, File Controls */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setInspectorOpen(!isInspectorOpen)}
          title={isInspectorOpen ? "Collapse Inspector" : "Expand Inspector"}
          className="p-1.5 rounded-md transition-colors cursor-pointer"
          style={{
            backgroundColor: isInspectorOpen
              ? "var(--spider-surface-secondary)"
              : "transparent",
            color: "var(--spider-text-muted)",
            border: "1px solid var(--spider-border)",
          }}
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        {/* Spider Logo & Wordmark */}
        <div className="flex items-center gap-2 pr-2 border-r" style={{ borderColor: "var(--spider-border)" }}>
          <div
            className="w-7 h-7 rounded-md flex items-center justify-center shrink-0"
            style={{ backgroundColor: "var(--spider-accent)", color: "#FFFFFF" }}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-4 h-4"
            >
              <circle cx="12" cy="12" r="3" />
              <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
            </svg>
          </div>
          <span className="font-semibold text-sm tracking-tight">Spider</span>
        </div>

        {/* Active Filename + Unsaved Indicator */}
        <div
          className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-md text-xs font-mono max-w-[220px]"
          style={{
            backgroundColor: "var(--spider-surface-secondary)",
            border: "1px solid var(--spider-border)",
          }}
          title={fileName}
        >
          <span className="truncate" style={{ color: "var(--spider-text)" }}>
            {fileName}
          </span>
          {hasUnsavedChanges && (
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: "var(--spider-warning)" }}
              title="Unsaved changes"
            />
          )}
          {workspaceMode === "imported" && (
            <span
              className="px-1.5 py-0.5 rounded text-[10px] font-sans font-medium uppercase tracking-wider shrink-0"
              style={{
                backgroundColor: "var(--spider-accent)",
                color: "#FFFFFF",
              }}
            >
              AST
            </span>
          )}
        </div>

        {/* File Actions */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleNewProject}
            title="New Project (Blank Canvas)"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: "var(--spider-surface-secondary)",
              border: "1px solid var(--spider-border)",
              color: "var(--spider-text)",
            }}
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">New</span>
          </button>

          <button
            type="button"
            onClick={handleOpenFile}
            title="Open .jsx / .tsx File"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: "var(--spider-surface-secondary)",
              border: "1px solid var(--spider-border)",
              color: "var(--spider-text)",
            }}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Open</span>
          </button>

          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={saving}
            title="Save to Disk (Ctrl+S)"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer hover:opacity-85 disabled:opacity-50"
            style={{
              backgroundColor: "var(--spider-surface-secondary)",
              border: "1px solid var(--spider-border)",
              color: "var(--spider-text)",
            }}
          >
            <Save className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Save</span>
          </button>

          <button
            type="button"
            onClick={() => handleSave(true)}
            disabled={saving}
            title="Export / Save As"
            className="p-1.5 rounded-md text-xs transition-colors cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: "var(--spider-surface-secondary)",
              border: "1px solid var(--spider-border)",
              color: "var(--spider-text-muted)",
            }}
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Center: Undo / Redo + Snap Toggle */}
      <div className="flex items-center gap-1.5">
        <div
          className="flex items-center rounded-md overflow-hidden"
          style={{ border: "1px solid var(--spider-border)" }}
        >
          <button
            type="button"
            onClick={undo}
            disabled={pastCount === 0}
            title="Undo (Ctrl+Z)"
            className="px-2.5 py-1.5 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            style={{
              backgroundColor: "var(--spider-surface-secondary)",
              color: "var(--spider-text)",
              borderRight: "1px solid var(--spider-border)",
            }}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={futureCount === 0}
            title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
            className="px-2.5 py-1.5 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            style={{
              backgroundColor: "var(--spider-surface-secondary)",
              color: "var(--spider-text)",
            }}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setSnapEnabled(!snapEnabled)}
          title={snapEnabled ? "Grid Snapping On (8px)" : "Grid Snapping Off"}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer"
          style={{
            backgroundColor: snapEnabled
              ? "var(--spider-accent)"
              : "var(--spider-surface-secondary)",
            color: snapEnabled ? "#FFFFFF" : "var(--spider-text-muted)",
            border: `1px solid ${
              snapEnabled ? "var(--spider-accent)" : "var(--spider-border)"
            }`,
          }}
        >
          <Magnet className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Snap</span>
        </button>
      </div>

      {/* Right: Theme Switcher + Codespace Toggle */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          title={
            theme === "light"
              ? "Switch to Obsidian Studio (Dark)"
              : "Switch to Crisp Studio (Light)"
          }
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer"
          style={{
            backgroundColor: "var(--spider-surface-secondary)",
            border: "1px solid var(--spider-border)",
            color: "var(--spider-text)",
          }}
        >
          {theme === "light" ? (
            <Moon className="w-3.5 h-3.5" />
          ) : (
            <Sun className="w-3.5 h-3.5" />
          )}
          <span className="hidden md:inline">
            {theme === "light" ? "Dark" : "Light"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setCodespaceOpen(!isCodespaceOpen)}
          className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer"
          style={{
            backgroundColor: isCodespaceOpen
              ? "var(--spider-accent)"
              : "var(--spider-surface-secondary)",
            color: isCodespaceOpen ? "#FFFFFF" : "var(--spider-text)",
            border: `1px solid ${
              isCodespaceOpen ? "var(--spider-accent)" : "var(--spider-border)"
            }`,
          }}
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>Code</span>
          {syncStatus === "dirty" && (
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: "var(--spider-warning)" }}
              title="Unapplied code edits"
            />
          )}
        </button>
      </div>
    </header>
  );
};

