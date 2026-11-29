"use client";

import { useEffect, useState } from "react";
import { ArrowRight, BrainCircuit, GitBranch, Layers3, ScanSearch, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import WorkspaceAssistant from "@/components/WorkspaceAssistant";
import { api } from "@/lib/api";

interface DashboardPulse {
  stats: Record<string, { repository_count: number; completed_snapshots: number; high_risk_files: number }>;
  active: { id: string }[];
}

const capabilities = [
  { icon: GitBranch, title: "Explore repositories", description: "Find connected projects and open their latest snapshots.", href: "/app/repositories", action: "Browse repositories" },
  { icon: ScanSearch, title: "Investigate findings", description: "Review code structure, dependencies, and risk hotspots in a snapshot.", href: "/app", action: "Open workspaces" },
  { icon: ShieldCheck, title: "Plan your next step", description: "Ask how analysis works or which part of the app to use next.", href: "/docs", action: "Read the guide" },
];

export function NexusAiPage() {
  const [pulse, setPulse] = useState<DashboardPulse | null>(null);

  useEffect(() => {
    api.get<DashboardPulse>("/workspaces/dashboard").then(setPulse).catch(() => {});
  }, []);

  const stats = Object.values(pulse?.stats ?? {}).reduce((total, item) => ({
    repositories: total.repositories + item.repository_count,
    analyses: total.analyses + item.completed_snapshots,
    risks: total.risks + item.high_risk_files,
  }), { repositories: 0, analyses: 0, risks: 0 });

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 pb-12">
      <header className="relative overflow-hidden rounded-[28px] bg-[#101217] px-6 py-8 text-white sm:px-9 sm:py-10">
        <div className="pointer-events-none absolute -right-12 -top-20 h-72 w-72 rounded-full border border-white/10" aria-hidden="true" />
        <div className="pointer-events-none absolute right-10 top-2 h-48 w-48 rounded-full border border-white/10" aria-hidden="true" />
        <div className="relative max-w-2xl">
          <p className="mb-4 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.19em] text-[#93B4FF]"><Sparkles className="h-3.5 w-3.5" /> Your repository copilot</p>
          <h1 className="text-4xl font-semibold tracking-[-0.055em] sm:text-5xl">Nexus AI<span className="text-[#6EA0FF]">.</span></h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-300">One place to understand your engineering workspace. Ask about connected projects, analysis progress, maintenance risk, and where to go next.</p>
        </div>
      </header>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_275px]">
        <div className="min-w-0 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div><h2 className="text-lg font-semibold tracking-tight">Conversation</h2><p className="text-xs text-[var(--text-secondary)]">Answers use the workspaces and repositories available to your account.</p></div>
            <span className="hidden items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1 text-[11px] text-[var(--text-secondary)] sm:inline-flex"><BrainCircuit className="h-3.5 w-3.5 text-[var(--primary)]" /> Workspace aware</span>
          </div>
          <WorkspaceAssistant embedded />
        </div>

        <aside className="space-y-4" aria-label="Nexus AI workspace context">
          <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
            <div className="border-b border-[var(--border)] px-5 py-4"><p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-secondary)]">In your workspace</p></div>
            <div className="grid grid-cols-3 divide-x divide-[var(--border)] xl:grid-cols-1 xl:divide-x-0 xl:divide-y">
              {[
                { label: "Repositories", value: stats.repositories, icon: GitBranch },
                { label: "Completed analyses", value: stats.analyses, icon: Layers3 },
                { label: "High risk files", value: stats.risks, icon: ScanSearch },
              ].map(({ label, value, icon: Icon }) => <div key={label} className="flex flex-col gap-1 px-3 py-4 sm:px-5 xl:flex-row xl:items-center xl:justify-between"><div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]"><Icon className="h-3.5 w-3.5 text-[var(--primary)]" />{label}</div><span className="font-mono text-xl font-semibold tabular-nums">{pulse ? value : "—"}</span></div>)}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-secondary)]">Go further</p>
            <div className="mt-4 space-y-4">
              {capabilities.map(({ icon: Icon, title, description, href, action }) => <div key={title} className="border-b border-[var(--border)] pb-4 last:border-0 last:pb-0"><div className="flex items-center gap-2"><Icon className="h-4 w-4 text-[var(--primary)]" /><h3 className="text-sm font-semibold">{title}</h3></div><p className="mt-1.5 text-xs leading-5 text-[var(--text-secondary)]">{description}</p><Link href={href} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)] hover:underline" aria-label={action}>{action}<ArrowRight className="h-3 w-3" /></Link></div>)}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
