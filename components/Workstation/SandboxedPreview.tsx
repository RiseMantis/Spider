"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { instrumentAndTranspileCode } from "@/lib/astEngine";
import { useSpiderStore } from "@/store/useSpiderStore";
import type { ImportedElementSnapshot } from "@/types/spider";

let cachedReactBundle: string | null = null;
let bundlePromise: Promise<string> | null = null;

async function getReactSandboxBundle(): Promise<string> {
  if (cachedReactBundle) return cachedReactBundle;
  if (!bundlePromise) {
    bundlePromise = fetch("/vendor/react-sandbox.js")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load sandbox React runtime");
        return res.text();
      })
      .then((text) => {
        cachedReactBundle = text;
        return text;
      });
  }
  return bundlePromise;
}

function buildSrcDoc(reactRuntimeJs: string, transpiledCode: string, bgColor: string): string {
  const safeCodeLiteral = JSON.stringify(transpiledCode).replace(/<\/script/gi, "<\\/script");
  const safeRuntime = reactRuntimeJs.replace(/<\/script/gi, "<\\/script");

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: ${bgColor};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif;
    }
    #spider-root {
      position: relative;
      width: 100%;
      height: 100%;
    }
  </style>
</head>
<body>
  <div id="spider-root"></div>
  <script>${safeRuntime}</script>
  <script>
    (function() {
      var runtime = window.__SPIDER_REACT_RUNTIME__;
      var React = runtime.React;
      var ReactDOMClient = runtime.ReactDOMClient;

      function createIconProxy() {
        return new Proxy({}, {
          get: function(_, prop) {
            return function SpiderIconShim(props) {
              var size = (props && props.size) || 16;
              return React.createElement("svg", {
                width: size,
                height: size,
                viewBox: "0 0 24 24",
                fill: "none",
                stroke: "currentColor",
                strokeWidth: 2,
                className: props && props.className,
                style: props && props.style,
                "data-spider-id": props && props["data-spider-id"],
                "data-spider-locked": props && props["data-spider-locked"]
              }, React.createElement("rect", { x: 4, y: 4, width: 16, height: 16, rx: 3 }));
            };
          }
        });
      }

      var iconShim = createIconProxy();

      function customRequire(id) {
        if (id === "react") return React;
        if (id === "react/jsx-runtime") return runtime.JSXRuntime;
        if (id === "react-dom") return runtime.ReactDOM;
        if (id === "react-dom/client") return ReactDOMClient;
        if (id === "lucide-react") return iconShim;
        return {};
      }

      function normalizeColor(c) {
        return c || "";
      }

      function parseRotationDeg(transformStr) {
        if (!transformStr || transformStr === "none") return 0;
        var match = transformStr.match(/^matrix\(([^)]+)\)$/);
        if (!match) return 0;
        var parts = match[1].split(",").map(function(v) { return parseFloat(v.trim()); });
        if (parts.length < 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return 0;
        var angle = Math.round(Math.atan2(parts[1], parts[0]) * (180 / Math.PI));
        return ((angle % 360) + 360) % 360;
      }

      function collectSnapshots() {
        var nodes = document.querySelectorAll("[data-spider-id]");
        var snapshots = [];
        var order = [];
        nodes.forEach(function(el) {
          var id = el.getAttribute("data-spider-id");
          if (!id) return;
          var rect = el.getBoundingClientRect();
          var cs = window.getComputedStyle(el);
          var rotation = parseRotationDeg(cs.transform);
          var w = el.offsetWidth || Math.round(rect.width);
          var h = el.offsetHeight || Math.round(rect.height);
          var cx = (rect.left + rect.right) / 2;
          var cy = (rect.top + rect.bottom) / 2;
          var x = Math.round(cx - w / 2);
          var y = Math.round(cy - h / 2);
          var z = parseInt(cs.zIndex, 10);
          var bw = parseFloat(cs.borderTopWidth) || 0;
          var br = parseFloat(cs.borderTopLeftRadius) || 0;
          var op = parseFloat(cs.opacity);
          var fs = parseFloat(cs.fontSize) || 14;
          var text = (el.textContent || "").trim().slice(0, 40);

          order.push(id);
          snapshots.push({
            spiderId: id,
            tagName: el.tagName.toLowerCase(),
            textPreview: text,
            x: x,
            y: y,
            width: Math.max(4, Math.round(w)),
            height: Math.max(4, Math.round(h)),
            rotation: rotation,
            locked: el.getAttribute("data-spider-locked") === "true",
            styles: {
              backgroundColor: normalizeColor(cs.backgroundColor),
              color: normalizeColor(cs.color),
              borderColor: normalizeColor(cs.borderTopColor),
              borderWidth: bw,
              borderRadius: br,
              opacity: Number.isFinite(op) ? Math.round(op * 100) : 100,
              zIndex: Number.isFinite(z) ? z : 0,
              fontSize: fs,
              fontFamily: cs.fontFamily || "sans-serif",
              fontWeight: (cs.fontWeight === "700" || cs.fontWeight === "bold") ? "bold" : "normal",
              fontStyle: cs.fontStyle === "italic" ? "italic" : "normal",
              textDecoration: cs.textDecorationLine && cs.textDecorationLine.includes("underline") ? "underline" : "none",
              textAlign: (cs.textAlign === "center" || cs.textAlign === "right") ? cs.textAlign : "left",
              boxShadow: cs.boxShadow || ""
            }
          });
        });

        window.parent.postMessage({
          type: "SPIDER_SNAPSHOTS",
          snapshots: snapshots,
          order: order
        }, "*");
      }

      document.addEventListener("pointerdown", function(e) {
        var target = e.target;
        var el = target && target.closest ? target.closest("[data-spider-id]") : null;
        if (el) {
          e.preventDefault();
          e.stopPropagation();
          window.parent.postMessage({
            type: "SPIDER_SELECT",
            spiderId: el.getAttribute("data-spider-id")
          }, "*");
        } else {
          window.parent.postMessage({
            type: "SPIDER_SELECT",
            spiderId: null
          }, "*");
        }
      }, true);

      document.addEventListener("click", function(e) {
        if (e.target && e.target.closest && e.target.closest("a, button, form")) {
          e.preventDefault();
        }
      }, true);

      var ErrorBoundary = function(props) {
        React.Component.call(this, props);
        this.state = { error: null };
      };
      ErrorBoundary.prototype = Object.create(React.Component.prototype);
      ErrorBoundary.prototype.constructor = ErrorBoundary;
      ErrorBoundary.getDerivedStateFromError = function(err) {
        return { error: err };
      };
      ErrorBoundary.prototype.componentDidCatch = function(err) {
        window.parent.postMessage({
          type: "SPIDER_ERROR",
          message: err ? (err.message || String(err)) : "Runtime error"
        }, "*");
      };
      ErrorBoundary.prototype.render = function() {
        if (this.state.error) {
          return React.createElement("div", {
            style: { padding: 16, color: "#DC2626", fontFamily: "monospace", fontSize: 13 }
          }, "Render Error: " + (this.state.error.message || String(this.state.error)));
        }
        return this.props.children;
      };

      try {
        var mod = { exports: {} };
        var codeStr = ${safeCodeLiteral};
        var fn = new Function("exports", "require", "module", "React", codeStr);
        fn(mod.exports, customRequire, mod, React);

        var Component = mod.exports && (mod.exports.default || mod.exports);
        if (typeof Component !== "function") {
          for (var k in mod.exports) {
            if (typeof mod.exports[k] === "function") {
              Component = mod.exports[k];
              break;
            }
          }
        }

        if (typeof Component !== "function") {
          throw new Error("No React component export found. Export a component as default or named export.");
        }

        var rootEl = document.getElementById("spider-root");
        var root = ReactDOMClient.createRoot(rootEl);
        root.render(
          React.createElement(ErrorBoundary, null, React.createElement(Component, null))
        );

        requestAnimationFrame(function() {
          setTimeout(collectSnapshots, 30);
        });

        var observer = new MutationObserver(function() {
          requestAnimationFrame(collectSnapshots);
        });
        observer.observe(rootEl, { childList: true, subtree: true, attributes: true });
      } catch (err) {
        window.parent.postMessage({
          type: "SPIDER_ERROR",
          message: err ? (err.message || String(err)) : "Execution error"
        }, "*");
      }
    })();
  </script>
