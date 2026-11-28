import {
  Activity,
  ArrowRight,
  BookOpen,
  Cpu,
  Database,
  GitBranch,
  Layers,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import Link from "next/link";
import { FloatingNavbar } from "@/components/aceternity/FloatingNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const GETTING_STARTED = [
  {
    step: "Step 1",
    title: "Create an Account & Verify Email",
    detail:
      "Register at /register with your name, email, and a 12+ character password (hashed with Argon2id). In local development mode, a one-click verification button lets you activate immediately.",
  },
  {
    step: "Step 2",
    title: "Create a Workspace & Connect a Public GitHub Repo",
    detail:
      "Inside /app, open your Personal Workspace (or create a new one) and paste any public HTTPS GitHub URL such as https://github.com/pallets/flask.",
  },
  {
    step: "Step 3",
    title: "Trigger a Commit-Pinned Snapshot",
    detail:
      "Click 'Analyze HEAD Snapshot'. RepoNexus resolves the branch HEAD commit SHA, streams the tarball safely, and runs Static Analysis, ML Risk Scoring, Symbol Parsing, and Vector Indexing.",
  },
  {
    step: "Step 4",
    title: "Explore Insights, Ask AI & Export",
    detail:
      "Inspect the Code Explorer, Dependency & Change Impact Graph, Maintenance Priority Ranking, Security Scan, Onboarding Roadmap, or export reports as Markdown, JSON, or CSV.",
  },
];

