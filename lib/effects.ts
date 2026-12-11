import type {
  CanvasSettings,
  ElementEffects,
  ElementType,
  GlowEffect,
  ShadowEffect,
  SpiderElement,
} from "@/types/spider";

export const DEFAULT_CANVAS: CanvasSettings = {
  width: 960,
  height: 640,
  backgroundColor: "#FFFFFF",
  componentName: "SpiderDesign",
};

export const FONT_FAMILIES = [
  { label: "Inter / Sans", value: "Inter, system-ui, -apple-system, sans-serif" },
  { label: "Geist Sans", value: "var(--font-geist-sans), system-ui, sans-serif" },
  { label: "Geist Mono", value: "var(--font-geist-mono), ui-monospace, monospace" },
  { label: "Georgia Serif", value: "Georgia, Cambria, serif" },
  { label: "Playfair / Display", value: "'Playfair Display', Georgia, serif" },
  { label: "Space Mono", value: "'Space Mono', ui-monospace, monospace" },
  { label: "System UI", value: "system-ui, -apple-system, sans-serif" },
];

export function hexToRgba(hex: string, alpha: number): string {
  const clamped = Math.max(0, Math.min(1, alpha));
  const cleaned = hex.replace("#", "").trim();

  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${Number(clamped.toFixed(2))})`;
  }

  if (cleaned.length === 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${Number(clamped.toFixed(2))})`;
  }

  return `rgba(79, 70, 229, ${Number(clamped.toFixed(2))})`;
}

export function cssColorToHex(color: string | undefined, fallback = "#000000"): string {
  if (!color) return fallback;
  const trimmed = color.trim();
  if (trimmed === "transparent" || trimmed === "rgba(0, 0, 0, 0)") {
    return "transparent";
  }
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const match = trimmed.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (match) {
    const toHex = (n: string) =>
      Math.max(0, Math.min(255, Number(n)))
        .toString(16)
        .padStart(2, "0")
        .toUpperCase();
    return `#${toHex(match[1])}${toHex(match[2])}${toHex(match[3])}`;
  }
  return fallback;
}

export function createDefaultEffects(): ElementEffects {
  return {
    glow: {
      enabled: false,
      magnitude: 60,
      blur: 24,
      spread: 4,
      color: "#6366F1",
    },
    shadow: {
      enabled: false,
      magnitude: 25,
      offsetX: 0,
      offsetY: 8,
      blur: 24,
      spread: 0,
      color: "#0F172A",
    },
  };
}

export function buildGlowShadowPart(glow: GlowEffect): string | null {
  if (!glow.enabled || glow.magnitude <= 0) return null;
  const alpha = (glow.magnitude / 100) * 0.9;
  const scaledBlur = Math.round(glow.blur * (0.4 + (glow.magnitude / 100) * 0.8));
  const scaledSpread = Math.round(glow.spread * (glow.magnitude / 100));
  return `0px 0px ${scaledBlur}px ${scaledSpread}px ${hexToRgba(glow.color, alpha)}`;
}

export function buildDropShadowPart(shadow: ShadowEffect): string | null {
  if (!shadow.enabled || shadow.magnitude <= 0) return null;
  const alpha = (shadow.magnitude / 100) * 0.75;
  return `${shadow.offsetX}px ${shadow.offsetY}px ${shadow.blur}px ${shadow.spread}px ${hexToRgba(
    shadow.color,
    alpha
  )}`;
}

export function buildBoxShadowCss(effects: ElementEffects): string | undefined {
  const parts: string[] = [];
  const shadowPart = buildDropShadowPart(effects.shadow);
  const glowPart = buildGlowShadowPart(effects.glow);
  if (shadowPart) parts.push(shadowPart);
  if (glowPart) parts.push(glowPart);
  return parts.length > 0 ? parts.join(", ") : undefined;
}

