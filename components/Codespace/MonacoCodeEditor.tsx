"use client";

import React from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import type { CodeLanguage, ThemeMode } from "@/types/spider";

interface MonacoCodeEditorProps {
  value: string;
  language: CodeLanguage;
  theme: ThemeMode;
  onChange: (val: string) => void;
  onApplyShortcut?: () => void;
}

export const MonacoCodeEditor: React.FC<MonacoCodeEditorProps> = ({
  value,
  language,
  theme,
  onChange,
  onApplyShortcut,
}) => {
  const handleMount: OnMount = (editor, monaco) => {
    monaco.editor.defineTheme("spider-light", {
      base: "vs",
      inherit: true,
      rules: [],
      colors: {
        "editor.background": "#F8F9FA",
        "editor.lineHighlightBackground": "#F1F3F5",
        "editorLineNumber.foreground": "#9CA3AF",
        "editorLineNumber.activeForeground": "#111827",
      },
    });

    monaco.editor.defineTheme("spider-dark", {
      base: "vs-dark",
      inherit: true,
      rules: [],
      colors: {
        "editor.background": "#1F232A",
        "editor.lineHighlightBackground": "#2A2F38",
        "editorLineNumber.foreground": "#6B7280",
        "editorLineNumber.activeForeground": "#F3F4F6",
      },
    });

    monaco.editor.setTheme(theme === "dark" ? "spider-dark" : "spider-light");

    const tsDefaults = monaco.languages.typescript.typescriptDefaults;
    const jsDefaults = monaco.languages.typescript.javascriptDefaults;

    const compilerOptions = {
      jsx: monaco.languages.typescript.JsxEmit.React,
      target: monaco.languages.typescript.ScriptTarget.ESNext,
      module: monaco.languages.typescript.ModuleKind.ESNext,
      allowNonTsExtensions: true,
      allowJs: true,
      esModuleInterop: true,
      noEmit: true,
    };

    tsDefaults.setCompilerOptions(compilerOptions);
    jsDefaults.setCompilerOptions(compilerOptions);

    tsDefaults.setDiagnosticsOptions({
      noSemanticValidation: true,
      noSyntaxValidation: false,
    });
    jsDefaults.setDiagnosticsOptions({
      noSemanticValidation: true,
      noSyntaxValidation: false,
    });

    if (onApplyShortcut) {
      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
        onApplyShortcut();
      });
    }
  };

  return (
    <Editor
      height="100%"
      path={language === "tsx" ? "file:///SpiderDesign.tsx" : "file:///SpiderDesign.jsx"}
      language={language === "tsx" ? "typescript" : "javascript"}
      theme={theme === "dark" ? "spider-dark" : "spider-light"}
      value={value}
      onChange={(val) => onChange(val ?? "")}
      onMount={handleMount}
      options={{
        minimap: { enabled: false },
        fontSize: 12.5,
        lineHeight: 20,
        fontFamily: "var(--font-geist-mono), ui-monospace, SFMono-Regular, monospace",
        tabSize: 2,
        wordWrap: "on",
        scrollBeyondLastLine: false,
        automaticLayout: true,
        padding: { top: 12, bottom: 12 },
        bracketPairColorization: { enabled: true },
        renderLineHighlight: "line",
        smoothScrolling: true,
      }}
    />
  );
};

