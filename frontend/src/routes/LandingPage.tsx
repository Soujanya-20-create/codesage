"use client";

import { useRef } from "react";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Code2,
  Compass,
  Cpu,
  GitBranch,
  Layers,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";
import { motion, useScroll, useTransform } from "motion/react";
import Link from "next/link";
import BlurText from "@/components/BlurText";
import SpotlightCard from "@/components/SpotlightCard";
import MagicBento from "@/components/MagicBento";
import DarkVeil from "@/components/DarkVeil";
import Antigravity from "@/components/Antigravity";
import Pipeline from "@/components/Pipeline";
import CenterFlow from "@/components/CenterFlow";
import { BackgroundBeams } from "@/components/aceternity/BackgroundBeams";
import { BentoGrid, BentoGridItem } from "@/components/aceternity/BentoGrid";
import { FloatingNavbar } from "@/components/aceternity/FloatingNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme";

const MAGIC_BENTO_ITEMS = [
  {
    label: "Static Engine",
    title: "AST & Cyclomatic Analysis",
    description: "Parse symbols, complexity, and maintainability across Python, TypeScript, and Go in seconds.",
    visual: "analytics" as const,
    colSpan: 2,
  },
  {
    label: "Live Workspace",
    title: "Unified Hub",
    description: "Pin repositories, inspect risk leaderboards, and launch snapshots.",
    visual: "dashboard" as const,
  },
  {
    label: "Security",
    title: "CVE & Secret Shield",
    description: "Flag hardcoded tokens and vulnerable packages before merge.",
    visual: "security" as const,
  },
  {
    label: "Architecture",
    title: "Blast Radius Graph",
    description: "Trace cross-file imports and pinpoint high-impact modules.",
    visual: "integration" as const,
  },
  {
    label: "AI Assistant",
    title: "Grounded RAG Q&A",
    description: "Every answer cites verified file paths and line ranges.",
    visual: "automation" as const,
  },
  {
    label: "Collaboration",
    title: "Team Workspaces",
    description: "Shared snapshots, audit exports, and role-scoped profiles.",
    visual: "collaboration" as const,
    colSpan: 2,
  },
];

