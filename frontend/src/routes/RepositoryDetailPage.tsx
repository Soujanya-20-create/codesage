"use client";

import { useCallback, useEffect, useState } from "react";
import { GitCompare, Play, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api";

interface Repository {
  id: string;
  github_owner: string;
  github_name: string;
  default_branch: string;
  access_mode: string;
}

interface Snapshot {
  id: string;
  commit_sha: string;
  branch: string;
  status: string;
  progress_pct?: number;
  current_step?: string | null;
  error_message?: string | null;
  file_count: number;
  created_at: string;
}

interface ComparedSnapshot {
  snapshot_id: string;
  commit_sha: string;
  file_count: number;
  total_loc: number;
  avg_complexity: number;
  high_risk_pct: number;
}

export function RepositoryDetailPage() {
  const params = useParams<{ repositoryId: string }>();
  const repositoryId = params?.repositoryId;
  const [repo, setRepo] = useState<Repository | null>(null);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [comparison, setComparison] = useState<ComparedSnapshot[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [triggering, setTriggering] = useState(false);

  const load = useCallback(async () => {
    if (!repositoryId) return;
    setLoading(true);
    try {
      const [r, s] = await Promise.all([
        api.get<Repository>(`/repositories/${repositoryId}`),
        api.get<{ items: Snapshot[] }>(`/repositories/${repositoryId}/snapshots`),
      ]);
      setRepo(r);
      setSnapshots(s.items);
    } finally {
      setLoading(false);
    }
  }, [repositoryId]);

  useEffect(() => {
    void load();
  }, [load]);

  const hasActiveSnapshot = snapshots.some((s) =>
    ["queued", "ingesting", "analyzing"].includes(s.status),
  );

  useEffect(() => {
    if (!hasActiveSnapshot) return;
    const timer = window.setInterval(() => {
      void load();
    }, 2500);
    return () => window.clearInterval(timer);
  }, [hasActiveSnapshot, load]);

  const triggerSnapshot = async () => {
    if (!repositoryId) return;
    setError(null);
    setTriggering(true);
    try {
      await api.post(`/repositories/${repositoryId}/snapshots`, {});
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to trigger snapshot");
    } finally {
      setTriggering(false);
    }
  };

  const deleteSnapshot = async (id: string) => {
    await api.delete(`/snapshots/${id}`);
    setSelectedIds((prev) => prev.filter((x) => x !== id));
    await load();
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 5 ? [...prev, id] : prev,
    );
  };

  const handleCompare = async () => {
    if (selectedIds.length < 2) return;
    setError(null);
    try {
      const res = await api.post<{ snapshots: ComparedSnapshot[] }>("/repositories/compare", {
        snapshot_ids: selectedIds,
      });
      setComparison(res.snapshots);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to compare snapshots");
    }
  };

  if (loading) {
    return <Skeleton className="h-64 w-full" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {repo ? `${repo.github_owner}/${repo.github_name}` : "Repository"}
          </h1>
          <div className="mt-1 flex items-center gap-2">
            <Badge variant="secondary">{repo?.access_mode ?? "read_only"}</Badge>
            <Badge variant="outline" className="font-mono">{repo?.default_branch}</Badge>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {selectedIds.length >= 2 && (
            <Button variant="outline" onClick={handleCompare}>
              <GitCompare className="h-4 w-4" /> Compare ({selectedIds.length})
            </Button>
          )}
          <Button onClick={triggerSnapshot} disabled={triggering}>
            <Play className="h-4 w-4" /> {triggering ? "Queueing..." : "Analyze HEAD Snapshot"}
          </Button>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-[#EF4444]">{error}</p>}

      {comparison && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Snapshot Comparison</CardTitle>
            <CardDescription>Side-by-side structural and risk metrics across selected commits.</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="border-b border-[var(--border)] text-[var(--text-secondary)]">
                <tr>
                  <th className="p-2">Commit SHA</th>
                  <th className="p-2">Files</th>
                  <th className="p-2">Total LOC</th>
                  <th className="p-2">Avg Complexity</th>
                  <th className="p-2">High Risk %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {comparison.map((c) => (
                  <tr key={c.snapshot_id}>
                    <td className="p-2">{c.commit_sha.slice(0, 12)}</td>
                    <td className="p-2">{c.file_count}</td>
                    <td className="p-2">{c.total_loc}</td>
                    <td className="p-2">{c.avg_complexity}</td>
                    <td className="p-2">{c.high_risk_pct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Snapshot History</CardTitle>
          <CardDescription>Every analysis is pinned to an immutable commit SHA. Select 2–5 completed snapshots to compare.</CardDescription>
        </CardHeader>
        <CardContent>
          {snapshots.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-[var(--text-secondary)]">No snapshots analyzed yet.</p>
              <Button variant="outline" onClick={triggerSnapshot}>Analyze HEAD Snapshot</Button>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {snapshots.map((s) => (
                <div key={s.id} className="flex flex-col py-3 gap-2">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        aria-label={`Select snapshot ${s.commit_sha.slice(0, 8)}`}
                        checked={selectedIds.includes(s.id)}
                        onChange={() => toggleSelect(s.id)}
                        className="h-4 w-4 accent-[var(--primary)] cursor-pointer"
                      />
                      <Badge variant={s.status === "completed" ? "success" : s.status === "failed" ? "destructive" : "warning"}>
                        {s.status}
                      </Badge>
                      <span className="font-mono text-xs truncate">{s.commit_sha.slice(0, 12)}</span>
                      <span className="text-xs text-[var(--text-secondary)]">{s.file_count} files</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="outline" asChild>
                        <Link href={`/app/snapshots/${s.id}`}>View</Link>
                      </Button>
                      <Button size="icon" variant="ghost" aria-label="Delete snapshot" onClick={() => deleteSnapshot(s.id)}>
                        <Trash2 className="h-4 w-4 text-[var(--text-secondary)]" />
                      </Button>
                    </div>
                  </div>
                  {["queued", "ingesting", "analyzing"].includes(s.status) && (
                    <div className="pl-7 space-y-1">
                      <div className="flex justify-between text-[11px] font-mono text-[var(--text-secondary)]">
                        <span className="capitalize">{(s.current_step ?? s.status).replace(/_/g, " ")}</span>
                        <span>{s.progress_pct ?? 5}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                        <div
                          className="h-full bg-[var(--primary)] transition-all duration-500"
                          style={{ width: `${s.progress_pct ?? 5}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {s.status === "failed" && s.error_message && (
                    <p className="pl-7 text-xs text-[#EF4444] font-mono">{s.error_message}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
