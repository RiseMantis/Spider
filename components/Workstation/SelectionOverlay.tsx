"use client";

import React, { useEffect, useRef, useState } from "react";
import { Lock, RotateCw } from "lucide-react";
import { useSpiderStore } from "@/store/useSpiderStore";

export type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface SelectionOverlayProps {
  rect: RectBox;
  rotation?: number;
  locked: boolean;
  zoom: number;
  snapEnabled: boolean;
  snapGridSize: number;
  minHeight?: number;
  onStartTransform?: () => void;
  onLiveTransform: (next: RectBox) => void;
  onCommitTransform: (finalRect: RectBox) => void;
  onLiveRotate?: (angle: number) => void;
  onCommitRotate?: (angle: number) => void;
}

const HANDLE_CURSORS: Record<ResizeHandle, string> = {
  nw: "nwse-resize",
  n: "ns-resize",
  ne: "nesw-resize",
  e: "ew-resize",
  se: "nwse-resize",
  s: "ns-resize",
  sw: "nesw-resize",
  w: "ew-resize",
};

const HANDLE_POSITIONS: Record<ResizeHandle, React.CSSProperties> = {
  nw: { top: -4, left: -4 },
  n: { top: -4, left: "50%", transform: "translateX(-50%)" },
  ne: { top: -4, right: -4 },
  e: { top: "50%", right: -4, transform: "translateY(-50%)" },
  se: { bottom: -4, right: -4 },
  s: { bottom: -4, left: "50%", transform: "translateX(-50%)" },
  sw: { bottom: -4, left: -4 },
  w: { top: "50%", left: -4, transform: "translateY(-50%)" },
};

function snapValue(val: number, enabled: boolean, gridSize: number): number {
  if (!enabled || gridSize <= 1) return Math.round(val);
  return Math.round(val / gridSize) * gridSize;
}

function normalizeDegrees(deg: number): number {
  return ((Math.round(deg) % 360) + 360) % 360;
}

