'use client';

import {
  Cpu,
  GitBranch,
  MessageSquareCode,
  ShieldAlert,
  TrendingUp,
  Workflow,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface FlowNode {
  id: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  icon: typeof Cpu;
}

const FLOW_NODES: FlowNode[] = [
  { id: 'ast', label: 'AST Call Graph', sublabel: 'Symbols & imports', x: 14, y: 20, icon: Workflow },
  { id: 'risk', label: 'ML Risk Scoring', sublabel: 'Hotspot prediction', x: 86, y: 20, icon: TrendingUp },
  { id: 'rag', label: 'Chroma RAG', sublabel: 'Semantic Q&A', x: 14, y: 80, icon: MessageSquareCode },
  { id: 'sec', label: 'Security Audit', sublabel: 'CVEs & secrets', x: 86, y: 80, icon: ShieldAlert },
];

export interface CenterFlowProps {
  className?: string;
}

export function CenterFlow({ className }: CenterFlowProps) {
  return (
    <div
      className={cn(
        'relative rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 md:p-10 shadow-sm overflow-hidden',
        className
      )}
    >
      <div className="mb-8 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
            <GitBranch className="h-3.5 w-3.5" />
            Center Flow Architecture
          </span>
          <h3 className="mt-3 text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            One repository snapshot. Four parallel intelligence engines.
          </h3>
        </div>
        <p className="max-w-md text-sm text-muted-foreground">
          Every commit or upload fans out from the RepoNexus hub into structural, semantic, security, and risk analyzers.
        </p>
      </div>

      <div className="relative mx-auto h-[340px] w-full max-w-4xl rounded-2xl border border-zinc-200/80 bg-zinc-50/70">
        {/* SVG Animated Pulse Connections */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="reponexus-pulse" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.15" />
              <stop offset="50%" stopColor="#2563EB" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.15" />
            </linearGradient>
          </defs>
          {FLOW_NODES.map((node, index) => (
            <g key={node.id}>
              <line
                x1="50"
                y1="50"
                x2={node.x}
                y2={node.y}
                stroke="#E4E4E7"
                strokeWidth="0.55"
                strokeDasharray="1.5 1.5"
              />
              <line
                x1="50"
                y1="50"
                x2={node.x}
                y2={node.y}
                stroke="url(#reponexus-pulse)"
                strokeWidth="0.8"
                strokeLinecap="round"
                strokeDasharray="6 18"
              >
                <animate
                  attributeName="stroke-dashoffset"
                  from="24"
                  to="0"
                  dur={`${2.1 + index * 0.25}s`}
                  repeatCount="indefinite"
                />
              </line>
              <circle r="1.1" fill="#2563EB">
                <animateMotion
                  dur={`${2.1 + index * 0.25}s`}
                  repeatCount="indefinite"
                  path={`M 50 50 L ${node.x} ${node.y}`}
                />
              </circle>
            </g>
          ))}
        </svg>

        {/* Central Hub */}
        <div className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
          <div className="relative flex flex-col items-center justify-center rounded-2xl border border-primary/30 bg-white px-5 py-4 shadow-md">
            <span
              className="pointer-events-none absolute -inset-2 rounded-3xl border border-primary/20 animate-ping"
              style={{ animationDuration: '2.8s' }}
              aria-hidden="true"
            />
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
              <Cpu className="h-5 w-5" />
            </div>
            <p className="mt-2 text-xs font-bold tracking-tight text-foreground">RepoNexus Hub</p>
            <p className="text-[11px] font-mono text-muted-foreground">Snapshot Dispatcher</p>
          </div>
        </div>

        {/* Connected Nodes */}
        {FLOW_NODES.map((node) => {
          const Icon = node.icon;
          return (
            <div
              key={node.id}
              style={{ left: `${node.x}%`, top: `${node.y}%` }}
              className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
            >
              <div className="flex items-center gap-2.5 rounded-xl border border-border bg-white px-3.5 py-2.5 shadow-sm transition-transform hover:scale-105">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground whitespace-nowrap">{node.label}</p>
                  <p className="text-[11px] text-muted-foreground whitespace-nowrap">{node.sublabel}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default CenterFlow;
