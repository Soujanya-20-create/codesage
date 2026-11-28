"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, GitBranch, Lock, Moon, ShieldCheck, Sparkles, Sun } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AeroShards from "@/components/AeroShards";
import OAuthButtons from "@/components/OAuthButtons";
import { BackgroundBeams } from "@/components/aceternity/BackgroundBeams";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";

export function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [gpuError, setGpuError] = useState(false);
  const params = useSearchParams();
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const router = useRouter();

  const oauthError = params?.get("error") ? `OAuth sign-in failed (${params.get("provider") ?? "provider"}).` : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      router.push("/app");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sign in failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[var(--bg)] text-[var(--text-primary)]">
      {/* Left Side: Clean Login Setup with AeroShards background */}
      <div className="relative overflow-hidden lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 lg:p-14 bg-[var(--bg)]">
        {!gpuError && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-60">
            <AeroShards
              lightMode={!isDark}
              shardColor="#2563EB"
              accentColor="#60A5FA"
              placement="full"
              material="glass"
              markers="plus"
              count={900}
              depthOfField={0.75}
              vignette={0.25}
              mouseInteraction
              pulseOnClick
              onError={() => setGpuError(true)}
            />
          </div>
        )}
        <div className="relative z-10 flex items-center justify-between text-[var(--text-primary)]">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary)] text-white">
              <GitBranch className="h-4 w-4" />
            </span>
            <span>RepoNexus</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" aria-label="Toggle theme" onClick={toggleTheme}>
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Link href="/register" className="text-xs font-medium text-[var(--primary)] hover:underline">
              Create account
            </Link>
          </div>
        </div>

        <div className="relative z-10 mx-auto w-full max-w-md space-y-6 rounded-2xl bg-[var(--surface)]/90 backdrop-blur-md p-6 border border-[var(--border)] shadow-sm text-[var(--text-primary)]">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight">Welcome back</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Sign in to access your repository intelligence workspaces.
            </p>
          </div>

          {(error || oauthError) && (
            <div role="alert" className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3.5 text-sm text-[#EF4444]">
              {error ?? oauthError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-sm font-medium">Work Email</label>
              <Input
                id="email"
                type="email"
                placeholder="you@company.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="text-sm font-medium">Password</label>
                <Link href="/forgot-password" className="text-xs text-[var(--primary)] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••••••"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <Button type="submit" size="lg" className="flex-1" disabled={submitting}>
                {submitting ? "Signing in..." : "Sign in"} <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => {
                  setEmail("demo@reponexus.dev");
                  setPassword("DemoPassword123!");
                }}
              >
                Demo
              </Button>
            </div>
          </form>

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-[var(--border)]" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-[var(--bg)] px-3 text-[var(--text-secondary)]">Or continue with</span>
            </div>
          </div>

          <OAuthButtons />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
          <span>Protected by Argon2id + PKCE OAuth</span>
          <div className="flex gap-4">
            <Link href="/privacy" className="hover:underline">Privacy</Link>
            <Link href="/terms" className="hover:underline">Terms</Link>
          </div>
        </div>
      </div>

      {/* Right Side: 30% Black + 10% Blue Aceternity BackgroundBeams Showcase */}
      <div className="relative hidden lg:flex lg:col-span-6 flex-col justify-between overflow-hidden bg-[#09090B] p-12 text-white">
        <BackgroundBeams />
        <div className="relative z-10 flex items-center justify-between">
          <Badge variant="outline" className="border-[#2563EB]/40 bg-[#2563EB]/15 text-[#93C5FD] gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> Commit-Pinned Intelligence
          </Badge>
          <span className="font-mono text-xs text-[#A1A1AA]">v1.0 · Read-Only</span>
        </div>

        <div className="relative z-10 space-y-6 max-w-lg">
          <h2 className="text-3xl font-semibold tracking-tight leading-snug">
            Inspect architecture, blast radius, and security risk in seconds.
          </h2>
          <div className="rounded-2xl border border-[#27272A] bg-[#111114]/90 p-5 space-y-4 backdrop-blur-md">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-[#60A5FA]">POST /snapshots/8f3a19c/ask</span>
              <Badge variant="success">Verified</Badge>
            </div>
            <p className="text-sm text-[#D4D4D8] leading-relaxed">
              &ldquo;Every analysis run is pinned to an immutable commit SHA with zero repository code execution and verified file:line citations.&rdquo;
            </p>
            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#27272A] text-center">
              <div>
                <div className="font-mono text-lg font-semibold text-white">0</div>
                <div className="text-[11px] text-[#A1A1AA]">Code Executed</div>
              </div>
              <div>
                <div className="font-mono text-lg font-semibold text-[#3B82F6]">RRF</div>
                <div className="text-[11px] text-[#A1A1AA]">Hybrid RAG</div>
              </div>
              <div>
                <div className="font-mono text-lg font-semibold text-white">100%</div>
                <div className="text-[11px] text-[#A1A1AA]">SHA Grounded</div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-6 text-xs text-[#A1A1AA]">
          <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-[#3B82F6]" /> SSRF &amp; Tarball Guards</span>
          <span className="flex items-center gap-1.5"><Lock className="h-4 w-4 text-[#3B82F6]" /> Secret Redaction</span>
        </div>
      </div>
    </div>
  );
}
