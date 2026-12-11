"use client";

import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { temporal } from "zundo";
import type {
  CanvasSettings,
  CodeLanguage,
  ElementType,
  ImportedElementSnapshot,
  PersistedWorkspace,
  SpiderElement,
  ThemeMode,
  ViewportState,
  WorkspaceMode,
} from "@/types/spider";
import {
  createDefaultElement,
  createStarterElements,
  DEFAULT_CANVAS,
} from "@/lib/effects";
import { generateReactCodeSync } from "@/lib/codegen";
import {
  deleteElementInAst,
  insertElementIntoAst,
  updateElementInAst,
  type AstElementPatch,
} from "@/lib/astEngine";
import type { SpiderFileSystemFileHandle } from "@/lib/persistence";

export type LayerOrderAction = "front" | "back" | "forward" | "backward";

export interface SpiderState {
  // Core tracked state (undo/redo)
  elements: SpiderElement[];
  canvas: CanvasSettings;
  code: string;
  codeLanguage: CodeLanguage;
  workspaceMode: WorkspaceMode;

  // Editor & UI state (not in undo stack)
  selectedElementId: string | null;
  selectedImportedId: string | null;
  importedSnapshots: Record<string, ImportedElementSnapshot>;
  importedOrder: string[];
  codeDraft: string;
  astError: string | null;
  syncStatus: "synced" | "dirty" | "error";

  theme: ThemeMode;
  snapEnabled: boolean;
  snapGridSize: number;
  viewport: ViewportState;
  isCodespaceOpen: boolean;
  isInspectorOpen: boolean;

  fileName: string;
  hasUnsavedChanges: boolean;
  fileHandle: SpiderFileSystemFileHandle | null;
  sessionHydrated: boolean;

  // Actions: Elements (Canvas Mode)
  addElement: (
    type: ElementType,
    options?: {
      x?: number;
      y?: number;
      width?: number;
      height?: number;
      asset?: SpiderElement["asset"];
    }
  ) => SpiderElement | null;
  selectElement: (id: string | null) => void;
  updateElement: (
    id: string,
    updater: (el: SpiderElement) => void
  ) => void;
  updateElementFields: (id: string, patch: Partial<SpiderElement>) => void;
  deleteElement: (id: string) => void;
  duplicateElement: (id: string) => void;
  toggleElementLock: (id: string) => void;
  toggleElementVisibility: (id: string) => void;
  reorderElement: (id: string, action: LayerOrderAction) => void;

  // Actions: Canvas & Viewport
  updateCanvas: (patch: Partial<CanvasSettings>) => void;
  setViewport: (patch: Partial<ViewportState>) => void;
  zoomBy: (delta: number, focalPoint?: { x: number; y: number }) => void;
  resetViewport: () => void;
  setSnapEnabled: (enabled: boolean) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setCodespaceOpen: (open: boolean) => void;
  setInspectorOpen: (open: boolean) => void;

  // Actions: Code & Bidirectional Engine
  setCodeLanguage: (lang: CodeLanguage) => void;
  setCodeDraft: (draft: string) => void;
  setFormattedCode: (formatted: string) => void;
  applyCodeToWorkstation: (newCode?: string) => { ok: boolean; error: string | null };
  setAstError: (err: string | null) => void;

  // Actions: Imported Mode (AST + Sandboxed iframe)
  setImportedSnapshots: (
    snapshots: ImportedElementSnapshot[],
    order?: string[]
  ) => void;
  selectImportedElement: (spiderId: string | null) => void;
  patchImportedElementInAst: (
    spiderId: string,
    patch: AstElementPatch
  ) => void;
  deleteImportedElementInAst: (spiderId: string) => void;

  // Actions: Project / File / Persistence
  newProject: () => void;
  loadOpenedFile: (params: {
    fileName: string;
    content: string;
    language: CodeLanguage;
    handle: SpiderFileSystemFileHandle | null;
  }) => void;
  markSaved: (fileName: string, handle: SpiderFileSystemFileHandle | null) => void;
  hydrateFromSession: (
    session: PersistedWorkspace | null,
    handle: SpiderFileSystemFileHandle | null
  ) => void;
  setSessionHydrated: (hydrated: boolean) => void;
}

const initialElements = createStarterElements();
const initialCode = generateReactCodeSync(initialElements, DEFAULT_CANVAS, "tsx");

