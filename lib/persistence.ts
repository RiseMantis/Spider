import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { PersistedWorkspace, StoredAsset } from "@/types/spider";

// File System Access API types (not always present in standard DOM lib)
export interface SpiderFileSystemFileHandle {
  kind: "file";
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (data: string | Blob | ArrayBuffer) => Promise<void>;
    close: () => Promise<void>;
  }>;
  queryPermission?: (descriptor?: { mode?: "read" | "readwrite" }) => Promise<PermissionState>;
  requestPermission?: (descriptor?: { mode?: "read" | "readwrite" }) => Promise<PermissionState>;
}

interface SpiderDBSchema extends DBSchema {
  workspace: {
    key: string;
    value: PersistedWorkspace;
  };
  handles: {
    key: string;
    value: SpiderFileSystemFileHandle;
  };
  assets: {
    key: string;
    value: StoredAsset;
  };
}

const DB_NAME = "spider-studio-db";
const DB_VERSION = 1;
const SESSION_KEY = "active-session";
const HANDLE_KEY = "active-file-handle";

let dbPromise: Promise<IDBPDatabase<SpiderDBSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<SpiderDBSchema>> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("IndexedDB is only available in the browser."));
  }
  if (!dbPromise) {
    dbPromise = openDB<SpiderDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("workspace")) {
          db.createObjectStore("workspace");
        }
        if (!db.objectStoreNames.contains("handles")) {
          db.createObjectStore("handles");
        }
        if (!db.objectStoreNames.contains("assets")) {
          db.createObjectStore("assets", { keyPath: "id" });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveWorkspaceSession(session: PersistedWorkspace): Promise<void> {
  try {
    const db = await getDb();
    await db.put("workspace", session, SESSION_KEY);
  } catch (err) {
    console.warn("[Spider] Failed to save session to IndexedDB:", err);
  }
}

export async function loadWorkspaceSession(): Promise<PersistedWorkspace | null> {
  try {
    const db = await getDb();
    const record = await db.get("workspace", SESSION_KEY);
    return record ?? null;
  } catch (err) {
    console.warn("[Spider] Failed to load session from IndexedDB:", err);
    return null;
  }
}

export async function saveCachedFileHandle(
  handle: SpiderFileSystemFileHandle | null
): Promise<void> {
  try {
    const db = await getDb();
    if (!handle) {
      await db.delete("handles", HANDLE_KEY);
    } else {
      await db.put("handles", handle, HANDLE_KEY);
    }
  } catch (err) {
    console.warn("[Spider] Failed to cache FileSystemFileHandle:", err);
  }
}

export async function loadCachedFileHandle(): Promise<SpiderFileSystemFileHandle | null> {
  try {
    const db = await getDb();
    const handle = await db.get("handles", HANDLE_KEY);
    return handle ?? null;
  } catch {
    return null;
  }
}

export async function saveStoredAsset(asset: StoredAsset): Promise<void> {
  try {
    const db = await getDb();
    await db.put("assets", asset);
  } catch (err) {
    console.warn("[Spider] Failed to store asset in IndexedDB:", err);
  }
}

export async function loadAllStoredAssets(): Promise<StoredAsset[]> {
  try {
    const db = await getDb();
    return await db.getAll("assets");
  } catch {
    return [];
  }
}

export async function clearStoredAssets(): Promise<void> {
  try {
    const db = await getDb();
    await db.clear("assets");
  } catch {
    // ignore
  }
}

export function supportsFileSystemAccess(): boolean {
  if (typeof window === "undefined") return false;
  const win = window as unknown as {
    showOpenFilePicker?: unknown;
    showSaveFilePicker?: unknown;
  };
  return (
    typeof win.showOpenFilePicker === "function" &&
    typeof win.showSaveFilePicker === "function"
  );
}

export interface OpenedFileResult {
  fileName: string;
  content: string;
  handle: SpiderFileSystemFileHandle | null;
}

export async function openCodeFileFromDisk(): Promise<OpenedFileResult | null> {
  if (typeof window === "undefined") return null;

  const win = window as unknown as {
    showOpenFilePicker?: (options?: unknown) => Promise<SpiderFileSystemFileHandle[]>;
  };

  if (typeof win.showOpenFilePicker === "function") {
    try {
      const [handle] = await win.showOpenFilePicker({
        multiple: false,
        types: [
          {
            description: "React JSX/TSX Component",
            accept: {
              "text/javascript": [".jsx", ".js"],
              "text/typescript": [".tsx", ".ts"],
            },
          },
        ],
      });
      if (!handle) return null;
      const file = await handle.getFile();
      const content = await file.text();
      return { fileName: file.name, content, handle };
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return null;
      }
      // Fall through to input fallback if picker throws security error
    }
  }

  return new Promise<OpenedFileResult | null>((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".jsx,.tsx,.js,.ts";
    input.style.display = "none";

    const cleanup = () => {
      input.remove();
    };

    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        cleanup();
        resolve(null);
        return;
      }
      const content = await file.text();
      cleanup();
      resolve({ fileName: file.name, content, handle: null });
    };

    input.oncancel = () => {
      cleanup();
      resolve(null);
    };

    document.body.appendChild(input);
    input.click();
  });
}

