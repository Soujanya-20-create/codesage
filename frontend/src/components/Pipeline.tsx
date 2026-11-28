'use client';

import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  GitBranch,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface PipelineStep {
  id: string;
  step: string;
  title: string;
  detail: string;
  metric: string;
  icon: typeof GitBranch;
}

const PIPELINE_STEPS: PipelineStep[] = [
  {
    id: 'ingest',
    step: '01',
    title: 'Connect & Snapshot',
    detail: 'Clone GitHub URL or upload archive into an immutable workspace snapshot.',
    metric: '142 files · 18.4k LOC',
    icon: GitBranch,
  },
  {
    id: 'ast',
    step: '02',
    title: 'AST & Call Graph',
    detail: 'Parse cross-file symbols, imports, and dependency edges with Tree-sitter.',
    metric: '384 edges mapped',
    icon: Database,
  },
  {
    id: 'risk',
    step: '03',
    title: 'ML Risk & Security',
    detail: 'Score cyclomatic complexity, hotspots, CVEs, and leaked secret patterns.',
    metric: 'Health 94/100',
    icon: ShieldCheck,
  },
  {
    id: 'rag',
    step: '04',
    title: 'Grounded RAG Ready',
    detail: 'Stream semantic chunks to ChromaDB for cited architectural Q&A.',
    metric: '640 vectors live',
    icon: Sparkles,
  },
];

export interface PipelineProps {
  className?: string;
}

export function Pipeline({ className }: PipelineProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoRun, setAutoRun] = useState(true);

  useEffect(() => {
    if (!autoRun) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % PIPELINE_STEPS.length);
    }, 2200);
    return () => window.clearInterval(timer);
  }, [autoRun]);

  return (
    <div
      className={cn(
        'rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 md:p-10 shadow-sm',
        className
      )}
    >
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
            How It Works · Live Pipeline
          </span>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            From raw repository to interactive intelligence in four stages.
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setAutoRun((r) => !r)}
          className="inline-flex items-center gap-1.5 self-start rounded-full border border-border bg-zinc-50 px-3.5 py-2 text-xs font-medium text-foreground hover:bg-zinc-100 transition-colors"
        >
          <Play className="h-3.5 w-3.5 text-primary" />
          {autoRun ? 'Auto-flowing' : 'Resume flow'}
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-4 relative">
        {PIPELINE_STEPS.map((item, idx) => {
          const Icon = item.icon;
          const isCompleted = idx < activeIndex;
          const isActive = idx === activeIndex;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setAutoRun(false);
                setActiveIndex(idx);
              }}
              className={cn(
                'group relative flex flex-col justify-between rounded-2xl border p-5 text-left transition-all duration-300',
                isActive
                  ? 'border-primary bg-primary/[0.03] shadow-md ring-1 ring-primary/20'
                  : isCompleted
                  ? 'border-emerald-200 bg-emerald-50/30'
                  : 'border-border bg-zinc-50/60 hover:border-zinc-300 hover:bg-white'
              )}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      'inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors',
                      isActive
                        ? 'bg-primary text-white shadow-sm'
                        : isCompleted
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-white border border-border text-zinc-600'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium">
                    {isActive ? (
                      <span className="inline-flex items-center gap-1 text-primary">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Running
                      </span>
                    ) : isCompleted ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        Done
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Step {item.step}</span>
                    )}
                  </span>
                </div>

                <h3 className="mt-4 text-base font-semibold tracking-tight text-foreground">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  {item.detail}
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-border/70 flex items-center justify-between">
                <span className="font-mono text-[11px] text-foreground/80">{item.metric}</span>
                <span
                  className={cn(
                    'h-2 w-2 rounded-full transition-colors',
                    isActive
                      ? 'bg-primary animate-pulse'
                      : isCompleted
                      ? 'bg-emerald-500'
                      : 'bg-zinc-300'
                  )}
                />
              </div>

              {idx < PIPELINE_STEPS.length - 1 && (
                <div
                  className="hidden md:flex absolute -right-3 top-1/2 z-10 -translate-y-1/2 items-center justify-center"
                  aria-hidden="true"
                >
                  <span
                    className={cn(
                      'h-2.5 w-2.5 rounded-full border-2 bg-white transition-colors',
                      idx < activeIndex ? 'border-emerald-500' : isActive ? 'border-primary' : 'border-zinc-300'
                    )}
                  />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default Pipeline;