function syncCanvasCode(state: SpiderState) {
  if (state.workspaceMode === "canvas") {
    const nextCode = generateReactCodeSync(
      state.elements,
      state.canvas,
      state.codeLanguage
    );
    state.code = nextCode;
    state.codeDraft = nextCode;
    state.syncStatus = "synced";
    state.astError = null;
  }
}

export const useSpiderStore = create<SpiderState>()(
  temporal(
    immer((set, get) => ({
      elements: initialElements,
      canvas: { ...DEFAULT_CANVAS },
      code: initialCode,
      codeLanguage: "tsx",
      workspaceMode: "canvas",

      selectedElementId: null,
      selectedImportedId: null,
      importedSnapshots: {},
      importedOrder: [],
      codeDraft: initialCode,
      astError: null,
      syncStatus: "synced",

      theme: "light",
      snapEnabled: true,
      snapGridSize: 8,
      viewport: { zoom: 1, panX: 0, panY: 0 },
      isCodespaceOpen: false,
      isInspectorOpen: true,

      fileName: "SpiderDesign.tsx",
      hasUnsavedChanges: false,
      fileHandle: null,
      sessionHydrated: false,

      addElement: (type, options) => {
        const current = get();
        const maxZ = current.elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
        const newEl = createDefaultElement(type, maxZ, options);

        if (current.workspaceMode === "imported") {
          const result = insertElementIntoAst(current.code, newEl);
          if (!result.ok) {
            set((state) => {
              state.astError = result.error ?? "Failed to insert element.";
            });
            return null;
          }
          set((state) => {
            state.code = result.code;
            state.codeDraft = result.code;
            state.astError = null;
            state.syncStatus = "synced";
            state.hasUnsavedChanges = true;
          });
          return newEl;
        }

        set((state) => {
          state.elements.push(newEl);
          state.selectedElementId = newEl.id;
          state.hasUnsavedChanges = true;
          syncCanvasCode(state);
        });
        return newEl;
      },

      selectElement: (id) =>
        set((state) => {
          state.selectedElementId = id;
        }),

      updateElement: (id, updater) =>
        set((state) => {
          const el = state.elements.find((item) => item.id === id);
          if (!el) return;
          updater(el);
          state.hasUnsavedChanges = true;
          syncCanvasCode(state);
        }),

      updateElementFields: (id, patch) =>
        set((state) => {
          const el = state.elements.find((item) => item.id === id);
          if (!el) return;
          Object.assign(el, patch);
          state.hasUnsavedChanges = true;
          syncCanvasCode(state);
        }),

      deleteElement: (id) =>
        set((state) => {
          state.elements = state.elements.filter((item) => item.id !== id);
          if (state.selectedElementId === id) {
            state.selectedElementId = null;
          }
          state.hasUnsavedChanges = true;
          syncCanvasCode(state);
        }),

      duplicateElement: (id) =>
        set((state) => {
          const source = state.elements.find((item) => item.id === id);
          if (!source) return;
          const maxZ = state.elements.reduce((m, e) => Math.max(m, e.zIndex), 0);
          const copy: SpiderElement = structuredClone(source);
          copy.id = `${source.type}-${Math.random().toString(36).slice(2, 10)}`;
          copy.name = `${source.name} Copy`;
          copy.x = source.x + 20;
          copy.y = source.y + 20;
          copy.zIndex = maxZ + 1;
          copy.locked = false;
          state.elements.push(copy);
          state.selectedElementId = copy.id;
          state.hasUnsavedChanges = true;
          syncCanvasCode(state);
        }),

      toggleElementLock: (id) =>
        set((state) => {
          const el = state.elements.find((item) => item.id === id);
          if (!el) return;
          el.locked = !el.locked;
          state.hasUnsavedChanges = true;
          syncCanvasCode(state);
        }),

      toggleElementVisibility: (id) =>
        set((state) => {
          const el = state.elements.find((item) => item.id === id);
          if (!el) return;
          el.visible = !el.visible;
          state.hasUnsavedChanges = true;
          syncCanvasCode(state);
        }),

      reorderElement: (id, action) =>
        set((state) => {
          const sorted = [...state.elements].sort((a, b) => a.zIndex - b.zIndex);
          const idx = sorted.findIndex((el) => el.id === id);
          if (idx === -1) return;

          const [target] = sorted.splice(idx, 1);
          if (action === "front") {
            sorted.push(target);
          } else if (action === "back") {
            sorted.unshift(target);
          } else if (action === "forward") {
            sorted.splice(Math.min(sorted.length, idx + 1), 0, target);
          } else if (action === "backward") {
            sorted.splice(Math.max(0, idx - 1), 0, target);
          }

          sorted.forEach((item, index) => {
            const real = state.elements.find((e) => e.id === item.id);
            if (real) real.zIndex = index + 1;
          });

          state.hasUnsavedChanges = true;
          syncCanvasCode(state);
        }),

      updateCanvas: (patch) =>
        set((state) => {
          Object.assign(state.canvas, patch);
          state.hasUnsavedChanges = true;
          syncCanvasCode(state);
        }),

      setViewport: (patch) =>
        set((state) => {
          Object.assign(state.viewport, patch);
        }),

      zoomBy: (delta, focalPoint) =>
        set((state) => {
          const prevZoom = state.viewport.zoom;
          const nextZoom = Math.min(3, Math.max(0.25, Number((prevZoom + delta).toFixed(2))));
          if (nextZoom === prevZoom) return;

          if (focalPoint) {
            const scaleRatio = nextZoom / prevZoom;
            state.viewport.panX =
              focalPoint.x - (focalPoint.x - state.viewport.panX) * scaleRatio;
            state.viewport.panY =
              focalPoint.y - (focalPoint.y - state.viewport.panY) * scaleRatio;
          }
          state.viewport.zoom = nextZoom;
        }),

      resetViewport: () =>
        set((state) => {
          state.viewport = { zoom: 1, panX: 0, panY: 0 };
        }),

      setSnapEnabled: (enabled) =>
        set((state) => {
          state.snapEnabled = enabled;
        }),

      setTheme: (theme) =>
        set((state) => {
          state.theme = theme;
        }),

      toggleTheme: () =>
        set((state) => {
          state.theme = state.theme === "light" ? "dark" : "light";
        }),

      setCodespaceOpen: (open) =>
        set((state) => {
          state.isCodespaceOpen = open;
        }),

      setInspectorOpen: (open) =>
        set((state) => {
          state.isInspectorOpen = open;
        }),

      setCodeLanguage: (lang) =>
        set((state) => {
          if (state.codeLanguage === lang) return;
          state.codeLanguage = lang;
          const baseName = state.fileName.replace(/\.(jsx|tsx|js|ts)$/i, "") || "SpiderDesign";
          state.fileName = `${baseName}.${lang}`;

          if (state.workspaceMode === "canvas") {
            syncCanvasCode(state);
          } else {
            state.hasUnsavedChanges = true;
          }
        }),

      setCodeDraft: (draft) =>
        set((state) => {
          state.codeDraft = draft;
          state.syncStatus = draft === state.code ? "synced" : "dirty";
        }),

      setFormattedCode: (formatted) =>
        set((state) => {
          if (state.workspaceMode === "canvas" && state.syncStatus === "synced") {
            state.code = formatted;
            state.codeDraft = formatted;
          }
        }),

      applyCodeToWorkstation: (newCode) => {
        const candidate = newCode ?? get().codeDraft;
        set((state) => {
          state.workspaceMode = "imported";
          state.code = candidate;
          state.codeDraft = candidate;
          state.selectedElementId = null;
          state.astError = null;
          state.syncStatus = "synced";
          state.hasUnsavedChanges = true;
        });
        return { ok: true, error: null };
      },

      setAstError: (err) =>
        set((state) => {
          state.astError = err;
          if (err) {
            state.syncStatus = "error";
          }
        }),

      setImportedSnapshots: (snapshots, order) =>
        set((state) => {
          const map: Record<string, ImportedElementSnapshot> = {};
          for (const snap of snapshots) {
            map[snap.spiderId] = snap;
          }
          state.importedSnapshots = map;
          if (order) {
            state.importedOrder = order;
          } else {
            state.importedOrder = snapshots.map((s) => s.spiderId);
          }
        }),

      selectImportedElement: (spiderId) =>
        set((state) => {
          state.selectedImportedId = spiderId;
        }),

      patchImportedElementInAst: (spiderId, patch) => {
        const currentCode = get().code;
        const result = updateElementInAst(currentCode, spiderId, patch);
        if (!result.ok) {
          set((state) => {
            state.astError = result.error ?? "Failed to update AST.";
            state.syncStatus = "error";
          });
          return;
        }
        set((state) => {
          state.code = result.code;
          state.codeDraft = result.code;
          state.astError = null;
          state.syncStatus = "synced";
          state.hasUnsavedChanges = true;
        });
      },

      deleteImportedElementInAst: (spiderId) => {
        const currentCode = get().code;
        const result = deleteElementInAst(currentCode, spiderId);
        if (!result.ok) {
          set((state) => {
            state.astError = result.error ?? "Failed to delete element.";
          });
          return;
        }
        set((state) => {
          state.code = result.code;
          state.codeDraft = result.code;
          if (state.selectedImportedId === spiderId) {
            state.selectedImportedId = null;
          }
          state.astError = null;
          state.syncStatus = "synced";
          state.hasUnsavedChanges = true;
        });
      },

      newProject: () =>
        set((state) => {
          const lang = state.codeLanguage;
          const blankCanvas: CanvasSettings = { ...DEFAULT_CANVAS };
          const blankElements: SpiderElement[] = [];
          const freshCode = generateReactCodeSync(blankElements, blankCanvas, lang);

          state.elements = blankElements;
          state.canvas = blankCanvas;
          state.workspaceMode = "canvas";
          state.code = freshCode;
          state.codeDraft = freshCode;
          state.selectedElementId = null;
          state.selectedImportedId = null;
          state.importedSnapshots = {};
          state.importedOrder = [];
          state.astError = null;
          state.syncStatus = "synced";
          state.fileName = `Untitled.${lang}`;
          state.hasUnsavedChanges = false;
          state.fileHandle = null;
          state.viewport = { zoom: 1, panX: 0, panY: 0 };
        }),

      loadOpenedFile: ({ fileName, content, language, handle }) =>
        set((state) => {
          state.workspaceMode = "imported";
          state.codeLanguage = language;
          state.code = content;
          state.codeDraft = content;
          state.fileName = fileName;
          state.fileHandle = handle;
          state.selectedElementId = null;
          state.selectedImportedId = null;
          state.importedSnapshots = {};
          state.importedOrder = [];
          state.astError = null;
          state.syncStatus = "synced";
          state.hasUnsavedChanges = false;
          state.isCodespaceOpen = true;
        }),

      markSaved: (fileName, handle) =>
        set((state) => {
          state.fileName = fileName;
          state.fileHandle = handle;
          state.hasUnsavedChanges = false;
        }),

      hydrateFromSession: (session, handle) =>
        set((state) => {
          if (session) {
            state.elements = session.elements ?? [];
            state.canvas = session.canvas ?? { ...DEFAULT_CANVAS };
            state.codeLanguage = session.codeLanguage ?? "tsx";
            state.workspaceMode = session.workspaceMode ?? "canvas";
            state.code =
              session.code ??
              generateReactCodeSync(
                session.elements ?? [],
                session.canvas ?? DEFAULT_CANVAS,
                session.codeLanguage ?? "tsx"
              );
            state.codeDraft = state.code;
            state.theme = session.theme ?? "light";
            state.snapEnabled = session.snapEnabled ?? true;
            state.snapGridSize = session.snapGridSize ?? 8;
            state.fileName = session.fileName ?? `SpiderDesign.${state.codeLanguage}`;
            state.hasUnsavedChanges = session.hasUnsavedChanges ?? false;
            state.viewport = session.viewport ?? { zoom: 1, panX: 0, panY: 0 };
            state.isCodespaceOpen = session.isCodespaceOpen ?? false;
          }
          state.fileHandle = handle;
          state.sessionHydrated = true;
        }),

      setSessionHydrated: (hydrated) =>
        set((state) => {
          state.sessionHydrated = hydrated;
        }),
    })),
    {
      limit: 60,
      partialize: (state) => ({
        elements: state.elements,
        canvas: state.canvas,
        code: state.code,
        codeLanguage: state.codeLanguage,
        workspaceMode: state.workspaceMode,
      }),
      equality: (past, current) =>
        past.elements === current.elements &&
        past.canvas === current.canvas &&
        past.code === current.code &&
        past.codeLanguage === current.codeLanguage &&
        past.workspaceMode === current.workspaceMode,
    }
  )
);

