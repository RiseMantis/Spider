export type ElementType = "text" | "rectangle" | "ellipse" | "line" | "image";

export type CodeLanguage = "jsx" | "tsx";

export type ThemeMode = "light" | "dark";

export type WorkspaceMode = "canvas" | "imported";

export interface GlowEffect {
  enabled: boolean;
  magnitude: number; // 0 - 100
  blur: number; // px
  spread: number; // px
  color: string;
}

export interface ShadowEffect {
  enabled: boolean;
  magnitude: number; // 0 - 100
  offsetX: number; // px
  offsetY: number; // px
  blur: number; // px
  spread: number; // px
  color: string;
}

export interface ElementEffects {
  glow: GlowEffect;
  shadow: ShadowEffect;
}

export interface TypographyProps {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: "normal" | "bold";
  fontStyle: "normal" | "italic";
  textDecoration: "none" | "underline";
  textAlign: "left" | "center" | "right";
  lineHeight: number;
  color: string;
}

export interface AssetProps {
  src: string;
  fileName: string;
  mimeType: string;
  isSvg: boolean;
}

export interface SpiderElement {
  id: string;
  name: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  locked: boolean;
  visible: boolean;
  fill: string; // hex color or 'transparent'
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  opacity: number; // 0 - 100
  rotation: number; // degrees, primarily used for line angle or general transform
  typography?: TypographyProps;
  asset?: AssetProps;
  effects: ElementEffects;
}

export interface CanvasSettings {
  width: number;
  height: number;
  backgroundColor: string;
  componentName: string;
}

export interface ViewportState {
  zoom: number;
  panX: number;
  panY: number;
}

export interface ImportedElementSnapshot {
  spiderId: string;
  tagName: string;
  textPreview: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  locked: boolean;
  styles: {
    backgroundColor: string;
    color: string;
    borderColor: string;
    borderWidth: number;
    borderRadius: number;
    opacity: number; // 0 - 100
    zIndex: number;
    fontSize: number;
    fontFamily: string;
    fontWeight: "normal" | "bold";
    fontStyle: "normal" | "italic";
    textDecoration: "none" | "underline";
    textAlign: "left" | "center" | "right";
    boxShadow: string;
  };
}

export interface ImportedAstNodeMeta {
  spiderId: string;
  tagName: string;
  locked: boolean;
}

export interface StoredAsset {
  id: string;
  fileName: string;
  mimeType: string;
  dataUrl: string;
  createdAt: number;
}

export interface PersistedWorkspace {
  id: string;
  elements: SpiderElement[];
  canvas: CanvasSettings;
  code: string;
  codeLanguage: CodeLanguage;
  workspaceMode: WorkspaceMode;
  theme: ThemeMode;
  snapEnabled: boolean;
  snapGridSize: number;
  fileName: string;
  hasUnsavedChanges: boolean;
  viewport: ViewportState;
  isCodespaceOpen: boolean;
  updatedAt: number;
}