async function verifyWritePermission(handle: SpiderFileSystemFileHandle): Promise<boolean> {
  if (!handle.queryPermission || !handle.requestPermission) return true;
  const opts = { mode: "readwrite" as const };
  if ((await handle.queryPermission(opts)) === "granted") return true;
  return (await handle.requestPermission(opts)) === "granted";
}

export async function saveCodeFileToDisk(params: {
  content: string;
  suggestedName: string;
  existingHandle: SpiderFileSystemFileHandle | null;
  forceSaveAs?: boolean;
}): Promise<{ saved: boolean; fileName: string; handle: SpiderFileSystemFileHandle | null }> {
  const { content, suggestedName, existingHandle, forceSaveAs } = params;

  if (typeof window === "undefined") {
    return { saved: false, fileName: suggestedName, handle: existingHandle };
  }

  // 1. Write directly back to existing FileSystemFileHandle if available
  if (existingHandle && !forceSaveAs) {
    try {
      const granted = await verifyWritePermission(existingHandle);
      if (granted) {
        const writable = await existingHandle.createWritable();
        await writable.write(content);
        await writable.close();
        return {
          saved: true,
          fileName: existingHandle.name || suggestedName,
          handle: existingHandle,
        };
      }
    } catch {
      // Fall through to Save Picker or Blob download
    }
  }

  // 2. Try native File System Access save picker
  const win = window as unknown as {
    showSaveFilePicker?: (options?: unknown) => Promise<SpiderFileSystemFileHandle>;
  };

  if (typeof win.showSaveFilePicker === "function") {
    try {
      const isTsx = suggestedName.toLowerCase().endsWith(".tsx");
      const newHandle = await win.showSaveFilePicker({
        suggestedName,
        types: [
          {
            description: isTsx ? "TypeScript React (TSX)" : "JavaScript React (JSX)",
            accept: isTsx
              ? { "text/typescript": [".tsx"] }
              : { "text/javascript": [".jsx"] },
          },
        ],
      });
      const writable = await newHandle.createWritable();
      await writable.write(content);
      await writable.close();
      return {
        saved: true,
        fileName: newHandle.name || suggestedName,
        handle: newHandle,
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return { saved: false, fileName: suggestedName, handle: existingHandle };
      }
      // Fall through to Blob download
    }
  }

  // 3. Cross-browser Blob download fallback
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = suggestedName;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    anchor.remove();
  }, 150);

  return { saved: true, fileName: suggestedName, handle: null };
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read file."));
    reader.readAsDataURL(file);
  });
}

export function getImageDimensions(
  dataUrl: string
): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const naturalW = img.naturalWidth || 240;
      const naturalH = img.naturalHeight || 180;
      const maxDim = 360;
      if (naturalW <= maxDim && naturalH <= maxDim) {
        resolve({ width: naturalW, height: naturalH });
        return;
      }
      const ratio = Math.min(maxDim / naturalW, maxDim / naturalH);
      resolve({
        width: Math.max(24, Math.round(naturalW * ratio)),
        height: Math.max(24, Math.round(naturalH * ratio)),
      });
    };
    img.onerror = () => resolve({ width: 220, height: 180 });
    img.src = dataUrl;
  });
}

