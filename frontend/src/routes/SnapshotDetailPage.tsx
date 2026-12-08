"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Compass,
  Download,
  ExternalLink,
  FileCode2,
  GitBranch,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Wrench,
  XCircle,
} from "lucide-react";
import { useParams } from "next/navigation";
import { DegradedAiBanner } from "@/components/DegradedAiBanner";
import { DependencyGraphView } from "@/components/DependencyGraphView";
import CallChip from "@/components/CallChip";
import SnapshotInnovations from "@/components/SnapshotInnovations";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, ApiError, getAccessToken } from "@/lib/api";

interface AnalysisRun {
  id: string;
  engine_type: string;
  status: string;
  summary_json: Record<string, unknown> | null;
}

interface Snapshot {
  id: string;
  repository_id: string;
  commit_sha: string;
  branch: string;
  status: string;
  progress_pct?: number;
  current_step?: string | null;
  error_message?: string | null;
  language_stats_json?: Record<string, number> | null;
  file_count: number;
  analysis_runs: AnalysisRun[];
}

interface FileMetric {
  id: string;
  file_path: string;
  language: string;
  loc: number;
  cyclomatic_complexity: number;
  maintainability_index: number | null;
  churn_score: number;
  maintenance_risk_score: number;
  risk_label: string;
}

interface CodeSymbol {
  id: string;
  name: string;
  kind: string;
  start_line: number;
  end_line: number;
}

interface FileContent {
  file_path: string;
  language: string;
  loc: number;
  commit_sha: string;
  content: string;
  imports: string[];
  symbols: CodeSymbol[];
}

interface AIReport {
  id: string;
  report_type: string;
  question_text: string | null;
  content_markdown: string;
  citations_json: { file_path: string; start_line: number; end_line: number; verified?: boolean }[];
}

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

interface DependencyGraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
  circular_dependencies: string[][];
}

interface ImpactResult {
  target_file: string;
  direct_dependents: string[];
  indirect_dependents: string[];
  related_tests: string[];
  disclaimer: string;
}

interface SecurityFinding {
  severity: string;
  title: string;
  file_path: string;
  line: number;
  snippet: string;
  remediation: string;
}

interface MaintenanceItem {
  file_path: string;
  priority_score: number;
  risk_label: string;
  reasons: string[];
}

interface OnboardingStep {
  order: number;
  title: string;
  description: string;
  files: string[];
}

