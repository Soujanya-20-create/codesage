"use client";

import { useState } from "react";
import { Download, GitCompare, Radar, Sparkles, Wand2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";

export function SnapshotInnovations({
  snapshotId,
  files,
}: {
  snapshotId: string;
  files: { file_path: string; risk_label: string }[];
}) {
  const [selectedFile, setSelectedFile] = useState(files[0]?.file_path ?? "");
  const [blast, setBlast] = useState<{
    direct_dependents: string[];
    affected_count: number;
    impact_pct: number;
  } | null>(null);
  const [diff, setDiff] = useState<{ briefing: string; risk_drift: number } | null>(null);
  const [refactor, setRefactor] = useState<{ preview_markdown: string; source: string } | null>(null);
  const [playbook, setPlaybook] = useState<{
    role: string;
    steps: { title: string; file: string; minutes: number }[];
    quiz: { question: string; options: string[]; answer_index: number }[];
  } | null>(null);
  const [quizChoice, setQuizChoice] = useState<Record<number, number>>({});

  const targetFile = selectedFile || files[0]?.file_path || "";

  const runBlast = async () => {
    if (!targetFile) return;
    const res = await api.get<typeof blast>(
      `/innovations/snapshots/${snapshotId}/blast-radius?file_path=${encodeURIComponent(targetFile)}`,
    );
    setBlast(res);
  };

  const runDiff = async () => {
    const res = await api.get<typeof diff>(`/innovations/snapshots/${snapshotId}/diff`);
    setDiff(res);
  };

  const runRefactor = async () => {
    if (!targetFile) return;
    const res = await api.post<typeof refactor>(
      `/innovations/snapshots/${snapshotId}/refactor-preview`,
      { file_path: targetFile },
    );
    setRefactor(res);
  };

  const runPlaybook = async (role: string) => {
    const res = await api.get<typeof playbook>(
      `/innovations/snapshots/${snapshotId}/playbook?role=${role}`,
    );
    setPlaybook(res);
    setQuizChoice({});
  };

  const downloadSbom = async () => {
    const data = await api.get<Record<string, unknown>>(`/innovations/snapshots/${snapshotId}/sbom`);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sbom-${snapshotId.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--primary)]" />
            Snapshot Innovation Lab
          </CardTitle>
          <CardDescription>
            Simulate blast radius, diff snapshots, preview AI refactorings, export CycloneDX SBOM, and run onboarding quizzes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select file for simulation"
              value={targetFile}
              onChange={(e) => setSelectedFile(e.target.value)}
              className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 font-mono text-xs max-w-xs"
            >
              {files.map((f) => (
                <option key={f.file_path} value={f.file_path}>
                  {f.file_path} ({f.risk_label})
                </option>
              ))}
            </select>
            <Button size="sm" variant="outline" onClick={() => void runBlast()}>
              <Radar className="h-3.5 w-3.5 mr-1" /> Blast Radius
            </Button>
            <Button size="sm" variant="outline" onClick={() => void runRefactor()}>
              <Wand2 className="h-3.5 w-3.5 mr-1" /> AI Refactor Diff
            </Button>
            <Button size="sm" variant="outline" onClick={() => void runDiff()}>
              <GitCompare className="h-3.5 w-3.5 mr-1" /> Snapshot Diff
            </Button>
            <Button size="sm" variant="outline" onClick={() => void downloadSbom()}>
              <Download className="h-3.5 w-3.5 mr-1" /> CycloneDX SBOM
            </Button>
            <Button size="sm" variant="outline" onClick={() => void runPlaybook("backend")}>
              Onboarding Quiz
            </Button>
          </div>

          {blast && (
            <div className="rounded-xl border border-[var(--border)] p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Blast Radius for {targetFile}</span>
                <Badge variant="secondary">{blast.affected_count} dependents · {blast.impact_pct}% impact</Badge>
              </div>
              <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                Direct: {blast.direct_dependents.length ? blast.direct_dependents.join(", ") : "None"}
              </p>
            </div>
          )}

          {diff && (
            <div className="rounded-xl border border-[var(--border)] p-3 text-xs">
              <p className="font-semibold">Snapshot Risk Drift: {diff.risk_drift}</p>
              <p className="text-[var(--text-secondary)] mt-1">{diff.briefing}</p>
            </div>
          )}

          {refactor && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">Read-Only Refactor Preview</span>
                <Badge variant="outline">{refactor.source}</Badge>
              </div>
              <pre className="whitespace-pre-wrap font-mono text-[11px] text-[var(--text-secondary)]">
                {refactor.preview_markdown}
              </pre>
            </div>
          )}

          {playbook && (
            <div className="rounded-xl border border-[var(--border)] p-3 space-y-3 text-xs">
              <p className="font-semibold capitalize">{playbook.role} 5-Minute Onboarding Path</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {playbook.steps.map((s) => (
                  <div key={s.title} className="rounded-lg border border-[var(--border)] p-2">
                    <p className="font-medium">{s.title}</p>
                    <p className="font-mono text-[11px] text-[var(--primary)]">{s.file}</p>
                  </div>
                ))}
              </div>
              {playbook.quiz.map((q, qi) => (
                <div key={qi} className="space-y-1.5 pt-2 border-t border-[var(--border)]">
                  <p className="font-medium">{q.question}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {q.options.map((opt, oi) => {
                      const picked = quizChoice[qi];
                      const isCorrect = picked === oi && oi === q.answer_index;
                      const isWrong = picked === oi && oi !== q.answer_index;
                      return (
                        <Button
                          key={oi}
                          size="sm"
                          variant={isCorrect ? "default" : isWrong ? "destructive" : "outline"}
                          className="h-7 text-[11px]"
                          onClick={() => setQuizChoice((c) => ({ ...c, [qi]: oi }))}
                        >
                          {opt}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default SnapshotInnovations;
