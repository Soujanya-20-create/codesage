"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Activity,
  Check,
  Clock3,
  FolderKanban,
  FolderPlus,
  GitBranch,
  Layers,
  Pencil,
  Pin,
  Play,
  Search,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import AeroShards from "@/components/AeroShards";
import TerminalReplay from "@/components/TerminalReplay";
import WorkspaceChartCard from "@/components/WorkspaceChartCard";
import WorkspaceInnovations from "@/components/WorkspaceInnovations";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api";

interface Workspace {
  id: string;
  name: string;
  slug: string;
  is_pinned?: boolean;
  created_at: string;
}

interface WorkspaceStats {
  workspace_id: string;
  repository_count: number;
  snapshot_count: number;
  completed_snapshots: number;
  high_risk_files: number;
}

interface WorkspaceOverview {
  workspace_id: string;
  repositories: {
    id: string;
    name: string;
    default_branch: string;
    is_pinned: boolean;
    latest_snapshot_id: string | null;
    latest_snapshot_status: string | null;
  }[];
  activity: { kind: string; label: string; timestamp: string }[];
  risk_leaderboard: { file_path: string; risk_score: number; risk_label: string; snapshot_id: string }[];
}

interface LiveSnapshot {
  id: string;
  repository: string;
  workspace_id: string;
  status: string;
  progress_pct: number;
  current_step: string;
  commit_sha: string;
  created_at: string;
}

interface DashboardData {
  updated_at: string;
  stats: Record<string, WorkspaceStats>;
  active: LiveSnapshot[];
  recent: LiveSnapshot[];
}