export function buildTextShadowCss(effects: ElementEffects): string | undefined {
  const parts: string[] = [];
  if (effects.shadow.enabled && effects.shadow.magnitude > 0) {
    const alpha = (effects.shadow.magnitude / 100) * 0.75;
    parts.push(
      `${effects.shadow.offsetX}px ${effects.shadow.offsetY}px ${effects.shadow.blur}px ${hexToRgba(
        effects.shadow.color,
        alpha
      )}`
    );
  }
  if (effects.glow.enabled && effects.glow.magnitude > 0) {
    const alpha = (effects.glow.magnitude / 100) * 0.95;
    const blur = Math.round(effects.glow.blur * (0.4 + (effects.glow.magnitude / 100) * 0.8));
    parts.push(`0px 0px ${blur}px ${hexToRgba(effects.glow.color, alpha)}`);
  }
  return parts.length > 0 ? parts.join(", ") : undefined;
}

export function buildDropFilterCss(effects: ElementEffects): string | undefined {
  const filters: string[] = [];
  if (effects.shadow.enabled && effects.shadow.magnitude > 0) {
    const alpha = (effects.shadow.magnitude / 100) * 0.75;
    filters.push(
      `drop-shadow(${effects.shadow.offsetX}px ${effects.shadow.offsetY}px ${Math.max(
        1,
        Math.round(effects.shadow.blur * 0.6)
      )}px ${hexToRgba(effects.shadow.color, alpha)})`
    );
  }
  if (effects.glow.enabled && effects.glow.magnitude > 0) {
    const alpha = (effects.glow.magnitude / 100) * 0.9;
    const blur = Math.max(1, Math.round(effects.glow.blur * 0.5));
    filters.push(`drop-shadow(0px 0px ${blur}px ${hexToRgba(effects.glow.color, alpha)})`);
  }
  return filters.length > 0 ? filters.join(" ") : undefined;
}

