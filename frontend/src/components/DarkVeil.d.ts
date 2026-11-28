import type { HTMLAttributes } from 'react';

export interface DarkVeilProps extends HTMLAttributes<HTMLDivElement> {
  color?: string;
  speed?: number;
  scale?: number;
  rotation?: number;
  flow?: number;
  warp?: number;
  variation?: number;
  brightness?: number;
  sheen?: number;
  glow?: number;
  grain?: number;
  quality?: number;
  mouseInteraction?: boolean;
  mouseStrength?: number;
  intro?: boolean;
  fade?: number;
  opacity?: number;
  lightMode?: boolean;
  paused?: boolean;
  dpr?: number;
  className?: string;
}

export declare const DarkVeil: (props: DarkVeilProps) => JSX.Element;
export default DarkVeil;