</body>
</html>`;
}

export const SandboxedPreview: React.FC = () => {
  const code = useSpiderStore((s) => s.code);
  const canvas = useSpiderStore((s) => s.canvas);
  const setImportedSnapshots = useSpiderStore((s) => s.setImportedSnapshots);
  const selectImportedElement = useSpiderStore((s) => s.selectImportedElement);
  const setAstError = useSpiderStore((s) => s.setAstError);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [reactBundle, setReactBundle] = useState<string | null>(cachedReactBundle);

  useEffect(() => {
    if (reactBundle) return;
    let active = true;
    getReactSandboxBundle()
      .then((bundle) => {
        if (active) setReactBundle(bundle);
      })
      .catch((err) => {
        if (active) {
          setAstError(err instanceof Error ? err.message : "Failed to load React sandbox.");
        }
      });
    return () => {
      active = false;
    };
  }, [reactBundle, setAstError]);

  const compileResult = useMemo(() => instrumentAndTranspileCode(code), [code]);

  useEffect(() => {
    if (!compileResult.ok && compileResult.error) {
      setAstError(compileResult.error);
    } else if (compileResult.ok) {
      setAstError(null);
    }
  }, [compileResult.ok, compileResult.error, setAstError]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) {
        return;
      }
      const data = event.data as
        | { type: "SPIDER_SNAPSHOTS"; snapshots: ImportedElementSnapshot[]; order: string[] }
        | { type: "SPIDER_SELECT"; spiderId: string | null }
        | { type: "SPIDER_ERROR"; message: string }
        | null;

      if (!data || typeof data !== "object") return;

      if (data.type === "SPIDER_SNAPSHOTS") {
        setImportedSnapshots(data.snapshots, data.order);
      } else if (data.type === "SPIDER_SELECT") {
        selectImportedElement(data.spiderId);
      } else if (data.type === "SPIDER_ERROR") {
        setAstError(data.message);
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [setImportedSnapshots, selectImportedElement, setAstError]);

  const srcDoc = useMemo(() => {
    if (!reactBundle || !compileResult.ok) return "";
    return buildSrcDoc(reactBundle, compileResult.transpiledCode, canvas.backgroundColor);
  }, [reactBundle, compileResult.ok, compileResult.transpiledCode, canvas.backgroundColor]);

  if (!reactBundle) {
    return (
      <div
        className="w-full h-full flex items-center justify-center text-xs font-mono"
        style={{ color: "var(--spider-text-muted)" }}
      >
        Initializing sandboxed React runtime...
      </div>
    );
  }

  if (!compileResult.ok) {
    return (
      <div
        className="w-full h-full p-6 flex flex-col justify-center items-center text-center gap-2"
        style={{
          backgroundColor: "var(--spider-surface)",
          color: "var(--spider-danger)",
        }}
      >
        <p className="text-sm font-semibold">Syntax / AST Error in Codespace</p>
        <pre
          className="text-xs font-mono max-w-xl whitespace-pre-wrap p-3 rounded"
          style={{
            backgroundColor: "var(--spider-surface-secondary)",
            border: "1px solid var(--spider-border)",
          }}
        >
          {compileResult.error}
        </pre>
      </div>
    );
  }

  return (
    <iframe
      ref={iframeRef}
      title="Spider Sandboxed JSX/TSX Preview"
      sandbox="allow-scripts"
      srcDoc={srcDoc}
      className="w-full h-full border-0 block"
      style={{ backgroundColor: canvas.backgroundColor }}
    />
  );
};