export const SelectionOverlay: React.FC<SelectionOverlayProps> = ({
  rect,
  rotation = 0,
  locked,
  zoom,
  snapEnabled,
  snapGridSize,
  minHeight = 2,
  onStartTransform,
  onLiveTransform,
  onCommitTransform,
  onLiveRotate,
  onCommitRotate,
}) => {
  const overlayRef = useRef<HTMLDivElement | null>(null);

  const [dragState, setDragState] = useState<{
    mode: "move" | ResizeHandle;
    startClientX: number;
    startClientY: number;
    initialRect: RectBox;
    initialRotation: number;
    latestRect: RectBox;
  } | null>(null);

  const [rotateState, setRotateState] = useState<{
    centerX: number;
    centerY: number;
    startPointerAngle: number;
    initialRotation: number;
    latestRotation: number;
  } | null>(null);

  const callbacksRef = useRef({
    onLiveTransform,
    onCommitTransform,
    onLiveRotate,
    onCommitRotate,
    zoom,
    snapEnabled,
    snapGridSize,
    minHeight,
  });

  useEffect(() => {
    callbacksRef.current = {
      onLiveTransform,
      onCommitTransform,
      onLiveRotate,
      onCommitRotate,
      zoom,
      snapEnabled,
      snapGridSize,
      minHeight,
    };
  }, [
    onLiveTransform,
    onCommitTransform,
    onLiveRotate,
    onCommitRotate,
    zoom,
    snapEnabled,
    snapGridSize,
    minHeight,
  ]);

  // Move / Resize effect
  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const { zoom: z, snapEnabled: snap, snapGridSize: grid, minHeight: minH } =
        callbacksRef.current;
      const dx = (e.clientX - dragState.startClientX) / z;
      const dy = (e.clientY - dragState.startClientY) / z;
      const init = dragState.initialRect;

      let next: RectBox = { ...init };

      if (dragState.mode === "move") {
        next = {
          ...init,
          x: snapValue(init.x + dx, snap, grid),
          y: snapValue(init.y + dy, snap, grid),
        };
      } else {
        const handle = dragState.mode;
        const rad = (dragState.initialRotation * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);

        // Project pointer delta onto element's local rotated axes
        const localDx = dx * cos + dy * sin;
        const localDy = -dx * sin + dy * cos;

        let width = init.width;
        let height = init.height;

        if (handle.includes("e")) {
          width = Math.max(8, snapValue(init.width + localDx, snap, grid));
        }
        if (handle.includes("w")) {
          width = Math.max(8, snapValue(init.width - localDx, snap, grid));
        }
        if (handle.includes("s")) {
          height = Math.max(minH, snapValue(init.height + localDy, snap, grid));
        }
        if (handle.includes("n")) {
          height = Math.max(minH, snapValue(init.height - localDy, snap, grid));
        }

        // Shift key proportional lock on corner handles
        if (e.shiftKey && handle.length === 2 && init.width > 0 && init.height > 0) {
          const ratio = init.width / init.height;
          if (width / height > ratio) {
            width = Math.round(height * ratio);
          } else {
            height = Math.max(minH, Math.round(width / ratio));
          }
        }

        const dLeft = handle.includes("w") ? init.width - width : 0;
        const dRight = handle.includes("e") ? width - init.width : 0;
        const dTop = handle.includes("n") ? init.height - height : 0;
        const dBottom = handle.includes("s") ? height - init.height : 0;

        const localCenterShiftX = (dLeft + dRight) / 2;
        const localCenterShiftY = (dTop + dBottom) / 2;

        const worldCenterShiftX = localCenterShiftX * cos - localCenterShiftY * sin;
        const worldCenterShiftY = localCenterShiftX * sin + localCenterShiftY * cos;

        const cx0 = init.x + init.width / 2;
        const cy0 = init.y + init.height / 2;

        const x =
          dragState.initialRotation === 0
            ? handle.includes("w")
              ? init.x + (init.width - width)
              : init.x
            : Math.round(cx0 + worldCenterShiftX - width / 2);
        const y =
          dragState.initialRotation === 0
            ? handle.includes("n")
              ? init.y + (init.height - height)
              : init.y
            : Math.round(cy0 + worldCenterShiftY - height / 2);

        next = { x, y, width, height };
      }

      dragState.latestRect = next;
      callbacksRef.current.onLiveTransform(next);
    };

    const handlePointerUp = () => {
      useSpiderStore.temporal.getState().resume();
      callbacksRef.current.onCommitTransform(dragState.latestRect);
      setDragState(null);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [dragState]);

  // Rotation drag effect
  useEffect(() => {
    if (!rotateState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const currentPointerAngle =
        Math.atan2(e.clientY - rotateState.centerY, e.clientX - rotateState.centerX) *
        (180 / Math.PI);
      const rawDelta = currentPointerAngle - rotateState.startPointerAngle;
      const wrappedDelta = ((rawDelta + 540) % 360) - 180;
      const rawAngle = rotateState.initialRotation + wrappedDelta;
      const snappedAngle = e.shiftKey
        ? Math.round(rawAngle / 15) * 15
        : rawAngle;
      const nextAngle = normalizeDegrees(snappedAngle);

      rotateState.latestRotation = nextAngle;
      callbacksRef.current.onLiveRotate?.(nextAngle);
    };

    const handlePointerUp = () => {
      useSpiderStore.temporal.getState().resume();
      callbacksRef.current.onCommitRotate?.(rotateState.latestRotation);
      setRotateState(null);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [rotateState]);

  const startDrag = (mode: "move" | ResizeHandle, e: React.PointerEvent) => {
    if (locked || e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    useSpiderStore.temporal.getState().pause();
    onStartTransform?.();
    setDragState({
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      initialRect: { ...rect },
      initialRotation: rotation,
      latestRect: { ...rect },
    });
  };

  const startRotate = (e: React.PointerEvent) => {
    if (locked || e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();

    const box = overlayRef.current?.getBoundingClientRect();
    if (!box) return;

    const centerX = box.left + box.width / 2;
    const centerY = box.top + box.height / 2;
    const startPointerAngle =
      Math.atan2(e.clientY - centerY, e.clientX - centerX) * (180 / Math.PI);

    useSpiderStore.temporal.getState().pause();
    onStartTransform?.();
    setRotateState({
      centerX,
      centerY,
      startPointerAngle,
      initialRotation: rotation,
      latestRotation: rotation,
    });
  };

  const accentColor = locked ? "var(--spider-warning)" : "var(--spider-accent)";
  const handles: ResizeHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

  return (
    <div
      ref={overlayRef}
      data-spider-overlay="true"
      onPointerDown={(e) => startDrag("move", e)}
      style={{
        position: "absolute",
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: Math.max(rect.height, 4),
        border: `2px solid ${accentColor}`,
        transform: rotation !== 0 ? `rotate(${rotation}deg)` : undefined,
        transformOrigin: "center center",
        cursor: locked ? "not-allowed" : "move",
        zIndex: 9999,
        boxSizing: "border-box",
        pointerEvents: "auto",
      }}
    >
      {/* Circular Rotation Handle above top edge */}
      {onLiveRotate && onCommitRotate && (
        <div
          className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none"
          style={{ top: -34 }}
        >
          <button
            type="button"
            onPointerDown={startRotate}
            title={locked ? "Unlock element to rotate" : "Drag to rotate (Hold Shift for 15° steps)"}
            className="w-6 h-6 rounded-full flex items-center justify-center shadow-sm transition-transform hover:scale-110"
            style={{
              backgroundColor: locked
                ? "var(--spider-surface-secondary)"
                : "var(--spider-surface)",
              border: `1.5px solid ${accentColor}`,
              color: accentColor,
              opacity: locked ? 0.55 : 1,
              cursor: locked ? "not-allowed" : rotateState ? "grabbing" : "grab",
              pointerEvents: locked ? "none" : "auto",
            }}
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <div
            style={{
              width: 1.5,
              height: 10,
              backgroundColor: accentColor,
              opacity: locked ? 0.45 : 0.85,
            }}
          />
        </div>
      )}

      {/* Padlock indicator badge when locked */}
      {locked && (
        <div
          className="absolute -top-6 left-0 flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold shadow-sm pointer-events-none"
          style={{
            backgroundColor: "var(--spider-warning)",
            color: "#111827",
          }}
        >
          <Lock className="w-2.5 h-2.5" />
          <span>Locked</span>
        </div>
      )}

      {/* Dimensions pill while dragging/resizing */}
      {dragState && (
        <div
          className="absolute -bottom-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded text-[10px] font-mono whitespace-nowrap pointer-events-none"
          style={{
            backgroundColor: "var(--spider-text)",
            color: "var(--spider-surface)",
          }}
        >
          {Math.round(dragState.latestRect.x)}, {Math.round(dragState.latestRect.y)} ·{" "}
          {Math.round(dragState.latestRect.width)}×{Math.round(dragState.latestRect.height)}
        </div>
      )}

      {/* Angle pill while rotating */}
      {rotateState && (
        <div
          className="absolute -bottom-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded text-[10px] font-mono whitespace-nowrap pointer-events-none"
          style={{
            backgroundColor: "var(--spider-text)",
            color: "var(--spider-surface)",
          }}
        >
          {rotateState.latestRotation}°
        </div>
      )}

      {/* 8 Resize Handles */}
      {handles.map((handle) => (
        <div
          key={handle}
          onPointerDown={(e) => startDrag(handle, e)}
          style={{
            position: "absolute",
            width: 8,
            height: 8,
            borderRadius: 2,
            backgroundColor: locked ? "var(--spider-surface-secondary)" : "#FFFFFF",
            border: `1.5px solid ${accentColor}`,
            opacity: locked ? 0.55 : 1,
            cursor: locked ? "not-allowed" : HANDLE_CURSORS[handle],
            pointerEvents: locked ? "none" : "auto",
            ...HANDLE_POSITIONS[handle],
          }}
        />
      ))}
    </div>
  );
};
