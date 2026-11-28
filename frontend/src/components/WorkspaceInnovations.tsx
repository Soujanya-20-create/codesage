"use client";

import { useState, type FormEvent } from "react";
import { Activity, CheckCircle2, FileSearch, ShieldAlert, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

export function WorkspaceInnovations({ workspaces }: { workspaces: { id: string; name: string }[] }) {
  const [selectedWs, setSelectedWs] = useState(workspaces[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<
    { repository: string; file_path: string; risk_label: string; snippet: string }[]
  >([]);
  const [fitnessResult, setFitnessResult] = useState<{
    passed: boolean;
    violations: { file_path: string; cyclomatic_complexity: number; risk_score: number }[];
  } | null>(null);
  const [digest, setDigest] = useState<{
    guardrail_status: string;
    pr_guardrail_markdown: string;
    security_findings: number;
  } | null>(null);

  const wsId = selectedWs || workspaces[0]?.id || "";

  const handleSemanticSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!wsId || !query.trim()) return;
    const res = await api.get<{ results: typeof searchResults }>(
      `/innovations/workspaces/${wsId}/semantic-search?q=${encodeURIComponent(query.trim())}`,
    );
    setSearchResults(res.results);
  };

  const handleFitnessCheck = async () => {
    if (!wsId) return;
    const res = await api.post<typeof fitnessResult>(
      `/innovations/workspaces/${wsId}/fitness-check`,
      { max_complexity: 12, max_risk_score: 0.7 },
    );
    setFitnessResult(res);
  };

  const handleDigest = async () => {
    if (!wsId) return;
    const res = await api.get<typeof digest>(`/innovations/workspaces/${wsId}/digest`);
    setDigest(res);
  };

  if (workspaces.length === 0) return null;

  return (
    <Card className="border-[var(--primary)]/25">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--primary)]" />
            Workspace Innovation Lab
          </CardTitle>
          <CardDescription>
            Cross-repo semantic search, architecture fitness rules, and PR guardrail digests.
          </CardDescription>
        </div>
        <select
          aria-label="Select workspace for innovation tools"
          value={wsId}
          onChange={(e) => setSelectedWs(e.target.value)}
          className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs"
        >
          {workspaces.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <form onSubmit={handleSemanticSearch} className="flex flex-1 min-w-[240px] gap-2">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cross-repo search (e.g. Flask, oauth, Config)..."
              className="h-8 text-xs"
            />
            <Button type="submit" size="sm" variant="outline" className="h-8 text-xs">
              <FileSearch className="h-3.5 w-3.5 mr-1" /> Search Repos
            </Button>
          </form>
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => void handleFitnessCheck()}>
            <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Run Fitness Rules
          </Button>
          <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => void handleDigest()}>
            <Activity className="h-3.5 w-3.5 mr-1" /> Health Digest &amp; PR Guardrail
          </Button>
        </div>

        {searchResults.length > 0 && (
          <div className="space-y-1.5 rounded-xl border border-[var(--border)] p-3">
            <p className="text-[11px] font-mono uppercase text-[var(--text-secondary)]">
              Cross-Repo Matches ({searchResults.length})
            </p>
            {searchResults.slice(0, 5).map((r, i) => (
              <div key={i} className="flex items-center justify-between text-xs border-b last:border-b-0 border-[var(--border)] py-1.5">
                <div className="min-w-0">
                  <span className="font-mono font-medium">{r.repository}</span>
                  <span className="text-[var(--text-secondary)]"> · {r.file_path}</span>
                </div>
                <Badge variant="outline" className="font-mono text-[10px]">{r.risk_label}</Badge>
              </div>
            ))}
          </div>
        )}

        {fitnessResult && (
          <div className="rounded-xl border border-[var(--border)] p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Architecture Fitness Check (CC ≤ 12, Risk ≤ 0.70)</span>
              <Badge variant={fitnessResult.passed ? "success" : "destructive"}>
                {fitnessResult.passed ? "PASSED" : `${fitnessResult.violations.length} VIOLATIONS`}
              </Badge>
            </div>
            {fitnessResult.violations.slice(0, 4).map((v, i) => (
              <div key={i} className="flex items-center justify-between font-mono text-[11px] text-[var(--text-secondary)]">
                <span>{v.file_path}</span>
                <span>CC {v.cyclomatic_complexity} · Risk {v.risk_score}</span>
              </div>
            ))}
          </div>
        )}

        {digest && (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5 text-[var(--primary)]" /> PR Guardrail Status
              </span>
              <Badge variant={digest.guardrail_status === "PASS" ? "success" : "destructive"}>
                {digest.guardrail_status}
              </Badge>
            </div>
            <pre className="whitespace-pre-wrap font-mono text-[11px] text-[var(--text-secondary)]">
              {digest.pr_guardrail_markdown}
            </pre>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default WorkspaceInnovations;
