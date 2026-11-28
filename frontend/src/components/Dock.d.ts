import type { CSSProperties, ReactNode } from "react";

export interface DockMenuItem {
  label?: string;
  onClick?: () => void;
  icon?: ReactNode;
  checked?: boolean;
  disabled?: boolean;
  shortcut?: string;
  items?: DockMenuItem[];
  separator?: boolean;
}

export interface DockItemData {
  icon?: ReactNode;
  label?: string;
  onClick?: () => void;
  className?: string;
  active?: boolean;
  badge?: number | string | boolean;
  menu?: DockMenuItem[];
  separator?: boolean;
}

export interface DockProps {
  items?: DockItemData[];
  position?: "bottom" | "top" | "left" | "right";
  theme?: "dark" | "light";
  baseItemSize?: number;
  magnification?: number;
  distance?: number;
  panelHeight?: number;
  gap?: number;
  roundness?: number;
  spring?: { mass?: number; stiffness?: number; damping?: number };
  bounce?: boolean;
  autoHide?: boolean;
  tiles?: boolean;
  showLabels?: boolean;
  showIndicators?: boolean;
  showBadges?: boolean;
  badgeColor?: string;
  accentColor?: string;
  className?: string;
  style?: CSSProperties;
}

declare const Dock: React.ComponentType<DockProps>;
export default Dock;
