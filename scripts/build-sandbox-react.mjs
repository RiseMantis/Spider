import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outDir = path.join(rootDir, "public", "vendor");
const outFile = path.join(outDir, "react-sandbox.js");

const files = [
  ["react", "node_modules/react/cjs/react.production.js"],
  ["react/jsx-runtime", "node_modules/react/cjs/react-jsx-runtime.production.js"],
  ["scheduler", "node_modules/scheduler/cjs/scheduler.production.js"],
  ["react-dom", "node_modules/react-dom/cjs/react-dom.production.js"],
  ["react-dom/client", "node_modules/react-dom/cjs/react-dom-client.production.js"],
];

fs.mkdirSync(outDir, { recursive: true });

const chunks = [];
chunks.push(`(function(globalScope) {
  var process = { env: { NODE_ENV: "production" } };
  var modules = {};
  var cache = {};
  function req(id) {
    if (cache[id]) return cache[id].exports;
    if (!modules[id]) {
      throw new Error("Module not available in Spider sandbox: " + id);
    }
    var mod = { exports: {} };
    cache[id] = mod;
    modules[id](mod, mod.exports, req);
    return mod.exports;
  }
`);

for (const [id, relPath] of files) {
  const code = fs.readFileSync(path.join(rootDir, relPath), "utf8");
  chunks.push(`  modules[${JSON.stringify(id)}] = function(module, exports, require) {\n${code}\n  };\n`);
}

chunks.push(`
  var React = req("react");
  var JSXRuntime = req("react/jsx-runtime");
  var ReactDOM = req("react-dom");
  var ReactDOMClient = req("react-dom/client");
  globalScope.__SPIDER_REACT_RUNTIME__ = {
    React: React,
    JSXRuntime: JSXRuntime,
    ReactDOM: ReactDOM,
    ReactDOMClient: ReactDOMClient,
    require: req
  };
})(window);
`);

fs.writeFileSync(outFile, chunks.join("\n"), "utf8");
console.log("Generated", outFile, "(" + fs.statSync(outFile).size + " bytes)");

