import { useMemo, useState } from "react";

interface GraphNode {
  id: string;
  language: string;
  loc: number;
  complexity: number;
  risk_label: string;
  in_degree: number;
  out_degree: number;
}

interface GraphEdge {
  source: string;
  target: string;
  kind: string;
}

interface DependencyGraphViewProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedFile?: string;
  onSelectNode: (filePath: string) => void;
}

const RISK_FILL: Record<string, string> = {
  high: "#DC2626",
  medium: "#D97706",
  low: "#2563EB",
};

export function DependencyGraphView({ nodes, edges, selectedFile, onSelectNode }: DependencyGraphViewProps) {
  const [hovered, setHovered] = useState<string | null>(null);

  const visibleNodes = useMemo(() => nodes.slice(0, 24), [nodes]);
  const visibleIds = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);
  const visibleEdges = useMemo(
    () => edges.filter((e) => visibleIds.has(e.source) && visibleIds.has(e.target)),
    [edges, visibleIds],
  );

  const positions = useMemo(() => {
    const cx = 240;
    const cy = 170;
    const radius = Math.min(130, Math.max(70, visibleNodes.length * 6));
    const map = new Map<string, { x: number; y: number }>();
    visibleNodes.forEach((n, idx) => {
      const angle = (2 * Math.PI * idx) / Math.max(visibleNodes.length, 1) - Math.PI / 2;
      map.set(n.id, {
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
      });
    });
    return map;
  }, [visibleNodes]);

  if (visibleNodes.length === 0) {
    return <p className="text-sm text-[var(--text-secondary)]">No modules available to visualize.</p>;
  }

  return (
    <div className="space-y-2">
      <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-2">
        <svg viewBox="0 0 480 340" className="w-full h-64 select-none" role="img" aria-label="Module dependency graph">
          <defs>
            <marker id="dep-arrow" markerWidth="6" markerHeight="6" refX="14" refY="3" orient="auto">
              <path d="M0,0 L6,3 L0,6 Z" fill="#64748B" />
            </marker>
          </defs>

          {visibleEdges.map((edge, idx) => {
            const p1 = positions.get(edge.source);
            const p2 = positions.get(edge.target);
            if (!p1 || !p2) return null;
            const active = hovered === edge.source || hovered === edge.target || selectedFile === edge.source || selectedFile === edge.target;
            return (
              <line
                key={idx}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={active ? "#2563EB" : "#64748B"}
                strokeOpacity={active ? 0.95 : 0.35}
                strokeWidth={active ? 1.8 : 1}
                markerEnd="url(#dep-arrow)"
              />
            );
          })}

          {visibleNodes.map((n) => {
            const pos = positions.get(n.id);
            if (!pos) return null;
            const isSelected = selectedFile === n.id || hovered === n.id;
            const label = n.id.split("/").pop() ?? n.id;
            return (
              <g
                key={n.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                onClick={() => onSelectNode(n.id)}
                onMouseEnter={() => setHovered(n.id)}
                onMouseLeave={() => setHovered(null)}
                className="cursor-pointer"
              >
                <circle
                  r={isSelected ? 11 : 8}
                  fill={RISK_FILL[n.risk_label] ?? "#2563EB"}
                  stroke="#FFFFFF"
                  strokeWidth={isSelected ? 2.5 : 1.5}
                />
                <title>{`${n.id} (${n.loc} LOC, CC ${n.complexity})`}</title>
                <text
                  y={19}
                  textAnchor="middle"
                  className="fill-[var(--text-secondary)] font-mono text-[9px]"
                >
                  {label.length > 16 ? `${label.slice(0, 14)}..` : label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--text-secondary)]">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" /> Low Risk</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" /> Medium Risk</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" /> High Risk</span>
        <span className="ml-auto">Click any node to run Change Impact Analysis</span>
      </div>
    </div>
  );
}
