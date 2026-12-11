import { parse as babelParse } from "@babel/parser";
import traverseModule from "@babel/traverse";
import generateModule from "@babel/generator";
import * as t from "@babel/types";
import * as recast from "recast";
import * as BabelStandalone from "@babel/standalone";
import type { CodeLanguage, ImportedAstNodeMeta, SpiderElement } from "@/types/spider";
import { buildBoxShadowCss } from "@/lib/effects";

// Handle ESM/CJS interop safely for Babel 8 packages
const traverseAst: typeof traverseModule =
  typeof traverseModule === "function"
    ? traverseModule
    : (traverseModule as unknown as { default: typeof traverseModule }).default;

const generateAst: typeof generateModule =
  typeof generateModule === "function"
    ? generateModule
    : (generateModule as unknown as { default: typeof generateModule }).default;

export interface AstElementPatch {
  position?: string;
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  zIndex?: number;
  backgroundColor?: string;
  color?: string;
  border?: string;
  borderRadius?: number | string;
  opacity?: number;
  boxShadow?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string;
  fontStyle?: string;
  textDecoration?: string;
  textAlign?: string;
  transform?: string;
  transformOrigin?: string;
  locked?: boolean;
}

export interface InstrumentationResult {
  ok: boolean;
  instrumentedCode: string;
  transpiledCode: string;
  nodes: ImportedAstNodeMeta[];
  entryExportName: string | null;
  error: string | null;
}

function getJsxTagName(nameNode: t.JSXOpeningElement["name"]): string {
  if (t.isJSXIdentifier(nameNode)) {
    return nameNode.name;
  }
  if (t.isJSXMemberExpression(nameNode)) {
    return `${getJsxTagName(nameNode.object)}.${nameNode.property.name}`;
  }
  if (t.isJSXNamespacedName(nameNode)) {
    return `${nameNode.namespace.name}:${nameNode.name.name}`;
  }
  return "div";
}

function isFragmentTag(tagName: string): boolean {
  return tagName === "Fragment" || tagName === "React.Fragment";
}

export function parseCodeToBabelAst(code: string, withTokens = false): t.File {
  return babelParse(code, {
    sourceType: "module",
    plugins: ["jsx", "typescript", "decorators"],
    tokens: withTokens,
    errorRecovery: false,
  });
}

function normalizeBareJsxIfNeeded(code: string): string {
  const trimmed = code.trim();
  if (!trimmed) {
    return `import React from "react";\nexport default function EmptyPreview() {\n  return <div style={{ position: "relative", width: 960, height: 640 }} />;\n}\n`;
  }

  // If code parses as module normally, inspect if it's just a bare JSXExpressionStatement
  try {
    const ast = parseCodeToBabelAst(trimmed, false);
    if (
      ast.program.body.length === 1 &&
      t.isExpressionStatement(ast.program.body[0]) &&
      (t.isJSXElement(ast.program.body[0].expression) ||
        t.isJSXFragment(ast.program.body[0].expression))
    ) {
      return `import React from "react";\nexport default function SpiderSnippet() {\n  return (\n    ${trimmed}\n  );\n}\n`;
    }
  } catch {
    // Let normal parser report exact syntax error later
  }
  return code;
}

function findEntryComponentName(ast: t.File): {
  hasDefaultExport: boolean;
  fallbackName: string | null;
} {
  let hasDefaultExport = false;
  let fallbackName: string | null = null;

  for (const stmt of ast.program.body) {
    if (t.isExportDefaultDeclaration(stmt)) {
      hasDefaultExport = true;
    } else if (t.isExportNamedDeclaration(stmt) && stmt.declaration) {
      if (t.isFunctionDeclaration(stmt.declaration) && stmt.declaration.id) {
        if (!fallbackName && /^[A-Z]/.test(stmt.declaration.id.name)) {
          fallbackName = stmt.declaration.id.name;
        }
      } else if (t.isVariableDeclaration(stmt.declaration)) {
        for (const decl of stmt.declaration.declarations) {
          if (t.isIdentifier(decl.id) && /^[A-Z]/.test(decl.id.name) && !fallbackName) {
            fallbackName = decl.id.name;
          }
        }
      }
    } else if (t.isFunctionDeclaration(stmt) && stmt.id) {
      if (!fallbackName && /^[A-Z]/.test(stmt.id.name)) {
        fallbackName = stmt.id.name;
      }
    } else if (t.isVariableDeclaration(stmt)) {
      for (const decl of stmt.declarations) {
        if (t.isIdentifier(decl.id) && /^[A-Z]/.test(decl.id.name) && !fallbackName) {
          fallbackName = decl.id.name;
        }
      }
    }
  }

  return { hasDefaultExport, fallbackName };
}

