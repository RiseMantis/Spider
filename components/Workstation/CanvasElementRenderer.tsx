"use client";

import React, { useState } from "react";
import { Lock } from "lucide-react";
import type { SpiderElement } from "@/types/spider";
import {
  buildBoxShadowCss,
  buildDropFilterCss,
  buildTextShadowCss,
} from "@/lib/effects";

interface CanvasElementRendererProps {
  element: SpiderElement;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onChangeText: (id: string, text: string) => void;
}

export const CanvasElementRenderer: React.FC<CanvasElementRendererProps> = ({
  element,
  isSelected,
  onSelect,
  onChangeText,
}) => {
  const [isEditingText, setIsEditingText] = useState(false);

  if (!element.visible) return null;

  const boxShadow = buildBoxShadowCss(element.effects);
  const textShadow = buildTextShadowCss(element.effects);
  const filter = buildDropFilterCss(element.effects);

  const commonStyle: React.CSSProperties = {
    position: "absolute",
    left: element.x,
    top: element.y,
    width: element.width,
    height: element.type === "line" ? Math.max(1, element.borderWidth || element.height) : element.height,
    zIndex: element.zIndex,
    opacity: element.opacity / 100,
    transform: element.rotation !== 0 ? `rotate(${element.rotation}deg)` : undefined,
    transformOrigin: "center center",
    boxSizing: "border-box",
    userSelect: isEditingText ? "text" : "none",
    cursor: element.locked ? "default" : "pointer",
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (isEditingText) return;
    e.stopPropagation();
    onSelect(element.id);
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onDoubleClick={(e) => {
        if (element.type === "text" && !element.locked) {
          e.stopPropagation();
          setIsEditingText(true);
        }
      }}
      style={commonStyle}
    >
      {/* Subtle lock badge on canvas for locked unselected elements */}
      {element.locked && !isSelected && (
        <div
          className="absolute -top-2 -right-2 w-4 h-4 rounded-full flex items-center justify-center pointer-events-none shadow-xs"
          style={{
            backgroundColor: "var(--spider-warning)",
            color: "#111827",
          }}
        >
          <Lock className="w-2.5 h-2.5" />
        </div>
      )}

      {element.type === "rectangle" && (
        <div
          style={{
            width: "100%",
            height: "100%",
            backgroundColor: element.fill,
            border:
              element.borderWidth > 0
                ? `${element.borderWidth}px solid ${element.borderColor}`
                : undefined,
            borderRadius: element.borderRadius,
            boxShadow,
          }}
        />
      )}

      {element.type === "ellipse" && (
        <div
          style={{
            width: "100%",
            height: "100%",
            backgroundColor: element.fill,
            border:
              element.borderWidth > 0
                ? `${element.borderWidth}px solid ${element.borderColor}`
                : undefined,
            borderRadius: "9999px",
            boxShadow,
          }}
        />
      )}

      {element.type === "line" && (
        <div
          style={{
            width: "100%",
            height: Math.max(1, element.borderWidth || element.height),
            backgroundColor:
              element.fill !== "transparent" ? element.fill : element.borderColor,
            borderRadius: element.borderRadius,
            boxShadow,
          }}
        />
      )}

      {element.type === "image" && element.asset && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={element.asset.src}
          alt={element.name}
          draggable={false}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
            display: "block",
            backgroundColor:
              element.fill !== "transparent" ? element.fill : undefined,
            border:
              element.borderWidth > 0
                ? `${element.borderWidth}px solid ${element.borderColor}`
                : undefined,
            borderRadius: element.borderRadius,
            filter,
          }}
        />
      )}

      {element.type === "text" && element.typography && (
        isEditingText ? (
          <textarea
            autoFocus
            value={element.typography.text}
            onChange={(e) => onChangeText(element.id, e.target.value)}
            onBlur={() => setIsEditingText(false)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setIsEditingText(false);
              }
            }}
            style={{
              width: "100%",
              height: "100%",
              resize: "none",
              outline: "none",
              background:
                element.fill !== "transparent" ? element.fill : "transparent",
              border:
                element.borderWidth > 0
                  ? `${element.borderWidth}px solid ${element.borderColor}`
                  : "none",
              borderRadius: element.borderRadius,
              color: element.typography.color,
              fontFamily: element.typography.fontFamily,
              fontSize: element.typography.fontSize,
              fontWeight: element.typography.fontWeight,
              fontStyle: element.typography.fontStyle,
              textDecoration: element.typography.textDecoration,
              textAlign: element.typography.textAlign,
              lineHeight: element.typography.lineHeight,
              padding: 0,
              margin: 0,
            }}
          />
        ) : (
          <div
            style={{
              width: "100%",
              height: "100%",
              backgroundColor:
                element.fill !== "transparent" ? element.fill : undefined,
              border:
                element.borderWidth > 0
                  ? `${element.borderWidth}px solid ${element.borderColor}`
                  : undefined,
              borderRadius: element.borderRadius,
              boxShadow:
                element.fill !== "transparent" ? boxShadow : undefined,
              textShadow,
              color: element.typography.color,
              fontFamily: element.typography.fontFamily,
              fontSize: element.typography.fontSize,
              fontWeight: element.typography.fontWeight,
              fontStyle: element.typography.fontStyle,
              textDecoration: element.typography.textDecoration,
              textAlign: element.typography.textAlign,
              lineHeight: element.typography.lineHeight,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {element.typography.text}
          </div>
        )
      )}
    </div>
  );
};