export default function DocsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text-primary)]">
      <FloatingNavbar />

      <main className="flex-1 mx-auto max-w-6xl w-full px-6 py-14 grid gap-10 lg:grid-cols-12">
        {/* Sticky Table of Contents */}
        <aside className="lg:col-span-3">
          <div className="sticky top-24 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
            <div className="flex items-center gap-2 font-semibold text-sm">
              <BookOpen className="h-4 w-4 text-[var(--primary)]" />
              Documentation
            </div>
            <nav aria-label="Docs navigation" className="flex flex-col gap-2 text-xs text-[var(--text-secondary)]">
              <a href="#getting-started" className="hover:text-[var(--primary)]">1. Getting Started</a>
              <a href="#architecture" className="hover:text-[var(--primary)]">2. System Architecture</a>
              <a href="#engines" className="hover:text-[var(--primary)]">3. Core Intelligence Engines</a>
              <a href="#formulas" className="hover:text-[var(--primary)]">4. Scoring &amp; RAG Formulas</a>
              <a href="#security" className="hover:text-[var(--primary)]">5. Security Model</a>
              <a href="#api" className="hover:text-[var(--primary)]">6. REST API Reference</a>
              <a href="#research" className="hover:text-[var(--primary)]">7. Academic Benchmarks</a>
            </nav>
            <Button size="sm" className="w-full" asChild>
              <Link href="/register">Open Live App <ArrowRight className="h-3.5 w-3.5" /></Link>
            </Button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="lg:col-span-9 space-y-14">
          {/* Header Banner */}
          <div className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[#09090B] p-8 text-white">
            <img
              src="/images/team-globe.jpg"
              alt="RepoNexus Architecture Documentation"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
            />
            <div className="relative z-10 space-y-3 max-w-2xl">
              <Badge variant="outline" className="border-[#2563EB]/40 bg-[#2563EB]/15 text-[#93C5FD] font-mono text-xs">
                Academic &amp; Engineering Guide
              </Badge>
              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
                RepoNexus Complete Documentation
              </h1>
              <p className="text-sm text-[#D4D4D8] leading-relaxed">
                A complete walkthrough from getting started to understanding every static analysis parser,
                predictive maintenance heuristic, hybrid RAG pipeline, and security boundary.
              </p>
            </div>
          </div>

          {/* 1. Getting Started */}
          <section id="getting-started" className="space-y-5 scroll-mt-24">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">1. Getting Started</h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Follow these four steps to analyze any public GitHub repository from scratch.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {GETTING_STARTED.map((item) => (
                <Card key={item.step}>
                  <CardHeader>
                    <span className="font-mono text-xs font-semibold text-[var(--primary)]">{item.step}</span>
                    <CardTitle className="text-base">{item.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {item.detail}
                  </CardContent>
                </Card>
              ))}
            </div>
          </section>

          {/* 2. System Architecture */}
          <section id="architecture" className="space-y-5 scroll-mt-24">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">2. System Architecture</h2>
              <p className="text-sm text-[var(--text-secondary)]">
                RepoNexus separates the presentation layer, API gateway, background workers, and storage into clean decoupled tiers.
              </p>
            </div>
            <Card>
              <CardContent className="p-6 space-y-4">
                <div className="grid gap-3 sm:grid-cols-4 text-center text-xs">
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1">
                    <Layers className="h-4 w-4 mx-auto text-[var(--primary)]" />
                    <div className="font-semibold">Next.js 15 UI</div>
                    <div className="text-[var(--text-secondary)]">App Router · Tailwind v4</div>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1">
                    <Terminal className="h-4 w-4 mx-auto text-[var(--primary)]" />
                    <div className="font-semibold">FastAPI Gateway</div>
                    <div className="text-[var(--text-secondary)]">Pydantic v2 · JWT Auth</div>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1">
                    <Cpu className="h-4 w-4 mx-auto text-[var(--primary)]" />
                    <div className="font-semibold">Analysis Workers</div>
                    <div className="text-[var(--text-secondary)]">Celery / Local Thread</div>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 space-y-1">
                    <Database className="h-4 w-4 mx-auto text-[var(--primary)]" />
                    <div className="font-semibold">Data &amp; Vectors</div>
                    <div className="text-[var(--text-secondary)]">PostgreSQL · ChromaDB</div>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  <strong>Commit Provenance Guarantee:</strong> Every <code className="font-mono">analysis_run</code>, <code className="font-mono">file_metric</code>, <code className="font-mono">code_symbol</code>, <code className="font-mono">ai_report</code>, and ChromaDB vector chunk is strictly bound to <code className="font-mono">(snapshot_id, commit_sha)</code>. If Gemini AI is unconfigured or unavailable, static and ML engines still complete and persist normally.
                </p>
              </CardContent>
            </Card>
          </section>

          {/* 3. Core Intelligence Engines */}
          <section id="engines" className="space-y-5 scroll-mt-24">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">3. Core Intelligence Engines</h2>
              <p className="text-sm text-[var(--text-secondary)]">
                How each engine processes repository source code without ever executing untrusted files.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[var(--primary)]" /> Static &amp; Symbol Engine
                  </CardTitle>
                  <CardDescription>static_analysis.py &amp; symbol_parser.py</CardDescription>
                </CardHeader>
                <CardContent className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  Uses Python&apos;s built-in <code className="font-mono">ast</code> and <code className="font-mono">radon</code> to measure Lines of Code (LOC), Cyclomatic Complexity (CC), and Maintainability Index (MI), while extracting functions, classes, and module imports.
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <GitBranch className="h-4 w-4 text-[var(--primary)]" /> Dependency &amp; Impact Engine
                  </CardTitle>
                  <CardDescription>dependency_graph.py</CardDescription>
                </CardHeader>
                <CardContent className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  Resolves internal imports into a directed module graph, detects circular dependencies via Depth-First Search (DFS), and estimates downstream blast radius (direct &amp; indirect dependents + related tests) via Breadth-First Search (BFS).
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Cpu className="h-4 w-4 text-[var(--primary)]" /> Hybrid RAG + Gemini AI
                  </CardTitle>
                  <CardDescription>hybrid_rag.py &amp; ai_gemini.py</CardDescription>
                </CardHeader>
                <CardContent className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  Combines BM25 keyword ranking with ChromaDB semantic vector search via Reciprocal Rank Fusion (RRF), fences untrusted code in XML tags, and verifies every cited file and line range against the snapshot.
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[var(--primary)]" /> Security &amp; Onboarding
                  </CardTitle>
                  <CardDescription>security_scan.py &amp; onboarding.py</CardDescription>
                </CardHeader>
                <CardContent className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  Scans for hardcoded AWS/GitHub keys, <code className="font-mono">eval()</code>/<code className="font-mono">exec()</code>, <code className="font-mono">pickle.loads()</code>, and <code className="font-mono">shell=True</code>, and generates a 5-stage developer onboarding roadmap.
                </CardContent>
              </Card>
            </div>
          </section>

          {/* 4. Mathematical Formulas */}
          <section id="formulas" className="space-y-5 scroll-mt-24">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">4. Scoring &amp; Retrieval Formulas</h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Transparent, explainable equations used for academic reproducibility.
              </p>
            </div>
            <Card>
              <CardContent className="p-6 space-y-4 font-mono text-xs">
                <div className="rounded-lg bg-[var(--bg)] border border-[var(--border)] p-3.5 space-y-1">
                  <div className="text-[var(--primary)] font-semibold">Maintenance Risk Score (0.0 – 1.0):</div>
                  <div>risk = 0.25 * min(LOC/500, 1) + 0.35 * min(CC/25, 1) + 0.25 * min(churn/200, 1) + 0.15 * (1 - MI/100)</div>
                </div>
                <div className="rounded-lg bg-[var(--bg)] border border-[var(--border)] p-3.5 space-y-1">
                  <div className="text-[var(--primary)] font-semibold">Maintenance Priority Ranking (0 – 100):</div>
                  <div>priority = 0.25*CC_norm + 0.20*churn_norm + 0.15*coupling_norm + 0.30*risk_pct + 0.10*size_norm</div>
                </div>
                <div className="rounded-lg bg-[var(--bg)] border border-[var(--border)] p-3.5 space-y-1">
                  <div className="text-[var(--primary)] font-semibold">Reciprocal Rank Fusion (Hybrid RAG, k=60):</div>
                  <div>RRF(chunk) = 1 / (60 + rank_BM25(chunk)) + 1 / (60 + rank_Vector(chunk))</div>
                </div>
              </CardContent>
            </Card>
          </section>

          {/* 5. Security Model */}
          <section id="security" className="space-y-4 scroll-mt-24">
            <h2 className="text-2xl font-semibold tracking-tight">5. Security Model</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              RepoNexus enforces strict SSRF DNS/IP allowlisting, streaming tarball extraction guards (blocking symlinks, hardlinks, and path traversal), Argon2id password hashing, PKCE OAuth, and 404 cross-tenant isolation.{" "}
              <Link href="/security" className="text-[var(--primary)] hover:underline">View full Security Architecture -&gt;</Link>
            </p>
          </section>

          {/* 6. API Reference */}
          <section id="api" className="space-y-4 scroll-mt-24">
            <h2 className="text-2xl font-semibold tracking-tight">6. REST API Reference (`/api/v1`)</h2>
            <Card>
              <CardContent className="p-6 font-mono text-xs space-y-2.5 text-[var(--text-secondary)]">
                <p><span className="text-[var(--primary)]">POST</span> /api/v1/auth/register · /login · /verify-email · /refresh · /logout</p>
                <p><span className="text-[var(--primary)]">GET/POST</span> /api/v1/workspaces · <span className="text-[var(--primary)]">GET</span> /api/v1/workspaces/{`{id}`}/stats</p>
                <p><span className="text-[var(--primary)]">GET/POST</span> /api/v1/workspaces/{`{id}`}/repositories · <span className="text-[var(--primary)]">POST</span> /api/v1/repositories/compare</p>
                <p><span className="text-[var(--primary)]">POST</span> /api/v1/repositories/{`{id}`}/snapshots · /snapshots/{`{id}`}/cancel · /retry</p>
                <p><span className="text-[var(--primary)]">GET</span> /api/v1/snapshots/{`{id}`}/files · /files/content · /symbols</p>
                <p><span className="text-[var(--primary)]">GET</span> /api/v1/snapshots/{`{id}`}/graph · /maintenance · /security · /onboarding · /export</p>
                <p><span className="text-[var(--primary)]">POST</span> /api/v1/snapshots/{`{id}`}/impact · /ask · /ai-summary</p>
              </CardContent>
            </Card>
          </section>

          {/* 7. Academic Benchmarks */}
          <section id="research" className="space-y-4 scroll-mt-24">
            <h2 className="text-2xl font-semibold tracking-tight">7. Academic Benchmarks (`research/`)</h2>
            <Card>
              <CardContent className="p-6 space-y-2 text-xs text-[var(--text-secondary)] font-mono">
                <p># Experiment A: BM25 vs Hybrid RRF Retrieval Evaluation</p>
                <p className="text-[var(--text-primary)]">python research/eval_hybrid_rag.py</p>
                <p className="pt-2"># Experiment B: Defect Risk Model Comparison (LR, DT, RF, GB)</p>
                <p className="text-[var(--text-primary)]">python research/train_defect_model.py</p>
              </CardContent>
            </Card>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