export function WorkspacesPage() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [statsMap, setStatsMap] = useState<Record<string, WorkspaceStats>>({});
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [liveError, setLiveError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"pinned" | "name" | "newest">("pinned");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [overview, setOverview] = useState<WorkspaceOverview | null>(null);
  const [busyWsId, setBusyWsId] = useState<string | null>(null);
  const [heroGpuError, setHeroGpuError] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [res, live] = await Promise.all([
        api.get<{ items: Workspace[] }>("/workspaces?page_size=100"),
        api.get<DashboardData>("/workspaces/dashboard"),
      ]);
      setWorkspaces(res.items);
      setDashboard(live);
      setStatsMap(live.stats);
      setLiveError(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        try {
          const next = await api.get<DashboardData>("/workspaces/dashboard");
          if (!stopped) {
            setDashboard(next);
            setStatsMap(next.stats);
            setLiveError(false);
          }
        } catch {
          if (!stopped) setLiveError(true);
        }
      }
      if (!stopped) timer = setTimeout(poll, document.visibilityState === "visible" ? 5000 : 15000);
    };
    timer = setTimeout(poll, 5000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        clearTimeout(timer);
        void poll();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post("/workspaces", { name });
      setName("");
      setOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create workspace");
    }
  };

  const handleDelete = async (id: string) => {
    await api.delete(`/workspaces/${id}`);
    if (overview?.workspace_id === id) setOverview(null);
    await load();
  };

  const handleTogglePin = async (ws: Workspace) => {
    await api.patch(`/workspaces/${ws.id}`, { is_pinned: !ws.is_pinned });
    await load();
  };

  const handleRenameSubmit = async (id: string) => {
    if (!renameValue.trim()) return;
    await api.patch(`/workspaces/${id}`, { name: renameValue.trim() });
    setRenamingId(null);
    setRenameValue("");
    await load();
  };

  const handleSeedDemo = async (id: string) => {
    setBusyWsId(id);
    setNotice(null);
    try {
      const res = await api.post<{ message?: string }>(`/workspaces/${id}/seed-demo`, {});
      setNotice(res.message ?? "Demo repository seeded with snapshot.");
      await load();
      await handleOpenOverview(id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to seed demo");
    } finally {
      setBusyWsId(null);
    }
  };

  const handleAnalyzeAll = async (id: string) => {
    setBusyWsId(id);
    setNotice(null);
    try {
      const res = await api.post<{ queued_count?: number; failed_count?: number }>(`/workspaces/${id}/analyze-all`, {});
      setNotice(`Queued analysis for ${res.queued_count ?? 0} repositories.${res.failed_count ? ` ${res.failed_count} could not start.` : ""}`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to trigger analysis");
    } finally {
      setBusyWsId(null);
    }
  };

  const handleOpenOverview = async (id: string) => {
    try {
      const res = await api.get<WorkspaceOverview>(`/workspaces/${id}/overview`);
      setOverview(res);
    } catch {
      setError("Could not load workspace overview.");
    }
  };

  const filteredWorkspaces = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = workspaces.filter(
      (w) => !q || w.name.toLowerCase().includes(q) || w.slug.toLowerCase().includes(q),
    );
    return [...list].sort((a, b) => {
      if (sortBy === "pinned") {
        if (Boolean(a.is_pinned) !== Boolean(b.is_pinned)) return a.is_pinned ? -1 : 1;
      }
      if (sortBy === "name") return a.name.localeCompare(b.name);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [workspaces, search, sortBy]);

  const totals = Object.values(statsMap).reduce(
    (acc, s) => ({
      repos: acc.repos + s.repository_count,
      snapshots: acc.snapshots + s.snapshot_count,
      completed: acc.completed + s.completed_snapshots,
      risks: acc.risks + s.high_risk_files,
    }),
    { repos: 0, snapshots: 0, completed: 0, risks: 0 },
  );

  return (
    <div className="mx-auto max-w-[1400px] space-y-7 pb-16">
      <div className="relative overflow-hidden rounded-[28px] bg-[#101217] px-6 py-8 text-white sm:px-9 sm:py-10">
        {!heroGpuError && <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-55"><AeroShards shardColor="#2563EB" accentColor="#60A5FA" backgroundColor="transparent" placement="right" material="glass" markers="dots" count={480} shardSize={0.8} spread={0.8} speed={0.45} glow={0.25} grain={0} vignette={0.35} mouseInteraction={false} pulseOnClick={false} holdToGather={false} onError={() => setHeroGpuError(true)} /></div>}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#101217] via-[#101217]/95 to-transparent" aria-hidden="true" />
        <div className="absolute inset-y-0 right-0 w-1 bg-[#2563EB]" aria-hidden="true" />
        <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="mb-4 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.19em] text-[#93B4FF]">
              <Activity className="h-3.5 w-3.5" /> Repository intelligence
            </p>
            <h1 className="text-3xl font-semibold tracking-[-0.055em] sm:text-5xl">Your engineering<br />command center.</h1>
            <p className="mt-4 max-w-lg text-sm leading-6 text-zinc-300">Watch analysis progress, review risk, and move from repository to evidence in a single place.</p>
            <Link href="/app/nexus-ai" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"><Sparkles className="h-4 w-4" /> Explore with Nexus AI <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-2 text-xs text-zinc-200" role="status" aria-live="polite">
              <span className={`h-2 w-2 rounded-full ${liveError ? "bg-amber-400" : "bg-emerald-400"}`} />
              {liveError ? "Updates delayed" : "Updating every 5s"}
            </span>
            <Button variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/15" onClick={() => void load()} aria-label="Refresh dashboard">
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Overview</h2>
          <p className="text-xs text-[var(--text-secondary)]">{dashboard ? `Last checked ${new Date(dashboard.updated_at).toLocaleTimeString()}` : "Loading current activity"}</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <FolderPlus className="h-4 w-4" /> New workspace
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogTitle>Create Workspace</DialogTitle>
            <DialogDescription>Group related GitHub repositories and analysis snapshots.</DialogDescription>
            <form onSubmit={handleCreate} className="space-y-4 mt-2">
              {error && <p className="text-xs text-[#EF4444]">{error}</p>}
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Core Platform Services"
                required
              />
              <Button type="submit" className="w-full">Create Workspace</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {error && !open && <div role="alert" className="rounded-xl border border-red-500/25 bg-red-500/5 px-4 py-3 text-sm text-red-600">{error}</div>}

      {!loading && (
        <div className="grid overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Workspaces", value: workspaces.length, icon: FolderKanban },
            { label: "Repositories", value: totals.repos, icon: GitBranch },
            { label: "Completed analyses", value: totals.completed, icon: Layers },
            { label: "High risk files", value: totals.risks, icon: Activity },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex items-start justify-between border-b border-[var(--border)] p-5 last:border-b-0 sm:odd:border-r xl:border-b-0 xl:not(:last-child):border-r">
              <div><p className="text-xs font-medium text-[var(--text-secondary)]">{label}</p><p className="mt-3 font-mono text-3xl font-semibold tracking-tight tabular-nums">{value}</p></div>
              <Icon className="h-5 w-5 text-[var(--primary)]" strokeWidth={1.7} />
            </div>
          ))}
        </div>
      )}

      {!loading && <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)]/10 text-[var(--primary)]"><Sparkles className="h-4 w-4" /></span><div><p className="text-sm font-semibold">{totals.repos === 0 ? "Connect your first repository" : totals.completed === 0 ? "Start your first analysis" : totals.risks > 0 ? "Review your risk hotspots" : "Explore your engineering data"}</p><p className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">{totals.repos === 0 ? "Create a workspace and connect a GitHub repository to begin." : totals.completed === 0 ? "Analyze a connected repository to see code, dependency, and security findings." : totals.risks > 0 ? `${totals.risks} high risk files need a closer look.` : "Ask Nexus AI about your repositories and recent snapshots."}</p></div></div>
        <Link href={totals.repos === 0 ? "/app/repositories" : totals.completed === 0 ? "/app/repositories" : "/app/nexus-ai"} className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[var(--primary)] hover:underline">{totals.completed > 0 ? "Ask Nexus AI" : "Open repositories"}<ArrowRight className="h-3.5 w-3.5" /></Link>
      </div>}

      {!loading && workspaces.length > 0 && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.65fr)]">
          <WorkspaceChartCard workspaces={workspaces} statsMap={statsMap} />
          <Card className="overflow-hidden">
            <CardHeader className="border-b border-[var(--border)]">
              <CardTitle className="flex items-center gap-2 text-base"><Activity className="h-4 w-4 text-[var(--primary)]" /> Analysis activity</CardTitle>
              <CardDescription>{dashboard?.active.length ? `${dashboard.active.length} analysis jobs in progress` : "Recent snapshot events"}</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {(dashboard?.active.length ? dashboard.active : dashboard?.recent ?? []).length === 0 ? (
                <p className="px-5 py-10 text-sm text-[var(--text-secondary)]">Connect a repository to start your first analysis.</p>
              ) : (dashboard?.active.length ? dashboard.active : dashboard?.recent ?? []).slice(0, 5).map((item) => (
                <Link key={item.id} href={`/app/snapshots/${item.id}`} className="block border-b border-[var(--border)] px-5 py-3.5 transition-colors last:border-0 hover:bg-[var(--surface-elevated)]">
                  <div className="flex items-center justify-between gap-3"><span className="truncate text-sm font-medium">{item.repository}</span><Badge variant={item.status === "failed" ? "destructive" : "secondary"} className="shrink-0 capitalize">{item.status}</Badge></div>
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]"><span className="truncate">{item.current_step || item.commit_sha}</span><span className="font-mono tabular-nums">{item.progress_pct}%</span></div>
                  {item.status !== "completed" && item.status !== "failed" && <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--surface-elevated)]"><div className="h-full rounded-full bg-[var(--primary)] transition-all duration-500" style={{ width: `${Math.max(0, Math.min(100, item.progress_pct))}%` }} /></div>}
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Workspace Innovation Lab */}
      {!loading && workspaces.length > 0 && (
        <WorkspaceInnovations workspaces={workspaces} />
      )}

      {/* Search & Sort toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-secondary)]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter workspaces..."
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-[var(--text-secondary)]">Sort:</span>
          {(["pinned", "name", "newest"] as const).map((mode) => (
            <Button
              key={mode}
              size="sm"
              variant={sortBy === mode ? "default" : "outline"}
              onClick={() => setSortBy(mode)}
              className="capitalize text-xs h-8"
            >
              {mode}
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-44 w-full" />)}
        </div>
      ) : filteredWorkspaces.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <p className="text-sm text-[var(--text-secondary)]">No matching workspaces.</p>
            <Button onClick={() => setOpen(true)}>Create your first workspace</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredWorkspaces.map((ws) => {
            const st = statsMap[ws.id];
            const isRenaming = renamingId === ws.id;
            return (
              <Card key={ws.id} className="group transition-all hover:border-[var(--primary)]/50 hover:shadow-md">
                <CardHeader className="flex flex-row items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {isRenaming ? (
                      <div className="flex items-center gap-1.5">
                        <Input
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          className="h-7 text-xs"
                          autoFocus
                        />
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => void handleRenameSubmit(ws.id)} aria-label="Save name">
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setRenamingId(null)} aria-label="Cancel rename">
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <CardTitle className="text-base truncate">{ws.name}</CardTitle>
                        {ws.is_pinned && <Pin className="h-3.5 w-3.5 text-[var(--primary)] shrink-0" />}
                      </div>
                    )}
                    <CardDescription className="font-mono text-xs">{ws.slug}</CardDescription>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <Button variant="ghost" size="icon" aria-label={`Pin ${ws.name}`} onClick={() => void handleTogglePin(ws)}>
                      <Pin className={`h-3.5 w-3.5 ${ws.is_pinned ? "text-[var(--primary)]" : "text-[var(--text-secondary)]"}`} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Rename ${ws.name}`}
                      onClick={() => {
                        setRenamingId(ws.id);
                        setRenameValue(ws.name);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label={`Delete ${ws.name}`} onClick={() => void handleDelete(ws.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {st && (
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="secondary" className="font-mono text-[10px]">{st.repository_count} repos</Badge>
                      <Badge variant="outline" className="font-mono text-[10px]">{st.completed_snapshots} snapshots</Badge>
                      {st.high_risk_files > 0 && (
                        <Badge variant="destructive" className="font-mono text-[10px]">{st.high_risk_files} high risk</Badge>
                      )}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs h-7"
                      disabled={busyWsId === ws.id}
                      onClick={() => void handleSeedDemo(ws.id)}
                    >
                      <Sparkles className="h-3 w-3 mr-1" /> Seed Demo
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs h-7"
                      disabled={busyWsId === ws.id}
                      onClick={() => void handleAnalyzeAll(ws.id)}
                    >
                      <Play className="h-3 w-3 mr-1" /> Analyze All
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-xs h-7"
                      onClick={() => void handleOpenOverview(ws.id)}
                    >
                      Overview
                    </Button>
                  </div>
                  <Button variant="outline" size="sm" className="w-full justify-between" asChild>
                    <Link href={`/app/repositories?workspace=${ws.id}`}>
                      Open repositories <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {overview && (
        <Card className="border-[var(--primary)]/30">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">{workspaces.find((ws) => ws.id === overview.workspace_id)?.name ?? "Workspace"} — Hub Overview</CardTitle>
              <CardDescription>Recent repositories, risk hotspots, and audit activity</CardDescription>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setOverview(null)}>Close</Button>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <p className="text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)]">Repositories</p>
              {overview.repositories.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">No repositories connected yet.</p>
              ) : (
                overview.repositories.map((r) => (
                  <div key={r.id} className="rounded-lg border border-[var(--border)] p-2.5 text-xs space-y-1.5">
                    <div className="font-mono font-medium truncate">{r.name}</div>
                    {r.latest_snapshot_id && (
                      <div className="flex flex-wrap gap-1.5">
                        <Link href={`/app/snapshots/${r.latest_snapshot_id}?tab=code`} className="text-[var(--primary)] hover:underline">Code</Link>
                        <Link href={`/app/snapshots/${r.latest_snapshot_id}?tab=dependencies`} className="text-[var(--primary)] hover:underline">Deps</Link>
                        <Link href={`/app/snapshots/${r.latest_snapshot_id}?tab=security`} className="text-[var(--primary)] hover:underline">Security</Link>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
            <div className="space-y-2">
              <p className="text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)]">Risk Leaderboard</p>
              {overview.risk_leaderboard.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">No risk hotspots recorded.</p>
              ) : (
                overview.risk_leaderboard.map((f, i) => (
                  <div key={i} className="flex items-center justify-between rounded-lg border border-[var(--border)] p-2 text-xs">
                    <span className="font-mono truncate max-w-[170px]">{f.file_path}</span>
                    <Badge variant="destructive" className="font-mono text-[10px]">{f.risk_score.toFixed(1)}</Badge>
                  </div>
                ))
              )}
            </div>
            <div className="space-y-2">
              <p className="text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)]">Recent Activity</p>
              {overview.activity.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">No recent events.</p>
              ) : (
                overview.activity.map((a) => (
                  <div key={`${a.kind}-${a.timestamp}-${a.label}`} className="rounded-lg border border-[var(--border)] p-2 text-xs">
                    <span className="font-mono text-[var(--primary)]">{a.kind}</span>
                    <span className="text-[var(--text-secondary)]"> · {a.label}</span>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Terminal Replay CLI Session in Workplace */}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Workplace CLI Session Replay</h2>
        <TerminalReplay />
      </div>
    </div>
  );
}