const BENTO_ITEMS = [
  {
    title: "Hybrid RAG Code Q&A",
    description: "BM25 lexical search + ChromaDB semantic vectors fused with Reciprocal Rank Fusion and verified file:line citations.",
    icon: <Code2 className="h-4 w-4" />,
    className: "md:col-span-2",
    header: (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-[11px] text-[var(--text-secondary)] space-y-1">
        <div className="text-[var(--primary)]">$ reponexus ask &quot;Where is PKCE state verified?&quot;</div>
        <div>-&gt; Cited: app/auth/oauth.py:128-145 (verified)</div>
      </div>
    ),
  },
  {
    title: "Static AST & Radon",
    description: "Deterministic cyclomatic complexity, maintainability index, LOC, and symbol extraction.",
    icon: <Activity className="h-4 w-4" />,
    className: "md:col-span-1",
    header: (
      <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs">
        <span>CC Avg</span>
        <span className="font-semibold text-[var(--primary)]">3.4</span>
      </div>
    ),
  },
  {
    title: "Predictive Maintenance",
    description: "Transparent priority ranking combining complexity, LOC, coupling, and GitHub commit churn.",
    icon: <Cpu className="h-4 w-4" />,
    className: "md:col-span-1",
    header: (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs flex justify-between">
        <span>Priority</span>
        <Badge variant="warning">74.2</Badge>
      </div>
    ),
  },
  {
    title: "Dependency & Blast Radius",
    description: "Interactive module import graph, circular dependency detection, and downstream change impact.",
    icon: <GitBranch className="h-4 w-4" />,
    className: "md:col-span-2",
    header: (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-[11px] text-[var(--text-secondary)]">
        app/models.py -&gt; 6 direct dependents · 2 test suites · 0 cycles
      </div>
    ),
  },
  {
    title: "Security & Secret Scan",
    description: "Detects exposed keys, eval/exec, pickle.loads, and subprocess shell=True without running repo code.",
    icon: <ShieldCheck className="h-4 w-4" />,
    className: "md:col-span-2",
    header: (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-[11px] text-[#16A34A]">
        Zero-execution sandbox · SSRF IP allowlist · Secret redaction active
      </div>
    ),
  },
  {
    title: "Onboarding Roadmaps",
    description: "Generates an ordered reading path from entry points, central modules, and test suites.",
    icon: <Compass className="h-4 w-4" />,
    className: "md:col-span-1",
    header: (
      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs flex justify-between">
        <span>Steps</span>
        <span className="text-[var(--primary)]">5 stages</span>
      </div>
    ),
  },
];

const STEPS = [
  { num: "01", title: "Connect Public Repo", desc: "Paste any HTTPS GitHub URL. Verified via SSRF-safe API check in read-only mode." },
  { num: "02", title: "Immutable Snapshot", desc: "Code is pinned to the exact commit SHA, analyzed via AST/Radon, and indexed into ChromaDB." },
  { num: "03", title: "Explore, Ask & Export", desc: "Inspect dependency graphs, security findings, maintenance rankings, or export MD/JSON/CSV." },
];

const SHOWCASE_CARDS = [
  {
    src: "/images/hero-growth.jpg",
    tag: "01 · Predictive Metrics",
    title: "Measure Complexity & Risk Trajectory",
    desc: "Spot technical debt hotspots before they slow down releases using AST complexity and commit churn.",
  },
  {
    src: "/images/team-globe.jpg",
    tag: "02 · Collaborative Clarity",
    title: "Built for Engineering & Academic Teams",
    desc: "Onboard faster with automated module maps, symbol search, and exportable Markdown/JSON/CSV reports.",
  },
  {
    src: "/images/astronaut-moon.jpg",
    tag: "03 · Zero-Execution Sandbox",
    title: "Explore Untrusted Code Safely",
    desc: "Inspect any public GitHub repository with SSRF guards, tarball limits, and automatic secret redaction.",
  },
  {
    src: "/images/cloud-vision.jpg",
    tag: "04 · Grounded AI",
    title: "Citation-Verified Architecture Q&A",
    desc: "Hybrid BM25 + Vector retrieval anchors every Gemini answer to exact commit-pinned file and line ranges.",
  },
];

export function LandingPage() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const heroRef = useRef<HTMLElement>(null);
  const showcaseRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const cardY = useTransform(scrollYProgress, [0, 1], [0, -56]);
  const copyY = useTransform(scrollYProgress, [0, 1], [0, 28]);

  const { scrollYProgress: galleryProgress } = useScroll({
    target: showcaseRef,
    offset: ["start end", "end start"],
  });
  const colLeftY = useTransform(galleryProgress, [0, 1], [24, -24]);
  const colRightY = useTransform(galleryProgress, [0, 1], [-24, 24]);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[var(--bg)] text-[var(--text-primary)]">
      <FloatingNavbar />

      {/* Parallax Hero Section */}
      <section ref={heroRef} className="relative overflow-hidden pt-12 pb-20 md:pt-20 md:pb-28 bg-[var(--bg)]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-65">
          <DarkVeil color="#2563EB" lightMode={!isDark} fade={0.2} />
        </div>
        <div className="relative z-10 mx-auto max-w-6xl px-6 grid items-center gap-12 lg:grid-cols-12">
          <motion.div style={{ y: copyY }} className="space-y-6 lg:col-span-7">
            <Badge variant="outline" className="gap-1.5 border-[var(--primary)]/30 bg-[var(--primary)]/10 text-[var(--primary)] px-3 py-1">
              <Sparkles className="h-3.5 w-3.5" />
              Read-only · Commit-pinned · Zero code execution
            </Badge>

            <BlurText
              text="Repository intelligence, reimagined."
              delay={70}
              animateBy="words"
              direction="top"
              trigger="load"
              className="text-4xl font-semibold tracking-tight sm:text-6xl leading-[1.08]"
            />

            <p className="max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
              Connect any public GitHub repository to inspect AST complexity, dependency blast radius,
              security hotspots, and Gemini-powered architecture answers—strictly grounded in immutable commit snapshots.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Button size="lg" asChild>
                <Link href="/register">
                  Launch workspace <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/docs">
                  <BookOpen className="h-4 w-4" /> Read documentation
                </Link>
              </Button>
            </div>
          </motion.div>

          {/* Hero 26: Deploy Pulse Spreading Across a Network Globe */}
          <motion.div style={{ y: cardY }} className="lg:col-span-5">
            <div className="relative rounded-3xl border border-[var(--border)] bg-[var(--surface)]/95 p-5 shadow-xl backdrop-blur-md overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                <div className="flex items-center gap-2 font-mono text-xs">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary" />
                  </span>
                  <span className="font-semibold text-[var(--text-primary)]">deploy-pulse · live</span>
                </div>
                <Badge variant="secondary" className="font-mono text-[10px]">sha:8f3a19c</Badge>
              </div>

              <div className="relative my-4 flex h-[220px] items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--bg)]/70 overflow-hidden">
                <svg viewBox="0 0 260 220" className="h-full w-full" aria-label="Deploy pulse network globe">
                  <circle cx="130" cy="110" r="78" fill={isDark ? "#111115" : "#ffffff"} stroke={isDark ? "#27272a" : "#e4e4e7"} strokeWidth="1.5" />
                  <ellipse cx="130" cy="110" rx="78" ry="30" fill="none" stroke={isDark ? "#27272a" : "#e4e4e7"} strokeDasharray="3 3" />
                  <ellipse cx="130" cy="110" rx="34" ry="78" fill="none" stroke={isDark ? "#27272a" : "#e4e4e7"} strokeDasharray="3 3" />
                  <circle cx="130" cy="110" r="24" fill="none" stroke="#2563EB" strokeOpacity="0.35" strokeWidth="1.5">
                    <animate attributeName="r" from="10" to="76" dur="2.6s" repeatCount="indefinite" />
                    <animate attributeName="stroke-opacity" from="0.75" to="0" dur="2.6s" repeatCount="indefinite" />
                  </circle>
                  <circle cx="130" cy="110" r="24" fill="none" stroke="#2563EB" strokeOpacity="0.35" strokeWidth="1.5">
                    <animate attributeName="r" from="10" to="76" dur="2.6s" begin="1.3s" repeatCount="indefinite" />
                    <animate attributeName="stroke-opacity" from="0.75" to="0" dur="2.6s" begin="1.3s" repeatCount="indefinite" />
                  </circle>
                  {[
                    [130, 110, 74, 72],
                    [130, 110, 188, 76],
                    [130, 110, 82, 152],
                    [130, 110, 178, 146],
                  ].map(([x1, y1, x2, y2], idx) => (
                    <g key={idx}>
                      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#2563EB" strokeOpacity="0.35" strokeWidth="1.5" />
                      <circle cx={x2} cy={y2} r="4.5" fill="#2563EB" />
                    </g>
                  ))}
                  <circle cx="130" cy="110" r="7" fill="#2563EB" />
                </svg>
                <div className="pointer-events-none absolute bottom-2.5 inset-x-3 flex items-center justify-between text-[11px] font-mono text-zinc-600">
                  <span>4 edge analyzers</span>
                  <span className="text-primary font-semibold">99.98% sync</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-2">
                  <div className="text-[10px] text-zinc-500">Files</div>
                  <div className="font-mono text-sm font-semibold text-zinc-900">142</div>
                </div>
                <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-2">
                  <div className="text-[10px] text-zinc-500">Avg CC</div>
                  <div className="font-mono text-sm font-semibold text-zinc-900">3.4</div>
                </div>
                <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-2">
                  <div className="text-[10px] text-zinc-500">CVEs</div>
                  <div className="font-mono text-sm font-semibold text-emerald-600">0</div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* MagicBento Section directly below Hero */}
      <section className="bg-[var(--surface)] border-t border-[var(--border)] py-16">
        <div className="mx-auto max-w-6xl px-6 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <Badge variant="secondary" className="font-mono text-[11px]">Intelligence Suite</Badge>
              <h2 className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">Everything your engineering team needs</h2>
            </div>
            <p className="text-sm text-[var(--text-secondary)] max-w-md">
              Interactive deterministic analysis, dependency mapping, and citation-verified AI.
            </p>
          </div>
          <MagicBento
            items={MAGIC_BENTO_ITEMS}
            theme={isDark ? "dark" : "light"}
            glowColor="#2563EB"
            columns={4}
            rowHeight={200}
            gap={12}
            radius={20}
            enableBorderGlow
            enableSpotlight
            spotlightRadius={300}
            clickEffect
          />
        </div>
      </section>

      {/* Kinetic Engineering Marquee Strip */}
      <section className="overflow-hidden border-y border-[var(--border)] bg-[var(--contrast-bg)] py-3.5 text-white">
        <motion.div
          animate={{ x: ["0%", "-50%"] }}
          transition={{ duration: 22, repeat: Infinity, ease: "linear" }}
          className="flex whitespace-nowrap gap-8 font-mono text-xs uppercase tracking-[0.2em] text-[#A1A1AA]"
        >
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center gap-8">
              <span><span className="text-[#3B82F6]">●</span> 100% Read-Only Ingestion</span>
              <span><span className="text-[#3B82F6]">●</span> Zero Untrusted Code Execution</span>
              <span><span className="text-[#3B82F6]">●</span> Hybrid BM25 + Vector RRF</span>
              <span><span className="text-[#3B82F6]">●</span> SHA-256 Commit Pinning</span>
              <span><span className="text-[#3B82F6]">●</span> AST + Radon + Security Scan</span>
            </div>
          ))}
        </motion.div>
      </section>

      <main className="mx-auto max-w-6xl px-6 py-20 space-y-24">
        {/* Parallax Gradient Image Showcase */}
        <section id="showcase" ref={showcaseRef} className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <Badge variant="secondary" className="font-mono text-[11px]">Visual Architecture</Badge>
              <h2 className="text-3xl font-semibold tracking-tight">Designed for precision &amp; clarity</h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Explore how static analysis, predictive risk, and grounded AI unite in one cohesive workspace.
              </p>
            </div>
            <Button variant="outline" asChild>
              <Link href="/docs">Explore full docs <ArrowRight className="h-4 w-4" /></Link>
            </Button>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <motion.div style={{ y: colLeftY }} className="space-y-6">
              {SHOWCASE_CARDS.filter((_, i) => i % 2 === 0).map((item) => (
                <div
                  key={item.title}
                  className="group relative h-72 overflow-hidden rounded-3xl border border-[var(--border)] bg-[#09090B] shadow-lg"
                >
                  <img
                    src={item.src}
                    alt={item.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/55 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-6 text-white space-y-1.5">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[#60A5FA]">{item.tag}</span>
                    <h3 className="text-lg font-semibold">{item.title}</h3>
                    <p className="text-xs text-[#D4D4D8] leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </motion.div>

            <motion.div style={{ y: colRightY }} className="space-y-6 md:pt-8">
              {SHOWCASE_CARDS.filter((_, i) => i % 2 === 1).map((item) => (
                <div
                  key={item.title}
                  className="group relative h-72 overflow-hidden rounded-3xl border border-[var(--border)] bg-[#09090B] shadow-lg"
                >
                  <img
                    src={item.src}
                    alt={item.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/55 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-6 text-white space-y-1.5">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[#60A5FA]">{item.tag}</span>
                    <h3 className="text-lg font-semibold">{item.title}</h3>
                    <p className="text-xs text-[#D4D4D8] leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </motion.div>
          </div>
        </section>

        {/* Features 20: Ruled Six-Cell Grid with Live UI Fragments */}
        <section id="features" className="space-y-8">
          <div className="space-y-2 max-w-2xl">
            <Badge variant="secondary" className="font-mono text-[11px]">Platform Capabilities · Features</Badge>
            <h2 className="text-3xl font-semibold tracking-tight">Built for engineering clarity</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              A ruled six-cell intelligence grid with live deterministic metrics, citation fragments, and risk telemetry.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 border border-[var(--border)] rounded-3xl overflow-hidden bg-white divide-y md:divide-y-0 md:divide-x divide-[var(--border)]">
            {[
              {
                title: "Hybrid RAG Code Q&A",
                desc: "BM25 + ChromaDB semantic retrieval with verified file:line citations.",
                fragment: (
                  <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 font-mono text-[11px] text-zinc-700">
                    <span className="text-primary font-semibold">$ ask</span> &quot;PKCE verify&quot; → <span className="text-emerald-600">oauth.py:128</span>
                  </div>
                ),
              },
              {
                title: "Static AST & Radon",
                desc: "Cyclomatic complexity, maintainability index, and symbol graphs.",
                fragment: (
                  <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs">
                    <span className="font-mono text-zinc-600">Avg Complexity</span>
                    <span className="font-mono font-bold text-primary">2.8 · A+</span>
                  </div>
                ),
              },
              {
                title: "Blast Radius Graph",
                desc: "Trace cross-file imports and pinpoint high-fan-in modules.",
                fragment: (
                  <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-mono">
                    <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                    <span>18 dependents · depth 3</span>
                  </div>
                ),
              },
              {
                title: "Security & Secrets Audit",
                desc: "Detect CVE manifests, risky sinks, and hardcoded credentials.",
                fragment: (
                  <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-mono text-emerald-700">
                    <span>0 Critical CVEs</span>
                    <span>✓ Verified</span>
                  </div>
                ),
              },
              {
                title: "ML Hotspot Scoring",
                desc: "Prioritize refactoring targets using churn and complexity weights.",
                fragment: (
                  <div className="space-y-1.5 rounded-lg border border-zinc-200 bg-zinc-50 p-2.5">
                    <div className="flex justify-between text-[11px] font-mono"><span>app.py</span><span className="text-amber-600 font-semibold">74.2</span></div>
                    <div className="h-1.5 w-full rounded-full bg-zinc-200 overflow-hidden"><div className="h-full w-3/4 bg-primary rounded-full" /></div>
                  </div>
                ),
              },
              {
                title: "Commit-Pinned Snapshots",
                desc: "Immutable SHA-256 snapshots with instant Markdown & JSON exports.",
                fragment: (
                  <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-[11px] font-mono text-zinc-700">
                    <span>@8f3a19c</span>
                    <span className="rounded bg-primary/10 px-1.5 py-0.5 text-primary">pinned</span>
                  </div>
                ),
              },
            ].map((cell, idx) => (
              <div
                key={cell.title}
                className={`p-6 flex flex-col justify-between gap-4 bg-white hover:bg-zinc-50/70 transition-colors ${idx >= 3 ? "border-t border-[var(--border)]" : ""}`}
              >
                <div className="space-y-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-primary">0{idx + 1}</span>
                  <h3 className="text-base font-semibold text-zinc-950">{cell.title}</h3>
                  <p className="text-xs leading-relaxed text-zinc-600">{cell.desc}</p>
                </div>
                {cell.fragment}
              </div>
            ))}
          </div>
        </section>

        {/* Center Flow */}
        <CenterFlow />

        {/* How It Works */}
        <section className="space-y-8">
          <Pipeline />
          <div className="grid gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <SpotlightCard
                key={s.num}
                theme={theme}
                spotlightColor="#2563EB"
                intensity={0.16}
                className="rounded-2xl border border-[var(--border)] p-6"
              >
                <div className="space-y-3">
                  <span className="font-mono text-xs font-semibold text-[var(--primary)]">{s.num}</span>
                  <h3 className="text-base font-semibold">{s.title}</h3>
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{s.desc}</p>
                </div>
              </SpotlightCard>
            ))}
          </div>
        </section>

        {/* CTA 15: High-Contrast Enterprise & Academic Call to Action */}
        <section className="relative overflow-hidden rounded-3xl border border-[#27272A] bg-[#09090B] px-8 py-14 md:px-14 md:py-20 text-white shadow-2xl">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(37,99,235,0.28),transparent_65%)]"
          />
          <BackgroundBeams className="opacity-45" />
          <div className="relative z-10 mx-auto max-w-3xl text-center space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2563EB]/40 bg-[#2563EB]/15 px-3.5 py-1 text-xs font-mono text-[#93C5FD]">
              <span className="h-2 w-2 rounded-full bg-[#3B82F6] animate-pulse" />
              Ready in under 60 seconds · Zero untrusted code execution
            </div>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl leading-[1.1]">
              Ship safer architecture with commit-pinned clarity
            </h2>
            <p className="mx-auto max-w-xl text-sm sm:text-base text-[#A1A1AA] leading-relaxed">
              Launch a RepoNexus workspace for your GitHub repositories, inspect AST &amp; security hotspots, or talk to our team for enterprise deployment.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button size="lg" className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white" asChild>
                <Link href="/register">
                  Launch Free Workspace <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="border-[#3F3F46] bg-transparent text-white hover:bg-white/10" asChild>
                <Link href="/docs">Read Documentation</Link>
              </Button>
              <Button size="lg" variant="ghost" className="text-[#D4D4D8] hover:text-white hover:bg-white/10" asChild>
                <Link href="/contact">Contact Sales</Link>
              </Button>
            </div>
            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-[#27272A]/80 text-center max-w-lg mx-auto">
              <div>
                <p className="font-mono text-lg font-semibold text-white">100%</p>
                <p className="text-[11px] text-[#A1A1AA]">Read-Only AST</p>
              </div>
              <div>
                <p className="font-mono text-lg font-semibold text-[#60A5FA]">4 Engines</p>
                <p className="text-[11px] text-[#A1A1AA]">Parallel Pipeline</p>
              </div>
              <div>
                <p className="font-mono text-lg font-semibold text-white">SHA-256</p>
                <p className="text-[11px] text-[#A1A1AA]">Verified Citations</p>
              </div>
            </div>
          </div>
        </section>

        {/* Antigravity Interactive Field below CTA */}
        <section className="relative h-[320px] w-full overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
          <Antigravity
            colors={["#2563EB", "#60A5FA", "#1E3A8A"]}
            count={1500}
            magnetRadius={9}
            ringRadius={7}
            particleSize={0.9}
            autoAnimate
            particleShape="tetrahedron"
            lightMode={!isDark}
          />
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
            <span className="rounded-full border border-primary/25 bg-[var(--surface)]/85 px-3.5 py-1 text-[11px] font-mono font-semibold uppercase tracking-[0.18em] text-primary shadow-sm backdrop-blur-sm">
              Interactive Gravity Field
            </span>
            <p className="mt-2.5 text-sm font-medium text-[var(--text-primary)] bg-[var(--surface)]/75 px-3 py-1 rounded-full backdrop-blur-sm">
              Move or click anywhere to attract and pulse the RepoNexus particle field
            </p>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
