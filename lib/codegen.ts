import * as prettier from "prettier/standalone";
import * as prettierPluginBabel from "prettier/plugins/babel";
import * as prettierPluginEstree from "prettier/plugins/estree";
import * as prettierPluginTypescript from "prettier/plugins/typescript";
import type { CanvasSettings, CodeLanguage, SpiderElement } from "@/types/spider";
import {
  buildBoxShadowCss,
  buildDropFilterCss,
  buildTextShadowCss,
} from "@/lib/effects";

function sanitizeComponentName(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9_$]/g, "");
  if (!cleaned) return "SpiderDesign";
  const first = cleaned[0];
  if (/[0-9]/.test(first)) return `Spider${cleaned}`;
  return first.toUpperCase() + cleaned.slice(1);
}

function escapeJsxText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\{/g, "&#123;")
    .replace(/\}/g, "&#125;");
}

function serializeStyleObject(style: Record<string, string | number | undefined>): string {
  const entries = Object.entries(style).filter(([, v]) => v !== undefined);
  const parts = entries.map(([key, val]) => {
    if (typeof val === "number") {
      return `${key}: ${val}`;
    }
    return `${key}: ${JSON.stringify(val)}`;
  });
  return `{ ${parts.join(", ")} }`;
}

function buildElementJsx(el: SpiderElement): string {
  const baseStyle: Record<string, string | number | undefined> = {
    position: "absolute",
    left: Math.round(el.x),
    top: Math.round(el.y),
    width: Math.round(el.width),
    height: Math.round(el.height),
    zIndex: el.zIndex,
  };

  if (el.opacity < 100) {
    baseStyle.opacity = Number((el.opacity / 100).toFixed(2));
  }

  if (el.rotation !== 0) {
    baseStyle.transform = `rotate(${el.rotation}deg)`;
    baseStyle.transformOrigin = "center center";
  }

  const lockedAttr = el.locked ? ` data-spider-locked="true"` : "";
  const comment = `      {/* ${el.name.replace(/\*\//g, "")} */}`;

  if (el.type === "text") {
    const typo = el.typography;
    const textShadow = buildTextShadowCss(el.effects);
    const boxShadow = buildBoxShadowCss(el.effects);

    if (el.fill && el.fill !== "transparent") {
      baseStyle.backgroundColor = el.fill;
    }
    if (el.borderWidth > 0) {
      baseStyle.border = `${el.borderWidth}px solid ${el.borderColor}`;
    }
    if (el.borderRadius > 0) {
      baseStyle.borderRadius = el.borderRadius;
    }
    if (boxShadow && el.fill !== "transparent") {
      baseStyle.boxShadow = boxShadow;
    }
    if (textShadow) {
      baseStyle.textShadow = textShadow;
    }
    if (typo) {
      baseStyle.color = typo.color;
      baseStyle.fontFamily = typo.fontFamily;
      baseStyle.fontSize = typo.fontSize;
      baseStyle.fontWeight = typo.fontWeight;
      baseStyle.fontStyle = typo.fontStyle;
      if (typo.textDecoration !== "none") {
        baseStyle.textDecoration = typo.textDecoration;
      }
      baseStyle.textAlign = typo.textAlign;
      baseStyle.lineHeight = typo.lineHeight;
    }
    baseStyle.margin = 0;
    baseStyle.whiteSpace = "pre-wrap";
    baseStyle.wordBreak = "break-word";

    const content = escapeJsxText(typo?.text ?? "");
    return `${comment}\n      <div${lockedAttr} style={${serializeStyleObject(baseStyle)}}>\n        ${content}\n      </div>`;
  }

  if (el.type === "line") {
    const boxShadow = buildBoxShadowCss(el.effects);
    baseStyle.height = Math.max(1, el.borderWidth || Math.round(el.height));
    baseStyle.backgroundColor = el.fill !== "transparent" ? el.fill : el.borderColor;
    baseStyle.borderRadius = el.borderRadius;
    if (boxShadow) {
      baseStyle.boxShadow = boxShadow;
    }
    return `${comment}\n      <div${lockedAttr} style={${serializeStyleObject(baseStyle)}} />`;
  }

  if (el.type === "image" && el.asset) {
    const filter = buildDropFilterCss(el.effects);
    if (el.fill && el.fill !== "transparent") {
      baseStyle.backgroundColor = el.fill;
    }
    if (el.borderWidth > 0) {
      baseStyle.border = `${el.borderWidth}px solid ${el.borderColor}`;
    }
    if (el.borderRadius > 0) {
      baseStyle.borderRadius = el.borderRadius;
    }
    if (filter) {
      baseStyle.filter = filter;
    }
    baseStyle.objectFit = "contain";
    baseStyle.display = "block";
    return `${comment}\n      <img${lockedAttr} src=${JSON.stringify(
      el.asset.src
    )} alt=${JSON.stringify(el.name)} style={${serializeStyleObject(baseStyle)}} />`;
  }

  // rectangle or ellipse
  const boxShadow = buildBoxShadowCss(el.effects);
  if (el.fill && el.fill !== "transparent") {
    baseStyle.backgroundColor = el.fill;
  } else {
    baseStyle.backgroundColor = "transparent";
  }
  if (el.borderWidth > 0) {
    baseStyle.border = `${el.borderWidth}px solid ${el.borderColor}`;
  }
  baseStyle.borderRadius = el.type === "ellipse" ? "9999px" : el.borderRadius;
  if (boxShadow) {
    baseStyle.boxShadow = boxShadow;
  }

  return `${comment}\n      <div${lockedAttr} style={${serializeStyleObject(baseStyle)}} />`;
}

