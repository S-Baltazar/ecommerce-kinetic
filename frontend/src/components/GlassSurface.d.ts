import type { CSSProperties, ReactNode, RefObject } from "react";

export interface GlassSurfaceProps {
  children?: ReactNode;
  width?: number | string;
  height?: number | string;
  borderRadius?: number;
  shape?: string;
  refraction?: boolean;
  renderer?: "auto" | "svg" | "mirror" | "webgl";
  backdrop?: RefObject<HTMLElement | null>;
  distortionScale?: number;
  borderWidth?: number;
  blur?: number;
  brightness?: number;
  opacity?: number;
  displace?: number;
  redOffset?: number;
  greenOffset?: number;
  blueOffset?: number;
  backgroundOpacity?: number;
  saturation?: number;
  xChannel?: "R" | "G" | "B";
  yChannel?: "R" | "G" | "B";
  mixBlendMode?: string;
  className?: string;
  style?: CSSProperties;
}

declare const GlassSurface: React.FC<GlassSurfaceProps>;
export default GlassSurface;
