"use client";

import React, { useEffect, useRef } from "react";
import { useSpiderStore } from "@/store/useSpiderStore";
import { TopBar } from "@/components/Studio/TopBar";
import { LeftInspector } from "@/components/Studio/LeftInspector";
import { Workstation } from "@/components/Workstation/Workstation";
import { CodespaceDrawer } from "@/components/Codespace/CodespaceDrawer";
import {
  loadCachedFileHandle,
  loadWorkspaceSession,
  saveCachedFileHandle,
  saveCodeFileToDisk,
  saveWorkspaceSession,
} from "@/lib/persistence";
import { generateFormattedReactCode } from "@/lib/codegen";

export const SpiderStudio: React.FC = () => {
  const theme = useSpiderStore((s) => s.theme);
  const elements = useSpiderStore((s) => s.elements);
  const canvas = useSpiderStore((s) => s.canvas);
  const code = useSpiderStore((s) => s.code);
  const codeLanguage = useSpiderStore((s) => s.codeLanguage);
  const workspaceMode = useSpiderStore((s) => s.workspaceMode);
  const snapEnabled = useSpiderStore((s) => s.snapEnabled);
  const snapGridSize = useSpiderStore((s) => s.snapGridSize);
  const fileName = useSpiderStore((s) => s.fileName);
  const hasUnsavedChanges = useSpiderStore((s) => s.hasUnsavedChanges);
  const viewport = useSpiderStore((s) => s.viewport);
  const isCodespaceOpen = useSpiderStore((s) => s.isCodespaceOpen);
  const sessionHydrated = useSpiderStore((s) => s.sessionHydrated);

  const hydrateFromSession = useSpiderStore((s) => s.hydrateFromSession);
  const setFormattedCode = useSpiderStore((s) => s.setFormattedCode);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formatTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync theme to <html data-theme="...">
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // Hydrate last session from IndexedDB on initial mount
  useEffect(() => {
    let active = true;
    Promise.all([loadWorkspaceSession(), loadCachedFileHandle()])
      .then(([session, handle]) => {
        if (!active) return;
        hydrateFromSession(session, handle);
        useSpiderStore.temporal.getState().clear();
      })
      .catch(() => {
        if (active) hydrateFromSession(null, null);
      });
    return () => {
      active = false;
    };
  }, [hydrateFromSession]);

  // Debounced 500ms auto-save to IndexedDB
  useEffect(() => {
    if (!sessionHydrated) return;

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void saveWorkspaceSession({
        id: "active-session",
        elements,
        canvas,
        code,
        codeLanguage,
        workspaceMode,
        theme,
        snapEnabled,
        snapGridSize,
        fileName,
        hasUnsavedChanges,
        viewport,
        isCodespaceOpen,
        updatedAt: Date.now(),
      });
    }, 500);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [
    sessionHydrated,
    elements,
    canvas,
    code,
    codeLanguage,
    workspaceMode,
    theme,
    snapEnabled,
    snapGridSize,
    fileName,
    hasUnsavedChanges,
    viewport,
    isCodespaceOpen,
  ]);

  // Prettier formatting pass for canvas-generated JSX/TSX
  useEffect(() => {
    if (!sessionHydrated || workspaceMode !== "canvas") return;

    if (formatTimerRef.current) clearTimeout(formatTimerRef.current);
    formatTimerRef.current = setTimeout(() => {
      void generateFormattedReactCode(elements, canvas, codeLanguage).then(
        (formatted) => {
          const current = useSpiderStore.getState();
          if (
            current.workspaceMode === "canvas" &&
            current.syncStatus === "synced" &&
            formatted !== current.code
          ) {
            setFormattedCode(formatted);
          }
        }
      );
    }, 220);

    return () => {
      if (formatTimerRef.current) clearTimeout(formatTimerRef.current);
    };
  }, [sessionHydrated, workspaceMode, elements, canvas, codeLanguage, setFormattedCode]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = async (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText = Boolean(
        target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.tagName === "SELECT" ||
            target.isContentEditable ||
            target.closest(".monaco-editor"))
      );

      const mod = e.ctrlKey || e.metaKey;

      // Save shortcut works even inside Monaco
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        const st = useSpiderStore.getState();
        const activeContent = st.syncStatus === "dirty" ? st.codeDraft : st.code;
        const result = await saveCodeFileToDisk({
          content: activeContent,
          suggestedName: st.fileName,
          existingHandle: st.fileHandle,
        });
        if (result.saved) {
          await saveCachedFileHandle(result.handle);
          st.markSaved(result.fileName, result.handle);
        }
        return;
      }

      if (isEditingText) return;

      // Undo / Redo
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          useSpiderStore.temporal.getState().redo();
        } else {
          useSpiderStore.temporal.getState().undo();
        }
        return;
      }
      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        useSpiderStore.temporal.getState().redo();
        return;
      }

      // Delete selected element
      if (e.key === "Delete" || e.key === "Backspace") {
        const st = useSpiderStore.getState();
        if (st.workspaceMode === "canvas" && st.selectedElementId) {
          e.preventDefault();
          st.deleteElement(st.selectedElementId);
        } else if (
          st.workspaceMode === "imported" &&
          st.selectedImportedId &&
          st.selectedImportedId !== "sp-1"
        ) {
          e.preventDefault();
          st.deleteImportedElementInAst(st.selectedImportedId);
        }
        return;
      }

      // Escape deselects
      if (e.key === "Escape") {
        const st = useSpiderStore.getState();
        if (st.selectedElementId || st.selectedImportedId) {
          st.selectElement(null);
          st.selectImportedElement(null);
        } else if (st.isCodespaceOpen) {
          st.setCodespaceOpen(false);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden"
      style={{
        backgroundColor: "var(--spider-backdrop)",
        color: "var(--spider-text)",
      }}
    >
      <TopBar />
      <div className="relative flex-1 flex min-h-0 overflow-hidden">
        <LeftInspector />
        <Workstation />
        <CodespaceDrawer />
      </div>
    </div>
  );
};