export function SnapshotDetailPage() {
  const params = useParams<{ snapshotId: string }>();
  const snapshotId = params?.snapshotId;
  const [activeTab, setActiveTab] = useState("overview");
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [files, setFiles] = useState<FileMetric[]>([]);
  const [reports, setReports] = useState<AIReport[]>([]);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [sortBy, setSortBy] = useState("maintenance_risk_score");
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [fileFilter, setFileFilter] = useState("");
  const [symbolQuery, setSymbolQuery] = useState("");
  const [symbolResults, setSymbolResults] = useState<(CodeSymbol & { file_path: string })[]>([]);
  const [repoHtmlUrl, setRepoHtmlUrl] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<FileContent | null>(null);
  const [highlightLine, setHighlightLine] = useState<number | null>(null);
  const [question, setQuestion] = useState("");
  const [aiError, setAiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  // Phase 4-6 states
  const [graphData, setGraphData] = useState<DependencyGraphData | null>(null);
  const [impactTarget, setImpactTarget] = useState("");
  const [impactResult, setImpactResult] = useState<ImpactResult | null>(null);
  const [securityFindings, setSecurityFindings] = useState<SecurityFinding[] | null>(null);
  const [maintenanceData, setMaintenanceData] = useState<{ formula: string; items: MaintenanceItem[] } | null>(null);
  const [onboardingSteps, setOnboardingSteps] = useState<OnboardingStep[] | null>(null);

  const loadData = useCallback(async () => {
    if (!snapshotId) return;
    try {
      const [snap, fRes, rRes] = await Promise.all([
        api.get<Snapshot>(`/snapshots/${snapshotId}`),
        api.get<{ items: FileMetric[] }>(`/snapshots/${snapshotId}/files?sort_by=${sortBy}`),
        api.get<{ items: AIReport[] }>(`/snapshots/${snapshotId}/reports`),
      ]);
      setSnapshot(snap);
      setFiles(fRes.items);
      setReports(rRes.items);
      if (snap.repository_id && !repoHtmlUrl) {
        api
          .get<{ html_url: string }>(`/repositories/${snap.repository_id}`)
          .then((r) => setRepoHtmlUrl(r.html_url))
          .catch(() => {});
      }
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : "Could not load this snapshot.");
    } finally {
      setLoading(false);
    }
  }, [snapshotId, sortBy, repoHtmlUrl]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // shortcut: REST polling with 3s interval while job is active, upgrade to SSE/WebSocket if long-running jobs exceed comfortable polling load
  useEffect(() => {
    if (!snapshot || !["queued", "ingesting", "analyzing"].includes(snapshot.status)) return;
    const timer = setInterval(() => void loadData(), 3000);
    return () => clearInterval(timer);
  }, [snapshot, loadData]);

  useEffect(() => {
    if (!snapshotId || snapshot?.status !== "completed") return;
    if (activeTab === "dependencies" && !graphData) {
      api.get<DependencyGraphData>(`/snapshots/${snapshotId}/graph`).then(setGraphData).catch(() => {});
    } else if (activeTab === "security" && !securityFindings) {
      api
        .get<{ items: SecurityFinding[] }>(`/snapshots/${snapshotId}/security`)
        .then((r) => setSecurityFindings(r.items))
        .catch(() => {});
    } else if (activeTab === "maintenance" && !maintenanceData) {
      api
        .get<{ formula: string; items: MaintenanceItem[] }>(`/snapshots/${snapshotId}/maintenance`)
        .then(setMaintenanceData)
        .catch(() => {});
    } else if (activeTab === "onboarding" && !onboardingSteps) {
      api
        .get<{ steps: OnboardingStep[] }>(`/snapshots/${snapshotId}/onboarding`)
        .then((r) => setOnboardingSteps(r.steps))
        .catch(() => {});
    }
  }, [activeTab, snapshotId, snapshot?.status, graphData, securityFindings, maintenanceData, onboardingSteps]);

  const openFile = async (path: string, line?: number) => {
    if (!snapshotId) return;
    setSelectedPath(path);
    setHighlightLine(line ?? null);
    setActiveTab("code");
    const res = await api.get<FileContent>(`/snapshots/${snapshotId}/files/content?path=${encodeURIComponent(path)}`);
    setFileContent(res);
  };

  const searchSymbols = async (e: FormEvent) => {
    e.preventDefault();
    if (!snapshotId || !symbolQuery.trim()) {
      setSymbolResults([]);
      return;
    }
    const res = await api.get<{ items: (CodeSymbol & { file_path: string })[] }>(
      `/snapshots/${snapshotId}/symbols?q=${encodeURIComponent(symbolQuery.trim())}`,
    );
    setSymbolResults(res.items);
  };

  const handleAnalyzeImpact = async (targetPath: string) => {
    if (!snapshotId || !targetPath.trim()) return;
    setImpactTarget(targetPath);
    const res = await api.post<ImpactResult>(`/snapshots/${snapshotId}/impact`, { file_path: targetPath.trim() });
    setImpactResult(res);
  };

  const handleExport = async (format: "markdown" | "json" | "csv") => {
    if (!snapshotId || !snapshot) return;
    const token = getAccessToken();
    const resp = await fetch(`${api.baseUrl}/snapshots/${snapshotId}/export?format=${format}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: "include",
    });
    if (!resp.ok) return;
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const ext = format === "markdown" ? "md" : format;
    a.href = url;
    a.download = `codesage-${snapshot.commit_sha.slice(0, 8)}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCancel = async () => {
    if (!snapshotId) return;
    await api.post(`/snapshots/${snapshotId}/cancel`);
    await loadData();
  };

  const handleRetry = async () => {
    if (!snapshotId) return;
    setRetryError(null);
    setRetrying(true);
    try {
      await api.post(`/snapshots/${snapshotId}/retry`);
      await loadData();
    } catch (err) {
      setRetryError(err instanceof ApiError ? err.message : "Could not restart analysis. Please try again.");
    } finally {
      setRetrying(false);
    }
  };

  const handleAsk = async (e: FormEvent) => {
    e.preventDefault();
    if (!snapshotId || !question.trim()) return;
    setAiError(null);
    setAsking(true);
    try {
      await api.post(`/snapshots/${snapshotId}/ask`, { question });
      setQuestion("");
      await loadData();
    } catch (err) {
      setAiError(err instanceof ApiError ? err.message : "AI query failed");
    } finally {
      setAsking(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (loadError) return <section className="space-y-4 rounded-xl border border-[var(--border)] p-6">
    <h1 className="text-xl font-semibold">Snapshot unavailable</h1><p role="alert">{loadError}</p>
    <Button onClick={() => void loadData()}>Try again</Button> <a className="underline" href="/app/repositories">Browse repositories</a>
  </section>;

  const isRunning = Boolean(snapshot && ["queued", "ingesting", "analyzing"].includes(snapshot.status));
  const canRetry = Boolean(snapshot && ["failed", "cancelled"].includes(snapshot.status));
  const aiDegraded = Boolean(aiError) || snapshot?.analysis_runs?.some((r) => r.engine_type === "ai" && r.status === "degraded_llm");
  const archReport = reports.find((r) => r.report_type === "architecture");
  const qaReports = reports.filter((r) => r.report_type === "qa");
  const filteredFiles = files.filter((f) => f.file_path.toLowerCase().includes(fileFilter.toLowerCase()));
  const lowRiskCount = files.filter((f) => f.risk_label === "low").length;
  const medRiskCount = files.filter((f) => f.risk_label === "medium").length;
  const highRiskCount = files.filter((f) => f.risk_label === "high").length;
  const totalRiskCount = Math.max(files.length, 1);
  const totalLoc = files.reduce((acc, f) => acc + f.loc, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Snapshot Analysis</h1>
          <div className="mt-1 flex items-center gap-2">
            <Badge variant={snapshot?.status === "completed" ? "success" : snapshot?.status === "failed" ? "destructive" : "warning"}>
              {snapshot?.status}
            </Badge>
            <span className="font-mono text-xs text-[var(--text-secondary)]">{snapshot?.commit_sha}</span>
            {isRunning && (
              <span className="text-xs text-[var(--text-secondary)]">
                {snapshot?.current_step ?? "working"} ({snapshot?.progress_pct ?? 0}%)
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {snapshot?.status === "completed" && (
            <>
              <Button size="sm" variant="outline" onClick={() => void handleExport("markdown")}>
                <Download className="h-4 w-4" /> Export MD
              </Button>
              <Button size="sm" variant="outline" onClick={() => void handleExport("json")}>
                <Download className="h-4 w-4" /> JSON
              </Button>
              <Button size="sm" variant="outline" onClick={() => void handleExport("csv")}>
                <Download className="h-4 w-4" /> CSV
              </Button>
            </>
          )}
          {isRunning && (
            <Button size="sm" variant="outline" onClick={handleCancel}>
              <XCircle className="h-4 w-4" /> Cancel
            </Button>
          )}
          {canRetry && (
            <Button size="sm" onClick={() => void handleRetry()} disabled={retrying}>
              <RotateCcw className="h-4 w-4" /> {retrying ? "Retrying…" : "Retry Analysis"}
            </Button>
          )}
        </div>
      </div>

      {snapshot?.status === "failed" && <div role="alert" className="rounded-lg border border-red-500/25 bg-red-500/5 px-4 py-3 text-sm text-red-700 dark:text-red-300">
        Analysis failed{snapshot.error_message ? `: ${snapshot.error_message}` : ". Please retry this snapshot."}
      </div>}
      {retryError && <div role="alert" className="rounded-lg border border-red-500/25 bg-red-500/5 px-4 py-3 text-sm text-red-700 dark:text-red-300">{retryError}</div>}

      {aiDegraded && <DegradedAiBanner message={aiError ?? undefined} />}

      {isRunning && (
        <Card className="border-[var(--primary)]/30 bg-[var(--primary)]/5">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--primary)] capitalize">
                Pipeline: {snapshot?.current_step?.replace("_", " ") ?? "queued"}
              </span>
              <span className="font-mono font-semibold">{snapshot?.progress_pct ?? 0}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-elevated)]">
              <div
                className="h-full bg-[var(--primary)] transition-all duration-500"
                style={{ width: `${snapshot?.progress_pct ?? 5}%` }}
              />
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="code">Code Explorer</TabsTrigger>
          <TabsTrigger value="dependencies">Dependencies</TabsTrigger>
          <TabsTrigger value="maintenance">Maintenance</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="onboarding">Onboarding</TabsTrigger>
          <TabsTrigger value="risk">File Metrics</TabsTrigger>
          <TabsTrigger value="qa">AI Q&amp;A</TabsTrigger>
          <TabsTrigger value="innovations">Innovation Lab</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 space-y-4">
          {snapshot?.analysis_runs && snapshot.analysis_runs.length > 0 && (
            <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
              <span className="text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] mr-1">
                Engines
              </span>
              {snapshot.analysis_runs.map((run) => {
                const status =
                  run.status === "completed"
                    ? "done"
                    : run.status === "failed"
                    ? "error"
                    : run.status === "running"
                    ? "running"
                    : "idle";
                const icon =
                  run.engine_type === "security"
                    ? "search"
                    : run.engine_type === "rag"
                    ? "file"
                    : run.engine_type === "risk"
                    ? "edit"
                    : "terminal";
                return (
                  <CallChip
                    key={run.id}
                    icon={icon}
                    name={run.engine_type}
                    argument={run.status}
                    status={status}
                    surfaceColor="#18181b"
                    color="#ffffff"
                    doneColor="#22c55e"
                    errorColor="#ef4444"
                    showTimer={status === "running"}
                    onRetry={status === "error" ? handleRetry : undefined}
                  />
                );
              })}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader><CardTitle className="text-sm text-[var(--text-secondary)]">Analyzed Files</CardTitle></CardHeader>
              <CardContent className="text-2xl font-mono font-semibold">{snapshot?.file_count ?? 0}</CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm text-[var(--text-secondary)]">High Risk Files</CardTitle></CardHeader>
              <CardContent className="text-2xl font-mono font-semibold text-[#EF4444]">
                {files.filter((f) => f.risk_label === "high").length}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm text-[var(--text-secondary)]">Total LOC</CardTitle></CardHeader>
              <CardContent className="text-2xl font-mono font-semibold">
                {totalLoc}
              </CardContent>
            </Card>
          </div>
          {files.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Maintenance Risk Distribution</CardTitle>
                <CardDescription>Proportion of files across Low, Medium, and High risk tiers.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--surface-elevated)]">
                  <div className="bg-[#16A34A]" style={{ width: `${(lowRiskCount / totalRiskCount) * 100}%` }} />
                  <div className="bg-[#D97706]" style={{ width: `${(medRiskCount / totalRiskCount) * 100}%` }} />
                  <div className="bg-[#DC2626]" style={{ width: `${(highRiskCount / totalRiskCount) * 100}%` }} />
                </div>
                <div className="flex flex-wrap gap-4 text-xs font-mono text-[var(--text-secondary)]">
                  <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#16A34A]" /> Low: {lowRiskCount}</span>
                  <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" /> Medium: {medRiskCount}</span>
                  <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" /> High: {highRiskCount}</span>
                </div>
              </CardContent>
            </Card>
          )}
          {snapshot?.language_stats_json && Object.keys(snapshot.language_stats_json).length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-sm">Languages (LOC)</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {Object.entries(snapshot.language_stats_json).map(([lang, loc]) => (
                  <Badge key={lang} variant="secondary" className="font-mono">
                    {lang}: {loc}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          )}
          {archReport && (
            <Card>
              <CardHeader><CardTitle>Architecture Summary</CardTitle></CardHeader>
              <CardContent className="whitespace-pre-wrap text-sm">{archReport.content_markdown}</CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="code" className="mt-4 space-y-4">
          <form onSubmit={searchSymbols} className="flex gap-2">
            <Input
              placeholder="Search functions or classes across snapshot..."
              value={symbolQuery}
              onChange={(e) => setSymbolQuery(e.target.value)}
            />
            <Button type="submit" variant="outline">
              <Search className="h-4 w-4" /> Find Symbols
            </Button>
          </form>
          {symbolResults.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {symbolResults.map((sym) => (
                <button
                  key={sym.id}
                  type="button"
                  onClick={() => void openFile(sym.file_path, sym.start_line)}
                  className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 font-mono text-xs hover:border-[var(--primary)] cursor-pointer"
                >
                  {sym.kind} {sym.name} ({sym.file_path}:{sym.start_line})
                </button>
              ))}
            </div>
          )}
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-4">
              <CardHeader className="space-y-2">
                <CardTitle className="text-sm">Files ({filteredFiles.length})</CardTitle>
                <Input placeholder="Filter files..." value={fileFilter} onChange={(e) => setFileFilter(e.target.value)} />
              </CardHeader>
              <CardContent className="max-h-[520px] overflow-y-auto space-y-1">
                {filteredFiles.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => void openFile(f.file_path)}
                    className={`w-full flex items-center justify-between gap-2 rounded px-2 py-1.5 text-left font-mono text-xs cursor-pointer ${
                      selectedPath === f.file_path ? "bg-[var(--primary)]/15 text-[var(--primary)]" : "hover:bg-[var(--surface-elevated)]"
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{f.file_path}</span>
                    </span>
                    <span className="shrink-0 text-[10px] text-[var(--text-secondary)]">CC {f.cyclomatic_complexity}</span>
                  </button>
                ))}
              </CardContent>
            </Card>

            <Card className="lg:col-span-8">
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle className="font-mono text-sm truncate">{fileContent?.file_path ?? "Select a file to inspect (read-only)"}</CardTitle>
                <div className="flex items-center gap-2">
                  {fileContent && <Badge variant="outline">{fileContent.language}</Badge>}
                  {fileContent && repoHtmlUrl && snapshot && (
                    <a
                      href={`${repoHtmlUrl}/blob/${snapshot.commit_sha}/${fileContent.file_path}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-[var(--primary)] hover:underline"
                    >
                      GitHub <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {fileContent ? (
                  <>
                    {fileContent.imports.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-[var(--text-secondary)]">Imports:</span>
                        {fileContent.imports.map((imp) => (
                          <Badge key={imp} variant="secondary" className="font-mono text-[10px]">{imp}</Badge>
                        ))}
                      </div>
                    )}
                    {fileContent.symbols.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {fileContent.symbols.map((sym) => (
                          <button
                            key={sym.id}
                            type="button"
                            onClick={() => setHighlightLine(sym.start_line)}
                            className="rounded border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-xs hover:border-[var(--primary)] cursor-pointer"
                          >
                            {sym.kind} {sym.name}:{sym.start_line}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="max-h-[460px] overflow-auto rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs">
                      {fileContent.content.split("\n").map((line, i) => {
                        const lineNum = i + 1;
                        return (
                          <div
                            key={lineNum}
                            className={`flex gap-4 px-1 ${highlightLine === lineNum ? "bg-[var(--primary)]/20" : ""}`}
                          >
                            <span className="w-10 shrink-0 select-none text-right text-[var(--text-secondary)]">{lineNum}</span>
                            <span className="whitespace-pre">{line}</span>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-[var(--text-secondary)] py-12 text-center">Choose a file from the tree to view source code and symbols.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="dependencies" className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <GitBranch className="h-4 w-4 text-[var(--primary)]" /> Internal Dependency Graph
                </CardTitle>
                <CardDescription>
                  {graphData
                    ? `${graphData.nodes.length} modules, ${graphData.edges.length} internal edges, ${graphData.circular_dependencies.length} cycles`
                    : "Loading dependency graph..."}
                </CardDescription>
              </CardHeader>
              <CardContent className="max-h-[540px] overflow-y-auto space-y-3">
                {graphData && (
                  <DependencyGraphView
                    nodes={graphData.nodes}
                    edges={graphData.edges}
                    selectedFile={impactTarget}
                    onSelectNode={(fp) => void handleAnalyzeImpact(fp)}
                  />
                )}
                {graphData?.circular_dependencies && graphData.circular_dependencies.length > 0 && (
                  <div className="rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs space-y-1">
                    <p className="font-semibold text-[#F59E0B]">Circular Dependencies Detected:</p>
                    {graphData.circular_dependencies.map((cyc, idx) => (
                      <p key={idx} className="font-mono">{cyc.join(" -> ")}</p>
                    ))}
                  </div>
                )}
                {graphData?.edges.slice(0, 60).map((edge, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 rounded border border-[var(--border)] px-2.5 py-1.5 font-mono text-xs">
                    <button type="button" onClick={() => void handleAnalyzeImpact(edge.source)} className="truncate hover:text-[var(--primary)] cursor-pointer">
                      {edge.source}
                    </button>
                    <span className="text-[var(--text-secondary)] shrink-0">-&gt;</span>
                    <button type="button" onClick={() => void handleAnalyzeImpact(edge.target)} className="truncate hover:text-[var(--primary)] cursor-pointer">
                      {edge.target}
                    </button>
                  </div>
                ))}
                {graphData && graphData.edges.length === 0 && (
                  <p className="text-sm text-[var(--text-secondary)]">No internal import edges detected.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Change Impact Analysis</CardTitle>
                <CardDescription>Select a file or enter a path to estimate downstream blast radius.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleAnalyzeImpact(impactTarget);
                  }}
                  className="flex gap-2"
                >
                  <Input
                    placeholder="e.g. app/models.py"
                    value={impactTarget}
                    onChange={(e) => setImpactTarget(e.target.value)}
                  />
                  <Button type="submit" variant="outline">Analyze Impact</Button>
                </form>
                {impactResult && (
                  <div className="space-y-3 text-xs">
                    <p className="text-[var(--text-secondary)]">{impactResult.disclaimer}</p>
                    <div>
                      <p className="font-semibold mb-1">Direct Dependents ({impactResult.direct_dependents.length})</p>
                      <div className="flex flex-wrap gap-1.5">
                        {impactResult.direct_dependents.map((d) => (
                          <Badge key={d} variant="warning" className="font-mono">{d}</Badge>
                        ))}
                        {impactResult.direct_dependents.length === 0 && <span className="text-[var(--text-secondary)]">None</span>}
                      </div>
                    </div>
                    <div>
                      <p className="font-semibold mb-1">Indirect Dependents ({impactResult.indirect_dependents.length})</p>
                      <div className="flex flex-wrap gap-1.5">
                        {impactResult.indirect_dependents.map((d) => (
                          <Badge key={d} variant="secondary" className="font-mono">{d}</Badge>
                        ))}
                        {impactResult.indirect_dependents.length === 0 && <span className="text-[var(--text-secondary)]">None</span>}
                      </div>
                    </div>
                    <div>
                      <p className="font-semibold mb-1">Related Tests ({impactResult.related_tests.length})</p>
                      <div className="flex flex-wrap gap-1.5">
                        {impactResult.related_tests.map((t) => (
                          <Badge key={t} variant="outline" className="font-mono">{t}</Badge>
                        ))}
                        {impactResult.related_tests.length === 0 && <span className="text-[var(--text-secondary)]">None</span>}
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="maintenance" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Wrench className="h-4 w-4 text-[var(--primary)]" /> Maintenance Priority Ranking
              </CardTitle>
              <CardDescription>{maintenanceData?.formula ?? "Loading heuristic ranking..."}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {maintenanceData?.items.map((item) => (
                <div key={item.file_path} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border)] p-3">
                  <div className="space-y-1">
                    <button
                      type="button"
                      onClick={() => void openFile(item.file_path)}
                      className="font-mono text-xs font-semibold hover:text-[var(--primary)] cursor-pointer"
                    >
                      {item.file_path}
                    </button>
                    <p className="text-xs text-[var(--text-secondary)]">{item.reasons.join(" · ")}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-semibold">{item.priority_score}</span>
                    <Badge variant={item.risk_label === "high" ? "destructive" : item.risk_label === "medium" ? "warning" : "success"}>
                      {item.risk_label}
                    </Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldAlert className="h-4 w-4 text-[#EF4444]" /> Static Security Scan Findings
              </CardTitle>
              <CardDescription>
                {securityFindings ? `${securityFindings.length} potential issues detected (read-only pattern + AST scan)` : "Loading security findings..."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {securityFindings && securityFindings.length === 0 && (
                <p className="text-sm text-[var(--text-secondary)]">No secrets or unsafe execution patterns detected.</p>
              )}
              {securityFindings?.map((f, idx) => (
                <div key={idx} className="rounded-md border border-[var(--border)] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-medium text-sm">
                      <AlertTriangle className="h-4 w-4 text-[#F59E0B]" /> {f.title}
                    </span>
                    <Badge variant={f.severity === "critical" || f.severity === "high" ? "destructive" : "warning"}>
                      {f.severity}
                    </Badge>
                  </div>
                  <button
                    type="button"
                    onClick={() => void openFile(f.file_path, f.line)}
                    className="font-mono text-xs text-[var(--primary)] hover:underline cursor-pointer"
                  >
                    {f.file_path}:{f.line}
                  </button>
                  <pre className="rounded bg-[var(--bg)] p-2 font-mono text-xs overflow-x-auto">{f.snippet}</pre>
                  <p className="text-xs text-[var(--text-secondary)]">{f.remediation}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="onboarding" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Compass className="h-4 w-4 text-[var(--primary)]" /> Developer Onboarding Roadmap
              </CardTitle>
              <CardDescription>Recommended reading path generated from entry points, central modules, and tests.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {onboardingSteps?.map((step) => (
                <div key={step.order} className="rounded-md border border-[var(--border)] p-4 space-y-2">
                  <h3 className="font-semibold text-sm">
                    {step.order}. {step.title}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">{step.description}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {step.files.map((fp) => (
                      <button
                        key={fp}
                        type="button"
                        onClick={() => void openFile(fp)}
                        className="rounded border border-[var(--border)] bg-[var(--surface-elevated)] px-2 py-1 font-mono text-xs hover:border-[var(--primary)] cursor-pointer"
                      >
                        {fp}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="risk" className="mt-4 space-y-3">
          <div className="flex items-center justify-end gap-2">
            <label htmlFor="sort-by" className="text-xs text-[var(--text-secondary)]">Sort by:</label>
            <select
              id="sort-by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs"
            >
              <option value="maintenance_risk_score">Risk Score</option>
              <option value="cyclomatic_complexity">Complexity</option>
              <option value="loc">LOC</option>
              <option value="churn_score">Churn</option>
              <option value="file_path">File Path</option>
            </select>
          </div>
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[var(--border)] text-xs text-[var(--text-secondary)]">
                  <tr>
                    <th className="p-3">File</th>
                    <th className="p-3">LOC</th>
                    <th className="p-3">CC</th>
                    <th className="p-3">Churn</th>
                    <th className="p-3">Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] font-mono text-xs">
                  {files.map((f) => (
                    <tr key={f.id}>
                      <td className="p-3">{f.file_path}</td>
                      <td className="p-3">{f.loc}</td>
                      <td className="p-3">{f.cyclomatic_complexity}</td>
                      <td className="p-3">{f.churn_score}</td>
                      <td className="p-3">
                        <Badge variant={f.risk_label === "high" ? "destructive" : f.risk_label === "medium" ? "warning" : "success"}>
                          {(f.maintenance_risk_score * 100).toFixed(0)}% ({f.risk_label})
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="qa" className="mt-4 space-y-4">
          <form onSubmit={handleAsk} className="flex gap-2">
            <Input
              placeholder="Ask a question grounded in this commit snapshot..."
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              required
            />
            <Button type="submit" disabled={asking}>
              <Send className="h-4 w-4" /> {asking ? "Asking..." : "Ask"}
            </Button>
          </form>
          <div className="space-y-3">
            {qaReports.map((r) => (
              <Card key={r.id}>
                <CardHeader><CardTitle className="text-sm">{r.question_text}</CardTitle></CardHeader>
                <CardContent className="space-y-3 text-sm whitespace-pre-wrap">
                  <p>{r.content_markdown}</p>
                  {r.citations_json.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {r.citations_json.map((c, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => void openFile(c.file_path, c.start_line)}
                          className="rounded border border-[var(--border)] px-2 py-0.5 font-mono text-xs hover:border-[var(--primary)] cursor-pointer"
                        >
                          {c.file_path}:{c.start_line}-{c.end_line}
                        </button>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="innovations" className="mt-4">
          {snapshot && <SnapshotInnovations snapshotId={snapshot.id} files={files} />}
        </TabsContent>
      </Tabs>
    </div>
  );
}
