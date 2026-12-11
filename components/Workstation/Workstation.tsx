"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Circle,
  ImagePlus,
  Minus,
  Plus,
  Square,
  Type,
} from "lucide-react";
import { useSpiderStore } from "@/store/useSpiderStore";
import { CanvasElementRenderer } from "@/components/Workstation/CanvasElementRenderer";
import {
  SelectionOverlay,
  type RectBox,
} from "@/components/Workstation/SelectionOverlay";
import { generateElementId } from "@/lib/effects";
import {
  getImageDimensions,
  readFileAsDataUrl,
  saveStoredAsset,
} from "@/lib/persistence";

const SandboxedPreview = dynamic(
  () =>
    import("@/components/Workstation/SandboxedPreview").then(
      (mod) => mod.SandboxedPreview
    ),
  {
    ssr: false,
    loading: () => (
      <div
        className="w-full h-full flex items-center justify-center text-xs font-mono"
        style={{ color: "var(--spider-text-muted)" }}
      >
        Loading preview sandbox...
      </div>
    ),
  }
);

export const Workstation: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const centeredOnceRef = useRef(false);

  const workspaceMode = useSpiderStore((s) => s.workspaceMode);
  const elements = useSpiderStore((s) => s.elements);
  const selectedElementId = useSpiderStore((s) => s.selectedElementId);
  const selectedImportedId = useSpiderStore((s) => s.selectedImportedId);
  const importedSnapshots = useSpiderStore((s) => s.importedSnapshots);
  const canvas = useSpiderStore((s) => s.canvas);
  const viewport = useSpiderStore((s) => s.viewport);
  const snapEnabled = useSpiderStore((s) => s.snapEnabled);
  const snapGridSize = useSpiderStore((s) => s.snapGridSize);

  const selectElement = useSpiderStore((s) => s.selectElement);
  const selectImportedElement = useSpiderStore((s) => s.selectImportedElement);
  const updateElement = useSpiderStore((s) => s.updateElement);
  const updateElementFields = useSpiderStore((s) => s.updateElementFields);
  const addElement = useSpiderStore((s) => s.addElement);
  const setViewport = useSpiderStore((s) => s.setViewport);
  const zoomBy = useSpiderStore((s) => s.zoomBy);
  const patchImportedElementInAst = useSpiderStore((s) => s.patchImportedElementInAst);

  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [panDrag, setPanDrag] = useState<{
    startX: number;
    startY: number;
    initPanX: number;
    initPanY: number;
  } | null>(null);

  const [liveImportedRect, setLiveImportedRect] = useState<{
    id: string;
    rect: RectBox;
  } | null>(null);
  const [liveImportedRotation, setLiveImportedRotation] = useState<{
    id: string;
    rotation: number;
  } | null>(null);

  const centerArtboard = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nextPanX = Math.round((rect.width - canvas.width) / 2);
    const nextPanY = Math.round((rect.height - canvas.height) / 2) - 12;
    setViewport({ zoom: 1, panX: nextPanX, panY: nextPanY });
  }, [canvas.width, canvas.height, setViewport]);

  // Center artboard once on initial mount if viewport is at default origin
  useEffect(() => {
    if (centeredOnceRef.current) return;
    centeredOnceRef.current = true;
    const state = useSpiderStore.getState();
    if (state.viewport.panX === 0 && state.viewport.panY === 0 && state.viewport.zoom === 1) {
      centerArtboard();
    }
  }, [centerArtboard]);

  // Spacebar panning mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable ||
          target.closest(".monaco-editor"));
      if (isInput) return;

      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        setIsSpacePressed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setIsSpacePressed(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  // Cursor-anchored wheel & pinch zoom
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = container.getBoundingClientRect();
      const focalPoint = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };

      if (e.shiftKey && !e.ctrlKey) {
        setViewport({
          panX: useSpiderStore.getState().viewport.panX - e.deltaY,
        });
        return;
      }

      const delta = e.ctrlKey || e.metaKey
        ? -e.deltaY * 0.008
        : -Math.sign(e.deltaY) * 0.08;

      zoomBy(delta, focalPoint);
    };

    container.addEventListener("wheel", onWheel, { passive: false });
    return () => container.removeEventListener("wheel", onWheel);
  }, [zoomBy, setViewport]);

  // Panning pointer move / up
  useEffect(() => {
    if (!panDrag) return;
    const onMove = (e: PointerEvent) => {
      const dx = e.clientX - panDrag.startX;
      const dy = e.clientY - panDrag.startY;
      setViewport({
        panX: panDrag.initPanX + dx,
        panY: panDrag.initPanY + dy,
      });
    };
    const onUp = () => setPanDrag(null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [panDrag, setViewport]);

  const handleBackdropPointerDown = (e: React.PointerEvent) => {
    if (e.button === 1 || (isSpacePressed && e.button === 0)) {
      e.preventDefault();
      setPanDrag({
        startX: e.clientX,
        startY: e.clientY,
        initPanX: viewport.panX,
        initPanY: viewport.panY,
      });
      return;
    }

    if (e.button === 0) {
      selectElement(null);
      selectImportedElement(null);
    }
  };

  const handleZoomButton = (step: number) => {
    const container = containerRef.current;
    if (!container) {
      zoomBy(step);
      return;
    }
    const rect = container.getBoundingClientRect();
    zoomBy(step, { x: rect.width / 2, y: rect.height / 2 });
  };

  const handleAssetUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const dataUrl = await readFileAsDataUrl(file);
    const dims = await getImageDimensions(dataUrl);
    const assetId = generateElementId("asset");
    const isSvg =
      file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg");

    await saveStoredAsset({
      id: assetId,
      fileName: file.name,
      mimeType: file.type || (isSvg ? "image/svg+xml" : "image/png"),
      dataUrl,
      createdAt: Date.now(),
    });

    addElement("image", {
      x: Math.round((canvas.width - dims.width) / 2),
      y: Math.round((canvas.height - dims.height) / 2),
      width: dims.width,
      height: dims.height,
      asset: {
        src: dataUrl,
        fileName: file.name,
        mimeType: file.type || "image/png",
        isSvg,
      },
    });
  };

  const selectedElement =
    workspaceMode === "canvas"
      ? elements.find((el) => el.id === selectedElementId) ?? null
      : null;

  const selectedImported =
    workspaceMode === "imported" && selectedImportedId
      ? importedSnapshots[selectedImportedId] ?? null
      : null;

  const activeImportedRect: RectBox | null = selectedImported
    ? liveImportedRect && liveImportedRect.id === selectedImported.spiderId
      ? liveImportedRect.rect
      : {
          x: selectedImported.x,
          y: selectedImported.y,
          width: selectedImported.width,
          height: selectedImported.height,
        }
    : null;

  const activeImportedRotation = selectedImported
    ? liveImportedRotation && liveImportedRotation.id === selectedImported.spiderId
      ? liveImportedRotation.rotation
      : selectedImported.rotation
    : 0;

  const dotStep = Math.max(8, 20 * viewport.zoom);

  return (
    <main
      ref={containerRef}
      onPointerDown={handleBackdropPointerDown}
      className="relative flex-1 h-full overflow-hidden spider-dot-grid select-none"
      style={{
        backgroundSize: `${dotStep}px ${dotStep}px`,
        backgroundPosition: `${viewport.panX}px ${viewport.panY}px`,
        cursor: panDrag ? "grabbing" : isSpacePressed ? "grab" : "default",
      }}
    >
      {/* CSS-Transformed Viewport Layer */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          transformOrigin: "0 0",
          transform: `translate(${viewport.panX}px, ${viewport.panY}px) scale(${viewport.zoom})`,
          pointerEvents: isSpacePressed || panDrag ? "none" : "auto",
        }}
      >
        {/* Artboard Metadata Header */}
        <div
          className="absolute -top-7 left-0 flex items-center gap-2 text-[11px] font-mono pointer-events-none"
          style={{ color: "var(--spider-text-muted)" }}
        >
          <span>{canvas.componentName}</span>
          <span>·</span>
          <span>
            {canvas.width} × {canvas.height}
          </span>
        </div>

        {/* Artboard Surface */}
        <div
          onPointerDown={(e) => {
            if (e.target === e.currentTarget && e.button === 0) {
              selectElement(null);
              selectImportedElement(null);
            }
          }}
          style={{
            position: "relative",
            width: canvas.width,
            height: canvas.height,
            backgroundColor: canvas.backgroundColor,
            boxShadow: "var(--spider-artboard-shadow)",
            border: "1px solid var(--spider-border)",
            overflow: "hidden",
          }}
        >
          {workspaceMode === "canvas" ? (
            elements.map((el) => (
              <CanvasElementRenderer
                key={el.id}
                element={el}
                isSelected={el.id === selectedElementId}
                onSelect={(id) => selectElement(id)}
                onChangeText={(id, text) =>
                  updateElement(id, (item) => {
                    if (item.typography) item.typography.text = text;
                  })
                }
              />
            ))
          ) : (
            <SandboxedPreview />
          )}
        </div>

        {/* Unclipped Selection & Rotation Overlay Layer */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: canvas.width,
            height: canvas.height,
            pointerEvents: "none",
            zIndex: 20,
          }}
        >
          {workspaceMode === "canvas" && selectedElement && selectedElement.visible && (
            <SelectionOverlay
              rect={{
                x: selectedElement.x,
                y: selectedElement.y,
                width: selectedElement.width,
                height:
                  selectedElement.type === "line"
                    ? Math.max(4, selectedElement.borderWidth || selectedElement.height)
                    : selectedElement.height,
              }}
              rotation={selectedElement.rotation}
              locked={selectedElement.locked}
              zoom={viewport.zoom}
              snapEnabled={snapEnabled}
              snapGridSize={snapGridSize}
              minHeight={selectedElement.type === "line" ? 1 : 8}
              onLiveTransform={(next) => {
                updateElementFields(selectedElement.id, {
                  x: next.x,
                  y: next.y,
                  width: next.width,
                  height: next.height,
                });
              }}
              onCommitTransform={(finalRect) => {
                updateElementFields(selectedElement.id, {
                  x: finalRect.x,
                  y: finalRect.y,
                  width: finalRect.width,
                  height: finalRect.height,
                });
              }}
              onLiveRotate={(angle) => {
                updateElementFields(selectedElement.id, { rotation: angle });
              }}
              onCommitRotate={(finalAngle) => {
                updateElementFields(selectedElement.id, { rotation: finalAngle });
              }}
            />
          )}

          {workspaceMode === "imported" && selectedImported && activeImportedRect && (
            <SelectionOverlay
              rect={activeImportedRect}
              rotation={activeImportedRotation}
              locked={selectedImported.locked}
              zoom={viewport.zoom}
              snapEnabled={snapEnabled}
              snapGridSize={snapGridSize}
              minHeight={4}
              onLiveTransform={(next) => {
                setLiveImportedRect({ id: selectedImported.spiderId, rect: next });
              }}
              onCommitTransform={(finalRect) => {
                setLiveImportedRect(null);
                patchImportedElementInAst(selectedImported.spiderId, {
                  position: "absolute",
                  left: finalRect.x,
                  top: finalRect.y,
                  width: finalRect.width,
                  height: finalRect.height,
                });
              }}
              onLiveRotate={(angle) => {
                setLiveImportedRotation({ id: selectedImported.spiderId, rotation: angle });
              }}
              onCommitRotate={(finalAngle) => {
                setLiveImportedRotation(null);
                patchImportedElementInAst(selectedImported.spiderId, {
                  transform: `rotate(${finalAngle}deg)`,
                  transformOrigin: "center center",
                });
              }}
            />
          )}
        </div>
      </div>

      {/* Top-Right Stacked Zoom Controls (+ above -) */}
      <div
        className="absolute top-4 right-4 z-20 flex flex-col items-center gap-1.5"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div
          className="flex flex-col rounded-lg overflow-hidden shadow-sm"
          style={{
            backgroundColor: "var(--spider-surface)",
            border: "1px solid var(--spider-border)",
          }}
        >
          <button
            type="button"
            onClick={() => handleZoomButton(0.1)}
            title="Zoom In (+10%)"
            className="w-9 h-9 flex items-center justify-center transition-colors cursor-pointer hover:opacity-80"
            style={{
              color: "var(--spider-text)",
              borderBottom: "1px solid var(--spider-border)",
            }}
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleZoomButton(-0.1)}
            title="Zoom Out (-10%)"
            className="w-9 h-9 flex items-center justify-center transition-colors cursor-pointer hover:opacity-80"
            style={{ color: "var(--spider-text)" }}
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={centerArtboard}
          title="Reset Zoom & Center Artboard"
          className="px-2 py-1 rounded-md text-[11px] font-mono shadow-sm cursor-pointer"
          style={{
            backgroundColor: "var(--spider-surface)",
            border: "1px solid var(--spider-border)",
            color: "var(--spider-text-muted)",
          }}
        >
          {Math.round(viewport.zoom * 100)}%
        </button>
      </div>

      {/* Centered Bottom Floating Dock */}
      <div
        className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 p-1.5 rounded-xl shadow-md"
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          backgroundColor: "var(--spider-surface)",
          border: "1px solid var(--spider-border)",
        }}
      >
        <button
          type="button"
          onClick={() => addElement("text")}
          title="Insert Text"
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer hover:opacity-85"
          style={{
            backgroundColor: "var(--spider-surface-secondary)",
            color: "var(--spider-text)",
          }}
        >
          <Type className="w-4 h-4" style={{ color: "var(--spider-accent)" }} />
          <span>Text</span>
        </button>

        <button
          type="button"
          onClick={() => addElement("rectangle")}
          title="Insert Rectangle"
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer hover:opacity-85"
          style={{
            backgroundColor: "var(--spider-surface-secondary)",
            color: "var(--spider-text)",
          }}
        >
          <Square className="w-4 h-4" style={{ color: "var(--spider-accent)" }} />
          <span>Rectangle</span>
        </button>

        <button
          type="button"
          onClick={() => addElement("ellipse")}
          title="Insert Circle / Ellipse"
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer hover:opacity-85"
          style={{
            backgroundColor: "var(--spider-surface-secondary)",
            color: "var(--spider-text)",
          }}
        >
          <Circle className="w-4 h-4" style={{ color: "var(--spider-accent)" }} />
          <span>Ellipse</span>
        </button>

        <button
          type="button"
          onClick={() => addElement("line")}
          title="Insert Line"
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer hover:opacity-85"
          style={{
            backgroundColor: "var(--spider-surface-secondary)",
            color: "var(--spider-text)",
          }}
        >
          <Minus className="w-4 h-4" style={{ color: "var(--spider-accent)" }} />
          <span>Line</span>
        </button>

        <div
          className="w-px h-6 mx-0.5"
          style={{ backgroundColor: "var(--spider-border)" }}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Upload Image or SVG Asset"
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer hover:opacity-85"
          style={{
            backgroundColor: "var(--spider-accent)",
            color: "#FFFFFF",
          }}
        >
          <ImagePlus className="w-4 h-4" />
          <span>Upload Asset</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          onChange={handleAssetUpload}
          className="hidden"
        />
      </div>
    </main>
  );
};

