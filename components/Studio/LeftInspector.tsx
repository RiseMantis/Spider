"use client";

import React from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Bold,
  Circle,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Italic,
  Layers,
  Lock,
  Minus,
  Sparkles,
  Square,
  Trash2,
  Type,
  Underline,
  Unlock,
} from "lucide-react";
import { useSpiderStore } from "@/store/useSpiderStore";
import {
  buildBoxShadowCss,
  createDefaultEffects,
  cssColorToHex,
  FONT_FAMILIES,
} from "@/lib/effects";
import type { ElementEffects, ElementType } from "@/types/spider";

function ElementTypeIcon({ type }: { type: ElementType }) {
  switch (type) {
    case "text":
      return <Type className="w-3.5 h-3.5" />;
    case "rectangle":
      return <Square className="w-3.5 h-3.5" />;
    case "ellipse":
      return <Circle className="w-3.5 h-3.5" />;
    case "line":
      return <Minus className="w-3.5 h-3.5" />;
    case "image":
      return <ImageIcon className="w-3.5 h-3.5" />;
  }
}

interface ColorRowProps {
  label: string;
  value: string;
  allowTransparent?: boolean;
  onChange: (val: string) => void;
}

const ColorRow: React.FC<ColorRowProps> = ({
  label,
  value,
  allowTransparent = false,
  onChange,
}) => {
  const isTransparent = value === "transparent";
  const pickerColor = isTransparent ? "#FFFFFF" : cssColorToHex(value, "#4F46E5");

  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs shrink-0" style={{ color: "var(--spider-text-muted)" }}>
        {label}
      </span>
      <div className="flex items-center gap-1.5">
        <label
          className="w-6 h-6 rounded cursor-pointer shrink-0 overflow-hidden relative"
          style={{
            border: "1px solid var(--spider-border)",
            backgroundColor: isTransparent ? "var(--spider-surface-secondary)" : pickerColor,
          }}
          title="Pick color"
        >
          <input
            type="color"
            value={pickerColor}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
          />
        </label>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-20 px-1.5 py-1 text-[11px] font-mono rounded outline-none"
          style={{
            backgroundColor: "var(--spider-surface-secondary)",
            border: "1px solid var(--spider-border)",
            color: "var(--spider-text)",
          }}
        />
        {allowTransparent && (
          <button
            type="button"
            onClick={() => onChange(isTransparent ? "#4F46E5" : "transparent")}
            className="px-1.5 py-1 text-[10px] rounded cursor-pointer"
            style={{
              backgroundColor: isTransparent
                ? "var(--spider-accent)"
                : "var(--spider-surface-secondary)",
              color: isTransparent ? "#FFFFFF" : "var(--spider-text-muted)",
              border: "1px solid var(--spider-border)",
            }}
            title="Toggle transparent fill"
          >
            None
          </button>
        )}
      </div>
    </div>
  );
};

interface NumberFieldProps {
  label: string;
  value: number;
  disabled?: boolean;
  min?: number;
  max?: number;
  step?: number;
  onChange: (val: number) => void;
}

const NumberField: React.FC<NumberFieldProps> = ({
  label,
  value,
  disabled,
  min,
  max,
  step = 1,
  onChange,
}) => (
  <label className="flex items-center gap-1.5">
    <span
      className="text-[11px] font-medium w-4 shrink-0"
      style={{ color: "var(--spider-text-muted)" }}
    >
      {label}
    </span>
    <input
      type="number"
      value={Number.isFinite(value) ? Math.round(value * 100) / 100 : 0}
      disabled={disabled}
      min={min}
      max={max}
      step={step}
      onChange={(e) => {
        const parsed = Number(e.target.value);
        if (!Number.isNaN(parsed)) onChange(parsed);
      }}
      className="w-full px-2 py-1 text-xs font-mono rounded outline-none disabled:opacity-50"
      style={{
        backgroundColor: "var(--spider-surface-secondary)",
        border: "1px solid var(--spider-border)",
        color: "var(--spider-text)",
      }}
    />
  </label>
);

