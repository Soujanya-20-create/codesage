"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { GitBranch, Pin, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api, ApiError } from "@/lib/api";

interface Repository {
  id: string;
  github_owner: string;
  github_name: string;
  html_url: string;
  default_branch: string;
  description: string | null;
  access_mode: string;
  is_pinned?: boolean;
}

export function RepositoriesPage() {
  const params = useSearchParams();
  const [workspaceId, setWorkspaceId] = useState<string | null>(params?.get("workspace") ?? null);
  const [repos, setRepos] = useState<Repository[]>([]);
  const [loading, setLoading] = useState(true);
  const [githubUrl, setGithubUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadRepos = useCallback(async (wsId: string) => {
    const res = await api.get<{ items: Repository[] }>(`/workspaces/${wsId}/repositories`);
    setRepos(res.items);
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        let wsId = workspaceId;
        if (!wsId) {
          const wsRes = await api.get<{ items: { id: string }[] }>("/workspaces");
          wsId = wsRes.items[0]?.id ?? null;
          setWorkspaceId(wsId);
        }
        if (wsId) await loadRepos(wsId);
      } finally {
        setLoading(false);
      }
    })();
  }, [workspaceId, loadRepos]);

  const handleConnect = async (e: FormEvent) => {
    e.preventDefault();
    if (!workspaceId) return;
    setError(null);
    setSubmitting(true);
    try {
      await api.post(`/workspaces/${workspaceId}/repositories`, { github_url: githubUrl });
      setGithubUrl("");
      await loadRepos(workspaceId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to connect repository");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    await api.delete(`/repositories/${id}`);
    if (workspaceId) await loadRepos(workspaceId);
  };

  const handleTogglePin = async (repo: Repository) => {
    await api.patch(`/repositories/${repo.id}`, { is_pinned: !repo.is_pinned });
    if (workspaceId) await loadRepos(workspaceId);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Repositories</h1>
        <p className="text-sm text-[var(--text-secondary)]">Connect public GitHub repositories in read-only mode.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Connect Public GitHub Repository</CardTitle>
          <CardDescription>Enter an HTTPS GitHub URL (e.g. https://github.com/pallets/flask).</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleConnect} className="flex flex-col sm:flex-row gap-3">
            <Input
              placeholder="https://github.com/owner/repo"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              required
            />
            <Button type="submit" disabled={submitting || !workspaceId}>
              <Plus className="h-4 w-4" /> {submitting ? "Connecting..." : "Connect"}
            </Button>
          </form>
          {error && <p role="alert" className="mt-2 text-sm text-[#EF4444]">{error}</p>}
        </CardContent>
      </Card>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2].map((i) => <Skeleton key={i} className="h-36 w-full" />)}
        </div>
      ) : repos.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-[var(--text-secondary)]">
            No repositories connected yet. Paste a public GitHub URL above to begin.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {repos.map((r) => (
            <Card key={r.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-2">
                <div className="min-w-0">
                  <CardTitle className="flex items-center gap-2 truncate">
                    <GitBranch className="h-4 w-4 text-[var(--primary)] shrink-0" />
                    <span className="truncate">{r.github_owner}/{r.github_name}</span>
                  </CardTitle>
                  <CardDescription className="mt-1 line-clamp-2">{r.description ?? "No description"}</CardDescription>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <Button variant="ghost" size="icon" aria-label={`Pin ${r.github_name}`} onClick={() => void handleTogglePin(r)}>
                    <Pin className={`h-4 w-4 ${r.is_pinned ? "text-[var(--primary)]" : "text-[var(--text-secondary)]"}`} />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label={`Delete ${r.github_name}`} onClick={() => handleDelete(r.id)}>
                    <Trash2 className="h-4 w-4 text-[var(--text-secondary)]" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono">{r.default_branch}</Badge>
                  <Badge variant="secondary">{r.access_mode}</Badge>
                </div>
                <Button size="sm" asChild>
                  <Link href={`/app/repositories/${r.id}`}>Inspect</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