export function generateElementId(prefix = "el"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultElement(
  type: ElementType,
  index: number,
  options?: {
    x?: number;
    y?: number;
    asset?: SpiderElement["asset"];
    width?: number;
    height?: number;
  }
): SpiderElement {
  const id = generateElementId(type);
  const zIndex = index + 1;
  const baseOffset = (index % 6) * 18;
  const defaultX = options?.x ?? 120 + baseOffset;
  const defaultY = options?.y ?? 100 + baseOffset;

  switch (type) {
    case "text":
      return {
        id,
        name: `Text ${zIndex}`,
        type: "text",
        x: defaultX,
        y: defaultY,
        width: 260,
        height: 54,
        zIndex,
        locked: false,
        visible: true,
        fill: "transparent",
        borderColor: "#4F46E5",
        borderWidth: 0,
        borderRadius: 0,
        opacity: 100,
        rotation: 0,
        typography: {
          text: "Design with Spider",
          fontFamily: FONT_FAMILIES[0].value,
          fontSize: 28,
          fontWeight: "bold",
          fontStyle: "normal",
          textDecoration: "none",
          textAlign: "left",
          lineHeight: 1.25,
          color: "#111827",
        },
        effects: createDefaultEffects(),
      };
    case "rectangle":
      return {
        id,
        name: `Rectangle ${zIndex}`,
        type: "rectangle",
        x: defaultX,
        y: defaultY,
        width: 220,
        height: 140,
        zIndex,
        locked: false,
        visible: true,
        fill: "#4F46E5",
        borderColor: "#312E81",
        borderWidth: 0,
        borderRadius: 12,
        opacity: 100,
        rotation: 0,
        effects: createDefaultEffects(),
      };
    case "ellipse":
      return {
        id,
        name: `Ellipse ${zIndex}`,
        type: "ellipse",
        x: defaultX,
        y: defaultY,
        width: 160,
        height: 160,
        zIndex,
        locked: false,
        visible: true,
        fill: "#6366F1",
        borderColor: "#4338CA",
        borderWidth: 0,
        borderRadius: 9999,
        opacity: 100,
        rotation: 0,
        effects: createDefaultEffects(),
      };
    case "line":
      return {
        id,
        name: `Line ${zIndex}`,
        type: "line",
        x: defaultX,
        y: defaultY,
        width: 240,
        height: 4,
        zIndex,
        locked: false,
        visible: true,
        fill: "#111827",
        borderColor: "#111827",
        borderWidth: 3,
        borderRadius: 9999,
        opacity: 100,
        rotation: 0,
        effects: createDefaultEffects(),
      };
    case "image":
      return {
        id,
        name: options?.asset?.fileName ?? `Asset ${zIndex}`,
        type: "image",
        x: defaultX,
        y: defaultY,
        width: options?.width ?? 220,
        height: options?.height ?? 180,
        zIndex,
        locked: false,
        visible: true,
        fill: "transparent",
        borderColor: "#E2E5E9",
        borderWidth: 0,
        borderRadius: 8,
        opacity: 100,
        rotation: 0,
        asset: options?.asset,
        effects: createDefaultEffects(),
      };
  }
}

export function createStarterElements(): SpiderElement[] {
  const card = createDefaultElement("rectangle", 0, { x: 160, y: 120 });
  card.name = "Hero Card";
  card.width = 640;
  card.height = 380;
  card.fill = "#F8F9FA";
  card.borderColor = "#E2E5E9";
  card.borderWidth = 1;
  card.borderRadius = 16;
  card.effects.shadow = {
    enabled: true,
    magnitude: 14,
    offsetX: 0,
    offsetY: 12,
    blur: 32,
    spread: -4,
    color: "#0F172A",
  };

  const badge = createDefaultElement("ellipse", 1, { x: 204, y: 164 });
  badge.name = "Accent Orb";
  badge.width = 48;
  badge.height = 48;
  badge.fill = "#4F46E5";
  badge.effects.glow = {
    enabled: true,
    magnitude: 55,
    blur: 24,
    spread: 2,
    color: "#6366F1",
  };

  const title = createDefaultElement("text", 2, { x: 204, y: 232 });
  title.name = "Headline";
  title.width = 540;
  title.height = 56;
  if (title.typography) {
    title.typography.text = "Visual Design Meets Clean JSX";
    title.typography.fontSize = 32;
    title.typography.color = "#111827";
  }

  const subtitle = createDefaultElement("text", 3, { x: 204, y: 292 });
  subtitle.name = "Subtitle";
  subtitle.width = 520;
  subtitle.height = 60;
  if (subtitle.typography) {
    subtitle.typography.text =
      "Drag, resize, style effects, or open the Codespace drawer to inspect and edit live React code.";
    subtitle.typography.fontSize = 16;
    subtitle.typography.fontWeight = "normal";
    subtitle.typography.lineHeight = 1.5;
    subtitle.typography.color = "#6B7280";
  }

  const divider = createDefaultElement("line", 4, { x: 204, y: 374 });
  divider.name = "Divider";
  divider.width = 540;
  divider.height = 2;
  divider.fill = "#E2E5E9";
  divider.borderColor = "#E2E5E9";
  divider.borderWidth = 2;

  const cta = createDefaultElement("rectangle", 5, { x: 204, y: 406 });
  cta.name = "Primary Button";
  cta.width = 168;
  cta.height = 46;
  cta.fill = "#4F46E5";
  cta.borderRadius = 10;

  const ctaLabel = createDefaultElement("text", 6, { x: 204, y: 416 });
  ctaLabel.name = "Button Label";
  ctaLabel.width = 168;
  ctaLabel.height = 28;
  if (ctaLabel.typography) {
    ctaLabel.typography.text = "Launch Studio";
    ctaLabel.typography.fontSize = 14;
    ctaLabel.typography.fontWeight = "bold";
    ctaLabel.typography.textAlign = "center";
    ctaLabel.typography.color = "#FFFFFF";
  }

  return [card, badge, title, subtitle, divider, cta, ctaLabel];
}

