'use client';

import { useEffect, useState } from 'react';
import { RotateCcw, Terminal, CheckCircle2, Play, Pause } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TerminalReplayLine {
  type: 'command' | 'output' | 'success' | 'info' | 'metric';
  text: string;
  delayMs?: number;
}

const DEFAULT_LINES: TerminalReplayLine[] = [
  { type: 'command', text: 'reponexus init --workspace "Core Platform"', delayMs: 400 },
  { type: 'info', text: '→ Indexing repository tree (142 files, 18,420 LOC)...', delayMs: 550 },
  { type: 'output', text: '  [ast] Parsed TypeScript, Python & SQL call graphs', delayMs: 450 },
  { type: 'output', text: '  [rag] Embedded 640 semantic chunks into ChromaDB', delayMs: 500 },
  { type: 'output', text: '  [sec] Scanned 28 dependency manifests · 0 critical CVEs', delayMs: 450 },
  { type: 'command', text: 'reponexus analyze --risk-model v2 --pin', delayMs: 650 },
  { type: 'metric', text: '  Health: 94/100  ·  Hotspots: 3  ·  Cyclomatic avg: 2.8', delayMs: 550 },
  { type: 'success', text: '✓ Snapshot #snap-042 ready in Workplace Explorer', delayMs: 700 },
];

export interface TerminalReplayProps {
  title?: string;
  lines?: TerminalReplayLine[];
  autoPlay?: boolean;
  loop?: boolean;
  className?: string;
}

export function TerminalReplay({
  title = 'reponexus — cli session',
  lines = DEFAULT_LINES,
  autoPlay = true,
  loop = true,
  className,
}: TerminalReplayProps) {
  const [visibleCount, setVisibleCount] = useState(autoPlay ? 1 : lines.length);
  const [playing, setPlaying] = useState(autoPlay);

  useEffect(() => {
    if (!playing) return;
    if (visibleCount >= lines.length) {
      if (!loop) return;
      const resetTimer = window.setTimeout(() => {
        setVisibleCount(1);
      }, 2800);
      return () => window.clearTimeout(resetTimer);
    }
    const nextDelay = lines[visibleCount]?.delayMs ?? 500;
    const timer = window.setTimeout(() => {
      setVisibleCount((c) => Math.min(lines.length, c + 1));
    }, nextDelay);
    return () => window.clearTimeout(timer);
  }, [playing, visibleCount, lines, loop]);

  const handleReplay = () => {
    setVisibleCount(1);
    setPlaying(true);
  };

  return (
    <div
      className={cn(
        'rounded-2xl border border-zinc-800 bg-zinc-950 text-zinc-100 shadow-lg overflow-hidden',
        className
      )}
    >
      <div className="flex items-center justify-between border-b border-zinc-800/80 bg-zinc-900/90 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
          </div>
          <span className="ml-2 inline-flex items-center gap-1.5 font-mono text-xs text-zinc-400">
            <Terminal className="h-3.5 w-3.5 text-primary" />
            {title}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-700/80 bg-zinc-800/70 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-700 hover:text-white transition-colors"
            aria-label={playing ? 'Pause terminal replay' : 'Play terminal replay'}
          >
            {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={handleReplay}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-700/80 bg-zinc-800/70 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-700 hover:text-white transition-colors"
            aria-label="Replay CLI session"
          >
            <RotateCcw className="h-3 w-3" />
            Replay
          </button>
        </div>
      </div>

      <div className="p-4 font-mono text-xs leading-6 min-h-[216px] space-y-1">
        {lines.slice(0, visibleCount).map((line, idx) => {
          if (line.type === 'command') {
            return (
              <div key={idx} className="flex items-start gap-2 text-white">
                <span className="select-none text-primary font-semibold">$</span>
                <span className="font-semibold tracking-tight">{line.text}</span>
              </div>
            );
          }
          if (line.type === 'success') {
            return (
              <div key={idx} className="flex items-center gap-1.5 text-emerald-400 pt-0.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>{line.text}</span>
              </div>
            );
          }
          if (line.type === 'info') {
            return (
              <div key={idx} className="text-sky-400">
                {line.text}
              </div>
            );
          }
          if (line.type === 'metric') {
            return (
              <div
                key={idx}
                className="rounded-md bg-zinc-900/90 border border-zinc-800 px-2.5 py-1 text-amber-300"
              >
                {line.text}
              </div>
            );
          }
          return (
            <div key={idx} className="text-zinc-400">
              {line.text}
            </div>
          );
        })}
        {playing && visibleCount < lines.length && (
          <div className="flex items-center gap-2 text-zinc-500 pt-0.5">
            <span className="text-primary">$</span>
            <span className="inline-block h-3.5 w-2 bg-primary animate-pulse" />
          </div>
        )}
      </div>
    </div>
  );
}

export default TerminalReplay;