export function generateReactCodeSync(
  elements: SpiderElement[],
  canvas: CanvasSettings,
  language: CodeLanguage
): string {
  const componentName = sanitizeComponentName(canvas.componentName);
  const visibleSorted = [...elements]
    .filter((el) => el.visible)
    .sort((a, b) => a.zIndex - b.zIndex);

  const childrenCode =
    visibleSorted.length > 0
      ? visibleSorted.map(buildElementJsx).join("\n")
      : `      {/* Add elements from the Workstation dock */}`;

  const containerStyle = `{
        position: "relative",
        width: ${Math.round(canvas.width)},
        height: ${Math.round(canvas.height)},
        backgroundColor: ${JSON.stringify(canvas.backgroundColor)},
        overflow: "hidden",
        ...style,
      }`;

  if (language === "tsx") {
    return `import React from "react";

export interface ${componentName}Props {
  className?: string;
  style?: React.CSSProperties;
}

export const ${componentName}: React.FC<${componentName}Props> = ({
  className,
  style,
}) => {
  return (
    <div
      className={className}
      style={${containerStyle}}
    >
${childrenCode}
    </div>
  );
};

export default ${componentName};
`;
  }

  return `import React from "react";

export default function ${componentName}({ className, style }) {
  return (
    <div
      className={className}
      style={${containerStyle}}
    >
${childrenCode}
    </div>
  );
}
`;
}

export async function formatCodeWithPrettier(
  code: string,
  language: CodeLanguage
): Promise<string> {
  try {
    const parser = language === "tsx" ? "typescript" : "babel";
    const plugins =
      language === "tsx"
        ? [prettierPluginTypescript, prettierPluginEstree]
        : [prettierPluginBabel, prettierPluginEstree];

    return await prettier.format(code, {
      parser,
      plugins: plugins as unknown as Parameters<typeof prettier.format>[1] extends infer O
        ? O extends { plugins?: infer P }
          ? P
          : never
        : never,
      semi: true,
      singleQuote: false,
      tabWidth: 2,
      printWidth: 90,
      trailingComma: "es5",
    });
  } catch {
    return code;
  }
}

export async function generateFormattedReactCode(
  elements: SpiderElement[],
  canvas: CanvasSettings,
  language: CodeLanguage
): Promise<string> {
  const raw = generateReactCodeSync(elements, canvas, language);
  return formatCodeWithPrettier(raw, language);
}

