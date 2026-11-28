"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Eye, EyeOff, GitBranch, Moon, ShieldCheck, Sparkles, Sun } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AeroShards from "@/components/AeroShards";
import OAuthButtons from "@/components/OAuthButtons";
import { BackgroundBeams } from "@/components/aceternity/BackgroundBeams";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";

export function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [gpuError, setGpuError] = useState(false);
  const { register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const router = useRouter();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 12) {
      setError("Password must be at least 12 characters.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await register(email, password, fullName);
      if (res?.dev_verification_token) {
        setDevToken(res.dev_verification_token);
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDevVerify = async () => {
    if (!devToken) return;
    setVerifying(true);
    try {
      await api.post("/auth/verify-email", { token: devToken });
      setVerified(true);
      router.push("/login");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Verification failed");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[var(--bg)] text-[var(--text-primary)]">
      {/* Left Side: Registration Form with AeroShards background */}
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
            <Link href="/login" className="text-xs font-medium text-[var(--primary)] hover:underline">
              Sign in instead
            </Link>
          </div>
        </div>

        <div className="relative z-10 mx-auto w-full max-w-md space-y-6 rounded-2xl bg-[var(--surface)]/90 backdrop-blur-md p-6 border border-[var(--border)] shadow-sm text-[var(--text-primary)]">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight">Create your workspace</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Start analyzing public GitHub repositories in read-only mode.
            </p>
          </div>

          {done ? (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#16A34A] font-medium text-sm">
                <CheckCircle2 className="h-5 w-5" /> Registration successful!
              </div>
              <p className="text-sm text-[var(--text-secondary)]">
                Check your email for the verification link before signing in.
              </p>
              {devToken && !verified && (
                <div className="rounded-xl border border-[var(--primary)]/30 bg-[var(--primary)]/10 p-3.5 space-y-2.5">
                  <p className="text-xs font-medium text-[var(--primary)]">
                    Local Dev Mode: Instant Email Verification Available
                  </p>
                  <Button size="sm" onClick={handleDevVerify} disabled={verifying} className="w-full">
                    {verifying ? "Verifying..." : "Verify Email & Continue to Sign In"}
                  </Button>
                </div>
              )}
              <Button asChild variant="outline" className="w-full">
                <Link href="/login">Go to Sign in</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div role="alert" className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3.5 text-sm text-[#EF4444]">
                  {error}
                </div>
              )}
              <OAuthButtons />
              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-[var(--border)]" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-[var(--bg)] px-3 text-[var(--text-secondary)]">Or register with email</span>
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="full-name" className="text-sm font-medium">Full name</label>
                <Input id="full-name" placeholder="Ada Lovelace" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="reg-email" className="text-sm font-medium">Work email</label>
                <Input id="reg-email" type="email" placeholder="ada@company.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="reg-password" className="text-sm font-medium">Password (min 12 chars)</label>
                <div className="relative">
                  <Input
                    id="reg-password"
                    type={showPassword ? "text" : "password"}
                    minLength={12}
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
              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? "Creating account..." : "Create account"} <ArrowRight className="h-4 w-4" />
              </Button>
              <p className="text-xs text-[var(--text-secondary)] text-center pt-1">
                By creating an account, you agree to our{" "}
                <Link href="/terms" className="underline">Terms</Link> and{" "}
                <Link href="/privacy" className="underline">Privacy Policy</Link>.
              </p>
            </form>
          )}
        </div>

        <div className="text-xs text-[var(--text-secondary)]">
          Already have an account? <Link href="/login" className="text-[var(--primary)] hover:underline">Sign in</Link>
        </div>
      </div>

      {/* Right Side: Aceternity BackgroundBeams Feature Highlight */}
      <div className="relative hidden lg:flex lg:col-span-6 flex-col justify-between overflow-hidden bg-[#09090B] p-12 text-white">
        <BackgroundBeams />
        <div className="relative z-10">
          <Badge variant="outline" className="border-[#2563EB]/40 bg-[#2563EB]/15 text-[#93C5FD] gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> Free Academic &amp; Developer Tier
          </Badge>
        </div>

        <div className="relative z-10 space-y-5 max-w-lg">
          <h2 className="text-3xl font-semibold tracking-tight leading-snug">
            From raw GitHub URL to full architectural clarity in under 60 seconds.
          </h2>
          <ul className="space-y-3 text-sm text-[#D4D4D8]">
            <li className="flex items-center gap-2.5"><ShieldCheck className="h-4 w-4 text-[#3B82F6]" /> Static AST complexity &amp; Radon maintainability index</li>
            <li className="flex items-center gap-2.5"><ShieldCheck className="h-4 w-4 text-[#3B82F6]" /> Interactive module dependency &amp; blast-radius graph</li>
            <li className="flex items-center gap-2.5"><ShieldCheck className="h-4 w-4 text-[#3B82F6]" /> Hybrid BM25 + Vector RAG with verified line citations</li>
          </ul>
        </div>

        <div className="relative z-10 text-xs text-[#A1A1AA]">
          No credit card required · Public GitHub repositories
        </div>
      </div>
    </div>
  );
}
