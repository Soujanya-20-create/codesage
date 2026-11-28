"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Check,
  FolderKanban,
  FolderPlus,
  GitBranch,
  Layers,
  Pencil,
  Pin,
  Play,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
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
  workspace: Workspace;
  recent_repositories: {
    id: string;
    full_name: string;
    default_branch: string;
    is_pinned: boolean;
    latest_snapshot_id: string | null;
    latest_snapshot_status: string | null;
  }[];
  activity: { id: string; action: string; resource_type: string; created_at: string }[];
  risk_leaderboard: { file_path: string; risk_score: number; risk_label: string; snapshot_id: string }[];
}

export function WorkspacesPage() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [statsMap, setStatsMap] = useState<Record<string, WorkspaceStats>>({});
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

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get<{ items: Workspace[] }>("/workspaces");
      setWorkspaces(res.items);
      const statEntries = await Promise.all(
        res.items.map(async (ws) => {
          try {
            const st = await api.get<WorkspaceStats>(`/workspaces/${ws.id}/stats`);
            return [ws.id, st] as const;
          } catch {
            return null;
          }
        }),
      );
      const nextMap: Record<string, WorkspaceStats> = {};
      for (const entry of statEntries) {
        if (entry) nextMap[entry[0]] = entry[1];
      }
      setStatsMap(nextMap);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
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
    if (overview?.workspace.id === id) setOverview(null);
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
      const res = await api.post<{ triggered_count?: number }>(`/workspaces/${id}/analyze-all`, {});
      setNotice(`Triggered analysis for ${res.triggered_count ?? 0} repositories.`);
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
    }),
    { repos: 0, snapshots: 0 },
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Workspaces</h1>
          <p className="text-sm text-[var(--text-secondary)]">Organize repositories, run snapshots, and inspect intelligence.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <FolderPlus className="h-4 w-4" /> New Workspace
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

      {!loading && workspaces.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-[var(--text-secondary)]">Workspaces</p>
                <p className="text-2xl font-mono font-semibold mt-1">{workspaces.length}</p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary)]/10 text-[var(--primary)]">
                <FolderKanban className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-[var(--text-secondary)]">Connected Repositories</p>
                <p className="text-2xl font-mono font-semibold mt-1">{totals.repos}</p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary)]/10 text-[var(--primary)]">
                <GitBranch className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-[var(--text-secondary)]">Total Snapshots</p>
                <p className="text-2xl font-mono font-semibold mt-1">{totals.snapshots}</p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary)]/10 text-[var(--primary)]">
                <Layers className="h-5 w-5" />
              </span>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Workspace Telemetry Chart */}
      {!loading && workspaces.length > 0 && (
        <WorkspaceChartCard workspaces={workspaces} statsMap={statsMap} />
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
              <CardTitle className="text-base">{overview.workspace.name} — Hub Overview</CardTitle>
              <CardDescription>Recent repositories, risk hotspots, and audit activity</CardDescription>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setOverview(null)}>Close</Button>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <p className="text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)]">Repositories</p>
              {overview.recent_repositories.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)]">No repositories connected yet.</p>
              ) : (
                overview.recent_repositories.map((r) => (
                  <div key={r.id} className="rounded-lg border border-[var(--border)] p-2.5 text-xs space-y-1.5">
                    <div className="font-mono font-medium truncate">{r.full_name}</div>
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
                  <div key={a.id} className="rounded-lg border border-[var(--border)] p-2 text-xs">
                    <span className="font-mono text-[var(--primary)]">{a.action}</span>
                    <span className="text-[var(--text-secondary)]"> · {a.resource_type}</span>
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