export const LeftInspector: React.FC = () => {
  const isInspectorOpen = useSpiderStore((s) => s.isInspectorOpen);
  const workspaceMode = useSpiderStore((s) => s.workspaceMode);
  const elements = useSpiderStore((s) => s.elements);
  const selectedElementId = useSpiderStore((s) => s.selectedElementId);
  const canvas = useSpiderStore((s) => s.canvas);

  const importedSnapshots = useSpiderStore((s) => s.importedSnapshots);
  const importedOrder = useSpiderStore((s) => s.importedOrder);
  const selectedImportedId = useSpiderStore((s) => s.selectedImportedId);

  const selectElement = useSpiderStore((s) => s.selectElement);
  const updateElement = useSpiderStore((s) => s.updateElement);
  const updateElementFields = useSpiderStore((s) => s.updateElementFields);
  const deleteElement = useSpiderStore((s) => s.deleteElement);
  const duplicateElement = useSpiderStore((s) => s.duplicateElement);
  const toggleElementLock = useSpiderStore((s) => s.toggleElementLock);
  const toggleElementVisibility = useSpiderStore((s) => s.toggleElementVisibility);
  const reorderElement = useSpiderStore((s) => s.reorderElement);
  const updateCanvas = useSpiderStore((s) => s.updateCanvas);

  const selectImportedElement = useSpiderStore((s) => s.selectImportedElement);
  const patchImportedElementInAst = useSpiderStore((s) => s.patchImportedElementInAst);
  const deleteImportedElementInAst = useSpiderStore((s) => s.deleteImportedElementInAst);

  // Local effect controls state for imported element editing
  const [importedEffects, setImportedEffects] = React.useState<ElementEffects>(() =>
    createDefaultEffects()
  );

  if (!isInspectorOpen) return null;

  const selectedElement =
    workspaceMode === "canvas"
      ? elements.find((el) => el.id === selectedElementId) ?? null
      : null;

  const selectedImported =
    workspaceMode === "imported" && selectedImportedId
      ? importedSnapshots[selectedImportedId] ?? null
      : null;

  const sortedLayers = [...elements].sort((a, b) => b.zIndex - a.zIndex);

  return (
    <aside
      className="w-[292px] shrink-0 h-full flex flex-col select-none overflow-hidden z-20"
      style={{
        backgroundColor: "var(--spider-surface)",
        borderRight: "1px solid var(--spider-border)",
        color: "var(--spider-text)",
      }}
    >
      {/* Selected Canvas Element Inspector */}
      {selectedElement && (
        <div className="flex-1 overflow-y-auto spider-scroll p-3 space-y-4">
          {/* Header */}
          <div
            className="pb-3 flex items-center justify-between gap-2"
            style={{ borderBottom: "1px solid var(--spider-border)" }}
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span
                className="p-1.5 rounded"
                style={{
                  backgroundColor: "var(--spider-surface-secondary)",
                  color: "var(--spider-accent)",
                }}
              >
                <ElementTypeIcon type={selectedElement.type} />
              </span>
              <input
                type="text"
                value={selectedElement.name}
                onChange={(e) =>
                  updateElementFields(selectedElement.id, { name: e.target.value })
                }
                className="text-xs font-semibold bg-transparent outline-none truncate w-full px-1 py-0.5 rounded focus:ring-1"
                style={{ color: "var(--spider-text)" }}
              />
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => duplicateElement(selectedElement.id)}
                title="Duplicate Element"
                className="p-1.5 rounded hover:opacity-80 cursor-pointer"
                style={{
                  backgroundColor: "var(--spider-surface-secondary)",
                  color: "var(--spider-text-muted)",
                }}
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => deleteElement(selectedElement.id)}
                title="Delete Element"
                className="p-1.5 rounded hover:opacity-80 cursor-pointer"
                style={{
                  backgroundColor: "var(--spider-surface-secondary)",
                  color: "var(--spider-danger)",
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Layout & Lock */}
          <section
            className="space-y-2.5 pb-3"
            style={{ borderBottom: "1px solid var(--spider-border)" }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--spider-text-muted)" }}>
                Layout & Lock
              </h3>
              <button
                type="button"
                onClick={() => toggleElementLock(selectedElement.id)}
                className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer"
                style={{
                  backgroundColor: selectedElement.locked
                    ? "var(--spider-warning)"
                    : "var(--spider-surface-secondary)",
                  color: selectedElement.locked ? "#111827" : "var(--spider-text-muted)",
                  border: "1px solid var(--spider-border)",
                }}
              >
                {selectedElement.locked ? (
                  <>
                    <Lock className="w-3 h-3" />
                    Locked
                  </>
                ) : (
                  <>
                    <Unlock className="w-3 h-3" />
                    Unlocked
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="X"
                value={selectedElement.x}
                disabled={selectedElement.locked}
                onChange={(v) => updateElementFields(selectedElement.id, { x: v })}
              />
              <NumberField
                label="Y"
                value={selectedElement.y}
                disabled={selectedElement.locked}
                onChange={(v) => updateElementFields(selectedElement.id, { y: v })}
              />
              <NumberField
                label="W"
                value={selectedElement.width}
                disabled={selectedElement.locked}
                min={4}
                onChange={(v) =>
                  updateElementFields(selectedElement.id, { width: Math.max(4, v) })
                }
              />
              <NumberField
                label="H"
                value={selectedElement.height}
                disabled={selectedElement.locked}
                min={1}
                onChange={(v) =>
                  updateElementFields(selectedElement.id, { height: Math.max(1, v) })
                }
              />
            </div>

            <div className="grid grid-cols-2 gap-2 items-center">
              <NumberField
                label="R°"
                value={selectedElement.rotation}
                disabled={selectedElement.locked}
                min={-360}
                max={360}
                onChange={(v) => updateElementFields(selectedElement.id, { rotation: v })}
              />
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px]" style={{ color: "var(--spider-text-muted)" }}>
                  z-index: <strong style={{ color: "var(--spider-text)" }}>{selectedElement.zIndex}</strong>
                </span>
              </div>
            </div>

            {/* Layer Order Buttons */}
            <div className="grid grid-cols-4 gap-1 pt-0.5">
              {(
                [
                  ["front", "Bring to Front", ArrowUpToLine],
                  ["forward", "Bring Forward", ArrowUp],
                  ["backward", "Send Backward", ArrowDown],
                  ["back", "Send to Back", ArrowDownToLine],
                ] as const
              ).map(([action, label, Icon]) => (
                <button
                  key={action}
                  type="button"
                  title={label}
                  onClick={() => reorderElement(selectedElement.id, action)}
                  className="py-1.5 rounded flex items-center justify-center cursor-pointer hover:opacity-80"
                  style={{
                    backgroundColor: "var(--spider-surface-secondary)",
                    border: "1px solid var(--spider-border)",
                    color: "var(--spider-text)",
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>
          </section>

          {/* Appearance */}
          <section
            className="space-y-2.5 pb-3"
            style={{ borderBottom: "1px solid var(--spider-border)" }}
          >
            <h3 className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--spider-text-muted)" }}>
              Appearance
            </h3>

            <ColorRow
              label="Fill"
              value={selectedElement.fill}
              allowTransparent
              onChange={(val) => updateElementFields(selectedElement.id, { fill: val })}
            />

            <ColorRow
              label="Border"
              value={selectedElement.borderColor}
              onChange={(val) =>
                updateElementFields(selectedElement.id, { borderColor: val })
              }
            />

            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="Bpx"
                value={selectedElement.borderWidth}
                min={0}
                max={64}
                onChange={(v) =>
                  updateElementFields(selectedElement.id, {
                    borderWidth: Math.max(0, v),
                  })
                }
              />
              {selectedElement.type !== "ellipse" && (
                <NumberField
                  label="Rad"
                  value={selectedElement.borderRadius}
                  min={0}
                  max={500}
                  onChange={(v) =>
                    updateElementFields(selectedElement.id, {
                      borderRadius: Math.max(0, v),
                    })
                  }
                />
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: "var(--spider-text-muted)" }}>Opacity</span>
                <span className="font-mono text-[11px]">{selectedElement.opacity}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={selectedElement.opacity}
                onChange={(e) =>
                  updateElementFields(selectedElement.id, {
                    opacity: Number(e.target.value),
                  })
                }
                className="w-full accent-indigo-600 cursor-pointer"
              />
            </div>
          </section>

          {/* Contextual Typography (Text only) */}
          {selectedElement.type === "text" && selectedElement.typography && (
            <section
              className="space-y-2.5 pb-3"
              style={{ borderBottom: "1px solid var(--spider-border)" }}
            >
              <h3 className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--spider-text-muted)" }}>
                Typography
              </h3>

              <textarea
                rows={2}
                value={selectedElement.typography.text}
                onChange={(e) =>
                  updateElement(selectedElement.id, (el) => {
                    if (el.typography) el.typography.text = e.target.value;
                  })
                }
                className="w-full px-2 py-1.5 text-xs rounded outline-none resize-y"
                style={{
                  backgroundColor: "var(--spider-surface-secondary)",
                  border: "1px solid var(--spider-border)",
                  color: "var(--spider-text)",
                }}
              />

              <select
                value={selectedElement.typography.fontFamily}
                onChange={(e) =>
                  updateElement(selectedElement.id, (el) => {
                    if (el.typography) el.typography.fontFamily = e.target.value;
                  })
                }
                className="w-full px-2 py-1.5 text-xs rounded outline-none cursor-pointer"
                style={{
                  backgroundColor: "var(--spider-surface-secondary)",
                  border: "1px solid var(--spider-border)",
                  color: "var(--spider-text)",
                }}
              >
                {FONT_FAMILIES.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <NumberField
                  label="Sz"
                  value={selectedElement.typography.fontSize}
                  min={8}
                  max={200}
                  onChange={(v) =>
                    updateElement(selectedElement.id, (el) => {
                      if (el.typography) el.typography.fontSize = Math.max(8, v);
                    })
                  }
                />
                <NumberField
                  label="LH"
                  value={selectedElement.typography.lineHeight}
                  min={0.8}
                  max={3}
                  step={0.05}
                  onChange={(v) =>
                    updateElement(selectedElement.id, (el) => {
                      if (el.typography) el.typography.lineHeight = Math.max(0.8, v);
                    })
                  }
                />
              </div>

              <div className="flex items-center justify-between gap-1">
                {/* Bold / Italic / Underline */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    title="Bold"
                    onClick={() =>
                      updateElement(selectedElement.id, (el) => {
                        if (el.typography) {
                          el.typography.fontWeight =
                            el.typography.fontWeight === "bold" ? "normal" : "bold";
                        }
                      })
                    }
                    className="p-1.5 rounded cursor-pointer"
                    style={{
                      backgroundColor:
                        selectedElement.typography.fontWeight === "bold"
                          ? "var(--spider-accent)"
                          : "var(--spider-surface-secondary)",
                      color:
                        selectedElement.typography.fontWeight === "bold"
                          ? "#FFFFFF"
                          : "var(--spider-text)",
                      border: "1px solid var(--spider-border)",
                    }}
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Italic"
                    onClick={() =>
                      updateElement(selectedElement.id, (el) => {
                        if (el.typography) {
                          el.typography.fontStyle =
                            el.typography.fontStyle === "italic" ? "normal" : "italic";
                        }
                      })
                    }
                    className="p-1.5 rounded cursor-pointer"
                    style={{
                      backgroundColor:
                        selectedElement.typography.fontStyle === "italic"
                          ? "var(--spider-accent)"
                          : "var(--spider-surface-secondary)",
                      color:
                        selectedElement.typography.fontStyle === "italic"
                          ? "#FFFFFF"
                          : "var(--spider-text)",
                      border: "1px solid var(--spider-border)",
                    }}
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Underline"
                    onClick={() =>
                      updateElement(selectedElement.id, (el) => {
                        if (el.typography) {
                          el.typography.textDecoration =
                            el.typography.textDecoration === "underline"
                              ? "none"
                              : "underline";
                        }
                      })
                    }
                    className="p-1.5 rounded cursor-pointer"
                    style={{
                      backgroundColor:
                        selectedElement.typography.textDecoration === "underline"
                          ? "var(--spider-accent)"
                          : "var(--spider-surface-secondary)",
                      color:
                        selectedElement.typography.textDecoration === "underline"
                          ? "#FFFFFF"
                          : "var(--spider-text)",
                      border: "1px solid var(--spider-border)",
                    }}
                  >
                    <Underline className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Alignment */}
                <div className="flex items-center gap-1">
                  {(
                    [
                      ["left", AlignLeft],
                      ["center", AlignCenter],
                      ["right", AlignRight],
                    ] as const
                  ).map(([align, Icon]) => (
                    <button
                      key={align}
                      type="button"
                      title={`Align ${align}`}
                      onClick={() =>
                        updateElement(selectedElement.id, (el) => {
                          if (el.typography) el.typography.textAlign = align;
                        })
                      }
                      className="p-1.5 rounded cursor-pointer"
                      style={{
                        backgroundColor:
                          selectedElement.typography?.textAlign === align
                            ? "var(--spider-accent)"
                            : "var(--spider-surface-secondary)",
                        color:
                          selectedElement.typography?.textAlign === align
                            ? "#FFFFFF"
                            : "var(--spider-text)",
                        border: "1px solid var(--spider-border)",
                      }}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  ))}
                </div>
              </div>

              <ColorRow
                label="Text Color"
                value={selectedElement.typography.color}
                onChange={(val) =>
                  updateElement(selectedElement.id, (el) => {
                    if (el.typography) el.typography.color = val;
                  })
                }
              />
            </section>
          )}

          {/* Effects: Glow & Drop Shadow */}
          <section className="space-y-3">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--spider-accent)" }} />
              <h3 className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--spider-text-muted)" }}>
                Effects (CSS)
              </h3>
            </div>

            {/* Glow */}
            <div
              className="p-2.5 rounded-md space-y-2"
              style={{
                backgroundColor: "var(--spider-surface-secondary)",
                border: "1px solid var(--spider-border)",
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">Glow</span>
                <input
                  type="checkbox"
                  checked={selectedElement.effects.glow.enabled}
                  onChange={(e) =>
                    updateElement(selectedElement.id, (el) => {
                      el.effects.glow.enabled = e.target.checked;
                    })
                  }
                  className="accent-indigo-600 cursor-pointer"
                />
              </div>
              {selectedElement.effects.glow.enabled && (
                <div className="space-y-2 pt-1">
                  <ColorRow
                    label="Color"
                    value={selectedElement.effects.glow.color}
                    onChange={(val) =>
                      updateElement(selectedElement.id, (el) => {
                        el.effects.glow.color = val;
                      })
                    }
                  />
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span style={{ color: "var(--spider-text-muted)" }}>Intensity</span>
                      <span className="font-mono">{selectedElement.effects.glow.magnitude}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={selectedElement.effects.glow.magnitude}
                      onChange={(e) =>
                        updateElement(selectedElement.id, (el) => {
                          el.effects.glow.magnitude = Number(e.target.value);
                        })
                      }
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <NumberField
                      label="Blr"
                      value={selectedElement.effects.glow.blur}
                      min={0}
                      max={160}
                      onChange={(v) =>
                        updateElement(selectedElement.id, (el) => {
                          el.effects.glow.blur = Math.max(0, v);
                        })
                      }
                    />
                    <NumberField
                      label="Spr"
                      value={selectedElement.effects.glow.spread}
                      min={-20}
                      max={80}
                      onChange={(v) =>
                        updateElement(selectedElement.id, (el) => {
                          el.effects.glow.spread = v;
                        })
                      }
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Drop Shadow */}
            <div
              className="p-2.5 rounded-md space-y-2"
              style={{
                backgroundColor: "var(--spider-surface-secondary)",
                border: "1px solid var(--spider-border)",
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">Drop Shadow</span>
                <input
                  type="checkbox"
                  checked={selectedElement.effects.shadow.enabled}
                  onChange={(e) =>
                    updateElement(selectedElement.id, (el) => {
                      el.effects.shadow.enabled = e.target.checked;
                    })
                  }
                  className="accent-indigo-600 cursor-pointer"
                />
              </div>
              {selectedElement.effects.shadow.enabled && (
                <div className="space-y-2 pt-1">
                  <ColorRow
                    label="Color"
                    value={selectedElement.effects.shadow.color}
                    onChange={(val) =>
                      updateElement(selectedElement.id, (el) => {
                        el.effects.shadow.color = val;
                      })
                    }
                  />
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span style={{ color: "var(--spider-text-muted)" }}>Magnitude</span>
                      <span className="font-mono">{selectedElement.effects.shadow.magnitude}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={selectedElement.effects.shadow.magnitude}
                      onChange={(e) =>
                        updateElement(selectedElement.id, (el) => {
                          el.effects.shadow.magnitude = Number(e.target.value);
                        })
                      }
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <NumberField
                      label="X"
                      value={selectedElement.effects.shadow.offsetX}
                      min={-100}
                      max={100}
                      onChange={(v) =>
                        updateElement(selectedElement.id, (el) => {
                          el.effects.shadow.offsetX = v;
                        })
                      }
                    />
                    <NumberField
                      label="Y"
                      value={selectedElement.effects.shadow.offsetY}
                      min={-100}
                      max={100}
                      onChange={(v) =>
                        updateElement(selectedElement.id, (el) => {
                          el.effects.shadow.offsetY = v;
                        })
                      }
                    />
                    <NumberField
                      label="Blr"
                      value={selectedElement.effects.shadow.blur}
                      min={0}
                      max={160}
                      onChange={(v) =>
                        updateElement(selectedElement.id, (el) => {
                          el.effects.shadow.blur = Math.max(0, v);
                        })
                      }
                    />
                    <NumberField
                      label="Spr"
                      value={selectedElement.effects.shadow.spread}
                      min={-40}
                      max={80}
                      onChange={(v) =>
                        updateElement(selectedElement.id, (el) => {
                          el.effects.shadow.spread = v;
                        })
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Selected Imported AST Element Inspector */}
      {!selectedElement && selectedImported && (
        <div className="flex-1 overflow-y-auto spider-scroll p-3 space-y-4">
          <div
            className="pb-3 flex items-center justify-between gap-2"
            style={{ borderBottom: "1px solid var(--spider-border)" }}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold"
                  style={{
                    backgroundColor: "var(--spider-accent)",
                    color: "#FFFFFF",
                  }}
                >
                  &lt;{selectedImported.tagName}&gt;
                </span>
                <span className="text-[11px] font-mono" style={{ color: "var(--spider-text-muted)" }}>
                  {selectedImported.spiderId}
                </span>
              </div>
              {selectedImported.textPreview && (
                <p className="text-xs truncate mt-1" style={{ color: "var(--spider-text-muted)" }}>
                  {selectedImported.textPreview}
                </p>
              )}
            </div>
            {selectedImported.spiderId !== "sp-1" && (
              <button
                type="button"
                onClick={() => deleteImportedElementInAst(selectedImported.spiderId)}
                title="Remove node from JSX/TSX"
                className="p-1.5 rounded cursor-pointer"
                style={{
                  backgroundColor: "var(--spider-surface-secondary)",
                  color: "var(--spider-danger)",
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* AST Layout & Lock */}
          <section
            className="space-y-2.5 pb-3"
            style={{ borderBottom: "1px solid var(--spider-border)" }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--spider-text-muted)" }}>
                AST Layout & Lock
              </h3>
              <button
                type="button"
                onClick={() =>
                  patchImportedElementInAst(selectedImported.spiderId, {
                    locked: !selectedImported.locked,
                  })
                }
                className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer"
                style={{
                  backgroundColor: selectedImported.locked
                    ? "var(--spider-warning)"
                    : "var(--spider-surface-secondary)",
                  color: selectedImported.locked ? "#111827" : "var(--spider-text-muted)",
                  border: "1px solid var(--spider-border)",
                }}
              >
                {selectedImported.locked ? (
                  <>
                    <Lock className="w-3 h-3" />
                    Locked
                  </>
                ) : (
                  <>
                    <Unlock className="w-3 h-3" />
                    Unlocked
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="X"
                value={selectedImported.x}
                disabled={selectedImported.locked}
                onChange={(v) =>
                  patchImportedElementInAst(selectedImported.spiderId, {
                    position: "absolute",
                    left: v,
                  })
                }
              />
              <NumberField
                label="Y"
                value={selectedImported.y}
                disabled={selectedImported.locked}
                onChange={(v) =>
                  patchImportedElementInAst(selectedImported.spiderId, {
                    position: "absolute",
                    top: v,
                  })
                }
              />
              <NumberField
                label="W"
                value={selectedImported.width}
                disabled={selectedImported.locked}
                min={4}
                onChange={(v) =>
                  patchImportedElementInAst(selectedImported.spiderId, {
                    width: Math.max(4, v),
                  })
                }
              />
              <NumberField
                label="H"
                value={selectedImported.height}
                disabled={selectedImported.locked}
                min={4}
                onChange={(v) =>
                  patchImportedElementInAst(selectedImported.spiderId, {
                    height: Math.max(4, v),
                  })
                }
              />
            </div>

            <div className="grid grid-cols-2 gap-2 items-center">
              <NumberField
                label="R°"
                value={selectedImported.rotation}
                disabled={selectedImported.locked}
                min={-360}
                max={360}
                onChange={(v) =>
                  patchImportedElementInAst(selectedImported.spiderId, {
                    transform: `rotate(${v}deg)`,
                    transformOrigin: "center center",
                  })
                }
              />
              <NumberField
                label="Z"
                value={selectedImported.styles.zIndex}
                onChange={(v) =>
                  patchImportedElementInAst(selectedImported.spiderId, { zIndex: v })
                }
              />
            </div>

            <div className="flex items-center justify-end gap-1">
              <button
                type="button"
                title="Bring Forward"
                onClick={() =>
                  patchImportedElementInAst(selectedImported.spiderId, {
                    zIndex: (selectedImported.styles.zIndex || 0) + 1,
                  })
                }
                className="p-1.5 rounded cursor-pointer"
                style={{
                  backgroundColor: "var(--spider-surface-secondary)",
                  border: "1px solid var(--spider-border)",
                }}
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Send Backward"
                onClick={() =>
                  patchImportedElementInAst(selectedImported.spiderId, {
                    zIndex: Math.max(0, (selectedImported.styles.zIndex || 0) - 1),
                  })
                }
                className="p-1.5 rounded cursor-pointer"
                style={{
                  backgroundColor: "var(--spider-surface-secondary)",
                  border: "1px solid var(--spider-border)",
                }}
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>

          {/* AST Appearance */}
          <section
            className="space-y-2.5 pb-3"
            style={{ borderBottom: "1px solid var(--spider-border)" }}
          >
            <h3 className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--spider-text-muted)" }}>
              AST Appearance
            </h3>
            <ColorRow
              label="Fill"
              value={cssColorToHex(selectedImported.styles.backgroundColor, "transparent")}
              allowTransparent
              onChange={(val) =>
                patchImportedElementInAst(selectedImported.spiderId, {
                  backgroundColor: val,
                })
              }
            />
            <ColorRow
              label="Text"
              value={cssColorToHex(selectedImported.styles.color, "#111827")}
              onChange={(val) =>
                patchImportedElementInAst(selectedImported.spiderId, { color: val })
              }
            />
            <ColorRow
              label="Border"
              value={cssColorToHex(selectedImported.styles.borderColor, "#E2E5E9")}
              onChange={(val) =>
                patchImportedElementInAst(selectedImported.spiderId, {
                  border: `${Math.max(1, selectedImported.styles.borderWidth || 1)}px solid ${val}`,
                })
              }
            />
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span style={{ color: "var(--spider-text-muted)" }}>Opacity</span>
                <span className="font-mono text-[11px]">
                  {selectedImported.styles.opacity}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={selectedImported.styles.opacity}
                onChange={(e) =>
                  patchImportedElementInAst(selectedImported.spiderId, {
                    opacity: Number((Number(e.target.value) / 100).toFixed(2)),
                  })
                }
                className="w-full accent-indigo-600 cursor-pointer"
              />
            </div>
          </section>

          {/* AST Effects */}
          <section className="space-y-2.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--spider-text-muted)" }}>
              Effects (Write to AST)
            </h3>
            <div
              className="p-2.5 rounded-md space-y-2"
              style={{
                backgroundColor: "var(--spider-surface-secondary)",
                border: "1px solid var(--spider-border)",
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">Glow Magnitude</span>
                <span className="text-[11px] font-mono">
                  {importedEffects.glow.enabled ? `${importedEffects.glow.magnitude}%` : "Off"}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={importedEffects.glow.enabled ? importedEffects.glow.magnitude : 0}
                onChange={(e) => {
                  const mag = Number(e.target.value);
                  const next: ElementEffects = {
                    ...importedEffects,
                    glow: { ...importedEffects.glow, enabled: mag > 0, magnitude: mag },
                  };
                  setImportedEffects(next);
                  patchImportedElementInAst(selectedImported.spiderId, {
                    boxShadow: buildBoxShadowCss(next) ?? "none",
                  });
                }}
                className="w-full accent-indigo-600 cursor-pointer"
              />

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-medium">Shadow Magnitude</span>
                <span className="text-[11px] font-mono">
                  {importedEffects.shadow.enabled
                    ? `${importedEffects.shadow.magnitude}%`
                    : "Off"}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={importedEffects.shadow.enabled ? importedEffects.shadow.magnitude : 0}
                onChange={(e) => {
                  const mag = Number(e.target.value);
                  const next: ElementEffects = {
                    ...importedEffects,
                    shadow: { ...importedEffects.shadow, enabled: mag > 0, magnitude: mag },
                  };
                  setImportedEffects(next);
                  patchImportedElementInAst(selectedImported.spiderId, {
                    boxShadow: buildBoxShadowCss(next) ?? "none",
                  });
                }}
                className="w-full accent-indigo-600 cursor-pointer"
              />
            </div>
          </section>
        </div>
      )}

      {/* Nothing Selected: Artboard Settings + Layers List */}
      {!selectedElement && !selectedImported && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Artboard Settings */}
          <div
            className="p-3 space-y-3 shrink-0"
            style={{ borderBottom: "1px solid var(--spider-border)" }}
          >
            <h3 className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--spider-text-muted)" }}>
              Artboard Settings
            </h3>

            <label className="block space-y-1">
              <span className="text-[11px]" style={{ color: "var(--spider-text-muted)" }}>
                Component Name
              </span>
              <input
                type="text"
                value={canvas.componentName}
                onChange={(e) => updateCanvas({ componentName: e.target.value })}
                className="w-full px-2 py-1 text-xs font-mono rounded outline-none"
                style={{
                  backgroundColor: "var(--spider-surface-secondary)",
                  border: "1px solid var(--spider-border)",
                  color: "var(--spider-text)",
                }}
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="W"
                value={canvas.width}
                min={200}
                max={3200}
                onChange={(v) => updateCanvas({ width: Math.max(200, v) })}
              />
              <NumberField
                label="H"
                value={canvas.height}
                min={200}
                max={3200}
                onChange={(v) => updateCanvas({ height: Math.max(200, v) })}
              />
            </div>

            <div className="flex items-center gap-1.5">
              {[
                { label: "960×640", w: 960, h: 640 },
                { label: "1280×720", w: 1280, h: 720 },
                { label: "390×844", w: 390, h: 844 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => updateCanvas({ width: preset.w, height: preset.h })}
                  className="flex-1 py-1 text-[10px] font-mono rounded cursor-pointer"
                  style={{
                    backgroundColor: "var(--spider-surface-secondary)",
                    border: "1px solid var(--spider-border)",
                    color: "var(--spider-text-muted)",
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <ColorRow
              label="Canvas Fill"
              value={canvas.backgroundColor}
              onChange={(val) => updateCanvas({ backgroundColor: val })}
            />
          </div>

          {/* Layers List */}
          <div className="flex-1 flex flex-col overflow-hidden p-3">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" style={{ color: "var(--spider-text-muted)" }} />
                <h3 className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--spider-text-muted)" }}>
                  Layers
                </h3>
              </div>
              <span className="text-[11px] font-mono" style={{ color: "var(--spider-text-muted)" }}>
                {workspaceMode === "canvas" ? sortedLayers.length : importedOrder.length}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto spider-scroll space-y-1 pr-0.5">
              {workspaceMode === "canvas" ? (
                sortedLayers.length === 0 ? (
                  <p className="text-xs py-6 text-center" style={{ color: "var(--spider-text-muted)" }}>
                    Artboard is empty. Add elements from the bottom dock.
                  </p>
                ) : (
                  sortedLayers.map((el) => (
                    <div
                      key={el.id}
                      onClick={() => selectElement(el.id)}
                      className="group flex items-center justify-between gap-2 px-2 py-1.5 rounded-md cursor-pointer transition-colors"
                      style={{
                        backgroundColor: "var(--spider-surface-secondary)",
                        border: "1px solid var(--spider-border)",
                      }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span style={{ color: "var(--spider-accent)" }}>
                          <ElementTypeIcon type={el.type} />
                        </span>
                        <span className="text-xs truncate">{el.name}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleElementLock(el.id);
                          }}
                          title={el.locked ? "Unlock" : "Lock"}
                          className="p-1 rounded cursor-pointer"
                          style={{
                            color: el.locked
                              ? "var(--spider-warning)"
                              : "var(--spider-text-muted)",
                          }}
                        >
                          {el.locked ? (
                            <Lock className="w-3 h-3" />
                          ) : (
                            <Unlock className="w-3 h-3 opacity-50 group-hover:opacity-100" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleElementVisibility(el.id);
                          }}
                          title={el.visible ? "Hide" : "Show"}
                          className="p-1 rounded cursor-pointer"
                          style={{ color: "var(--spider-text-muted)" }}
                        >
                          {el.visible ? (
                            <Eye className="w-3 h-3 opacity-60 group-hover:opacity-100" />
                          ) : (
                            <EyeOff className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </div>
                  ))
                )
              ) : importedOrder.length === 0 ? (
                <p className="text-xs py-6 text-center" style={{ color: "var(--spider-text-muted)" }}>
                  No rendered AST nodes detected yet.
                </p>
              ) : (
                importedOrder.map((spiderId) => {
                  const snap = importedSnapshots[spiderId];
                  if (!snap) return null;
                  return (
                    <div
                      key={spiderId}
                      onClick={() => selectImportedElement(spiderId)}
                      className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-md cursor-pointer"
                      style={{
                        backgroundColor: "var(--spider-surface-secondary)",
                        border: "1px solid var(--spider-border)",
                      }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="text-[10px] font-mono px-1 rounded"
                          style={{
                            backgroundColor: "var(--spider-surface)",
                            border: "1px solid var(--spider-border)",
                            color: "var(--spider-accent)",
                          }}
                        >
                          {snap.tagName}
                        </span>
                        <span className="text-xs truncate">
                          {snap.textPreview || spiderId}
                        </span>
                      </div>
                      {snap.locked && (
                        <Lock
                          className="w-3 h-3 shrink-0"
                          style={{ color: "var(--spider-warning)" }}
                        />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};