export function instrumentAndTranspileCode(code: string): InstrumentationResult {
  try {
    const normalized = normalizeBareJsxIfNeeded(code);
    const ast = parseCodeToBabelAst(normalized, false);
    const nodes: ImportedAstNodeMeta[] = [];
    let counter = 0;

    traverseAst(ast, {
      JSXOpeningElement(path) {
        const tagName = getJsxTagName(path.node.name);
        if (isFragmentTag(tagName)) return;

        counter += 1;
        const spiderId = `sp-${counter}`;

        // Check existing data-spider-locked attribute
        let locked = false;
        path.node.attributes = path.node.attributes.filter((attr) => {
          if (t.isJSXAttribute(attr) && t.isJSXIdentifier(attr.name)) {
            if (attr.name.name === "data-spider-id") {
              return false;
            }
            if (attr.name.name === "data-spider-locked") {
              if (
                attr.value === null ||
                (t.isStringLiteral(attr.value) && attr.value.value === "true") ||
                (t.isJSXExpressionContainer(attr.value) &&
                  t.isBooleanLiteral(attr.value.expression) &&
                  attr.value.expression.value === true)
              ) {
                locked = true;
              }
            }
          }
          return true;
        });

        path.node.attributes.push(
          t.jsxAttribute(t.jsxIdentifier("data-spider-id"), t.stringLiteral(spiderId))
        );

        nodes.push({
          spiderId,
          tagName,
          locked,
        });
      },
    });

    const { hasDefaultExport, fallbackName } = findEntryComponentName(ast);
    if (!hasDefaultExport && fallbackName) {
      ast.program.body.push(
        t.exportDefaultDeclaration(t.identifier(fallbackName))
      );
    }

    const generated = generateAst(ast, { comments: true }, normalized);
    const instrumentedCode = generated.code;

    const transpiled = BabelStandalone.transform(instrumentedCode, {
      presets: [
        ["react", { runtime: "classic" }],
        "typescript",
        [
          "env",
          {
            targets: { browsers: ["last 2 chrome versions"] },
            modules: "commonjs",
          },
        ],
      ],
      filename: "SpiderPreview.tsx",
    });

    return {
      ok: true,
      instrumentedCode,
      transpiledCode: transpiled?.code ?? "",
      nodes,
      entryExportName: fallbackName,
      error: null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to parse JSX/TSX code.";
    return {
      ok: false,
      instrumentedCode: "",
      transpiledCode: "",
      nodes: [],
      entryExportName: null,
      error: message,
    };
  }
}

function makeAstStyleValue(val: string | number): t.Expression {
  if (typeof val === "number") {
    if (val < 0) {
      return t.unaryExpression("-", t.numericLiteral(Math.abs(val)));
    }
    return t.numericLiteral(val);
  }
  return t.stringLiteral(val);
}

function applyPatchToOpeningElement(
  openingEl: t.JSXOpeningElement,
  patch: AstElementPatch
): void {
  // Handle data-spider-locked
  if (typeof patch.locked === "boolean") {
    openingEl.attributes = openingEl.attributes.filter(
      (attr) =>
        !(
          t.isJSXAttribute(attr) &&
          t.isJSXIdentifier(attr.name) &&
          attr.name.name === "data-spider-locked"
        )
    );
    if (patch.locked) {
      openingEl.attributes.push(
        t.jsxAttribute(t.jsxIdentifier("data-spider-locked"), t.stringLiteral("true"))
      );
    }
  }

  const styleEntries: Array<[string, string | number]> = [];
  if (patch.position !== undefined) styleEntries.push(["position", patch.position]);
  if (patch.left !== undefined) styleEntries.push(["left", Math.round(patch.left)]);
  if (patch.top !== undefined) styleEntries.push(["top", Math.round(patch.top)]);
  if (patch.width !== undefined) styleEntries.push(["width", Math.round(patch.width)]);
  if (patch.height !== undefined) styleEntries.push(["height", Math.round(patch.height)]);
  if (patch.zIndex !== undefined) styleEntries.push(["zIndex", Math.round(patch.zIndex)]);
  if (patch.backgroundColor !== undefined)
    styleEntries.push(["backgroundColor", patch.backgroundColor]);
  if (patch.color !== undefined) styleEntries.push(["color", patch.color]);
  if (patch.border !== undefined) styleEntries.push(["border", patch.border]);
  if (patch.borderRadius !== undefined)
    styleEntries.push(["borderRadius", patch.borderRadius]);
  if (patch.opacity !== undefined) styleEntries.push(["opacity", patch.opacity]);
  if (patch.boxShadow !== undefined) styleEntries.push(["boxShadow", patch.boxShadow]);
  if (patch.fontSize !== undefined) styleEntries.push(["fontSize", patch.fontSize]);
  if (patch.fontFamily !== undefined) styleEntries.push(["fontFamily", patch.fontFamily]);
  if (patch.fontWeight !== undefined) styleEntries.push(["fontWeight", patch.fontWeight]);
  if (patch.fontStyle !== undefined) styleEntries.push(["fontStyle", patch.fontStyle]);
  if (patch.textDecoration !== undefined)
    styleEntries.push(["textDecoration", patch.textDecoration]);
  if (patch.textAlign !== undefined)
    styleEntries.push(["textAlign", patch.textAlign]);
  if (patch.transform !== undefined)
    styleEntries.push(["transform", patch.transform]);
  if (patch.transformOrigin !== undefined)
    styleEntries.push(["transformOrigin", patch.transformOrigin]);

  if (styleEntries.length === 0) return;

  let styleAttr = openingEl.attributes.find(
    (attr): attr is t.JSXAttribute =>
      t.isJSXAttribute(attr) &&
      t.isJSXIdentifier(attr.name) &&
      attr.name.name === "style"
  );

  if (!styleAttr) {
    const objExpr = t.objectExpression(
      styleEntries.map(([k, v]) =>
        t.objectProperty(t.identifier(k), makeAstStyleValue(v))
      )
    );
    styleAttr = t.jsxAttribute(
      t.jsxIdentifier("style"),
      t.jsxExpressionContainer(objExpr)
    );
    openingEl.attributes.push(styleAttr);
    return;
  }

  if (
    t.isJSXExpressionContainer(styleAttr.value) &&
    t.isObjectExpression(styleAttr.value.expression)
  ) {
    const objExpr = styleAttr.value.expression;
    for (const [key, value] of styleEntries) {
      const existingProp = objExpr.properties.find(
        (prop): prop is t.ObjectProperty =>
          t.isObjectProperty(prop) &&
          !prop.computed &&
          ((t.isIdentifier(prop.key) && prop.key.name === key) ||
            (t.isStringLiteral(prop.key) && prop.key.value === key))
      );

      if (existingProp) {
        existingProp.value = makeAstStyleValue(value);
      } else {
        objExpr.properties.push(
          t.objectProperty(t.identifier(key), makeAstStyleValue(value))
        );
      }
    }
  } else if (t.isJSXExpressionContainer(styleAttr.value)) {
    const existingExpr = styleAttr.value.expression;
    if (t.isExpression(existingExpr)) {
      styleAttr.value.expression = t.objectExpression([
        t.spreadElement(existingExpr),
        ...styleEntries.map(([k, v]) =>
          t.objectProperty(t.identifier(k), makeAstStyleValue(v))
        ),
      ]);
    }
  }
}

export function updateElementInAst(
  code: string,
  spiderId: string,
  patch: AstElementPatch
): { ok: boolean; code: string; error?: string } {
  const targetIndex = Number(spiderId.replace("sp-", ""));
  if (!Number.isFinite(targetIndex) || targetIndex < 1) {
    return { ok: false, code, error: "Invalid element identifier." };
  }

  try {
    // Try recast first to preserve user comments & formatting
    const ast = recast.parse(code, {
      parser: {
        parse: (source: string) => parseCodeToBabelAst(source, true),
      },
    }) as unknown as t.File;

    let counter = 0;
    let updated = false;

    traverseAst(ast, {
      JSXOpeningElement(path) {
        const tagName = getJsxTagName(path.node.name);
        if (isFragmentTag(tagName)) return;
        counter += 1;
        if (counter === targetIndex) {
          applyPatchToOpeningElement(path.node, patch);
          updated = true;
          path.stop();
        }
      },
    });

    if (!updated) {
      return { ok: false, code, error: `Element ${spiderId} not found in AST.` };
    }

    const printed = recast.print(ast as unknown as recast.types.ASTNode).code;
    return { ok: true, code: printed };
  } catch {
    // Fallback to Babel parser + generator
    try {
      const ast = parseCodeToBabelAst(code, false);
      let counter = 0;
      let updated = false;

      traverseAst(ast, {
        JSXOpeningElement(path) {
          const tagName = getJsxTagName(path.node.name);
          if (isFragmentTag(tagName)) return;
          counter += 1;
          if (counter === targetIndex) {
            applyPatchToOpeningElement(path.node, patch);
            updated = true;
            path.stop();
          }
        },
      });

      if (!updated) {
        return { ok: false, code, error: `Element ${spiderId} not found in AST.` };
      }

      const generated = generateAst(ast, { comments: true }, code);
      return { ok: true, code: generated.code };
    } catch (err) {
      return {
        ok: false,
        code,
        error: err instanceof Error ? err.message : "Failed to update AST.",
      };
    }
  }
}

export function deleteElementInAst(
  code: string,
  spiderId: string
): { ok: boolean; code: string; error?: string } {
  const targetIndex = Number(spiderId.replace("sp-", ""));
  if (!Number.isFinite(targetIndex) || targetIndex <= 1) {
    return { ok: false, code, error: "Cannot delete the root element." };
  }

  try {
    const ast = parseCodeToBabelAst(code, false);
    let counter = 0;
    let removed = false;

    traverseAst(ast, {
      JSXOpeningElement(path) {
        const tagName = getJsxTagName(path.node.name);
        if (isFragmentTag(tagName)) return;
        counter += 1;
        if (counter === targetIndex) {
          const jsxElementPath = path.parentPath;
          if (jsxElementPath && t.isJSXElement(jsxElementPath.node)) {
            jsxElementPath.remove();
            removed = true;
          }
          path.stop();
        }
      },
    });

    if (!removed) {
      return { ok: false, code, error: "Element not found." };
    }

    const generated = generateAst(ast, { comments: true }, code);
    return { ok: true, code: generated.code };
  } catch (err) {
    return {
      ok: false,
      code,
      error: err instanceof Error ? err.message : "Failed to delete element in AST.",
    };
  }
}

export function insertElementIntoAst(
  code: string,
  element: SpiderElement
): { ok: boolean; code: string; error?: string } {
  try {
    const ast = parseCodeToBabelAst(code, false);
    let inserted = false;

    const styleProps: t.ObjectProperty[] = [
      t.objectProperty(t.identifier("position"), t.stringLiteral("absolute")),
      t.objectProperty(t.identifier("left"), t.numericLiteral(Math.round(element.x))),
      t.objectProperty(t.identifier("top"), t.numericLiteral(Math.round(element.y))),
      t.objectProperty(t.identifier("width"), t.numericLiteral(Math.round(element.width))),
      t.objectProperty(
        t.identifier("height"),
        t.numericLiteral(Math.round(element.height))
      ),
      t.objectProperty(t.identifier("zIndex"), t.numericLiteral(element.zIndex)),
    ];

    if (element.fill && element.fill !== "transparent") {
      styleProps.push(
        t.objectProperty(t.identifier("backgroundColor"), t.stringLiteral(element.fill))
      );
    }
    if (element.borderWidth > 0) {
      styleProps.push(
        t.objectProperty(
          t.identifier("border"),
          t.stringLiteral(`${element.borderWidth}px solid ${element.borderColor}`)
        )
      );
    }
    if (element.type === "ellipse") {
      styleProps.push(
        t.objectProperty(t.identifier("borderRadius"), t.stringLiteral("9999px"))
      );
    } else if (element.borderRadius > 0) {
      styleProps.push(
        t.objectProperty(
          t.identifier("borderRadius"),
          t.numericLiteral(element.borderRadius)
        )
      );
    }
    const shadow = buildBoxShadowCss(element.effects);
    if (shadow) {
      styleProps.push(
        t.objectProperty(t.identifier("boxShadow"), t.stringLiteral(shadow))
      );
    }

    let newJsxNode: t.JSXElement;
    if (element.type === "image" && element.asset) {
      newJsxNode = t.jsxElement(
        t.jsxOpeningElement(
          t.jsxIdentifier("img"),
          [
            t.jsxAttribute(t.jsxIdentifier("src"), t.stringLiteral(element.asset.src)),
            t.jsxAttribute(t.jsxIdentifier("alt"), t.stringLiteral(element.name)),
            t.jsxAttribute(
              t.jsxIdentifier("style"),
              t.jsxExpressionContainer(t.objectExpression(styleProps))
            ),
          ],
          true
        ),
        null,
        []
      );
    } else if (element.type === "text" && element.typography) {
      styleProps.push(
        t.objectProperty(
          t.identifier("color"),
          t.stringLiteral(element.typography.color)
        ),
        t.objectProperty(
          t.identifier("fontSize"),
          t.numericLiteral(element.typography.fontSize)
        ),
        t.objectProperty(
          t.identifier("fontWeight"),
          t.stringLiteral(element.typography.fontWeight)
        )
      );
      newJsxNode = t.jsxElement(
        t.jsxOpeningElement(
          t.jsxIdentifier("div"),
          [
            t.jsxAttribute(
              t.jsxIdentifier("style"),
              t.jsxExpressionContainer(t.objectExpression(styleProps))
            ),
          ],
          false
        ),
        t.jsxClosingElement(t.jsxIdentifier("div")),
        [t.jsxText(element.typography.text)]
      );
    } else {
      newJsxNode = t.jsxElement(
        t.jsxOpeningElement(
          t.jsxIdentifier("div"),
          [
            t.jsxAttribute(
              t.jsxIdentifier("style"),
              t.jsxExpressionContainer(t.objectExpression(styleProps))
            ),
          ],
          true
        ),
        null,
        []
      );
    }

    traverseAst(ast, {
      JSXElement(path) {
        const tagName = getJsxTagName(path.node.openingElement.name);
        if (isFragmentTag(tagName)) return;
        // Convert self-closing root container into open/close element if needed
        if (path.node.openingElement.selfClosing) {
          path.node.openingElement.selfClosing = false;
          path.node.closingElement = t.jsxClosingElement(path.node.openingElement.name);
        }
        path.node.children.push(t.jsxText("\n      "), newJsxNode, t.jsxText("\n    "));
        inserted = true;
        path.stop();
      },
    });

    if (!inserted) {
      return { ok: false, code, error: "Could not find a root JSX container to insert into." };
    }

    const generated = generateAst(ast, { comments: true }, code);
    return { ok: true, code: generated.code };
  } catch (err) {
    return {
      ok: false,
      code,
      error: err instanceof Error ? err.message : "Failed to insert element into AST.",
    };
  }
}

export function detectLanguageFromCodeOrName(
  fileName: string,
  code?: string
): CodeLanguage {
  if (fileName.toLowerCase().endsWith(".tsx")) return "tsx";
  if (fileName.toLowerCase().endsWith(".jsx")) return "jsx";
  if (
    code &&
    (code.includes("React.FC") ||
      code.includes("interface ") ||
      code.includes(": string") ||
      code.includes(": number") ||
      code.includes("React.CSSProperties"))
  ) {
    return "tsx";
  }
  return "jsx";
}
