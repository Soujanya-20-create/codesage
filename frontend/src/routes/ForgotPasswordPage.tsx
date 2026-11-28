"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api, ApiError } from "@/lib/api";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.post("/auth/password-reset/request", { email });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send the reset request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] p-4">
      <Card className="w-full max-w-md">
        <CardHeader><CardTitle>Reset Password</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {sent ? (
            <p className="text-sm text-[var(--text-secondary)]">If an account exists for that email, a reset link has been sent.</p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              {error && <p role="alert" className="text-sm text-[#EF4444]">{error}</p>}
              <label htmlFor="fp-email" className="text-sm font-medium">Email</label>
              <Input id="fp-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              <Button type="submit" className="w-full" disabled={submitting}>{submitting ? "Sending..." : "Send reset link"}</Button>
            </form>
          )}
          <Link href="/login" className="block text-center text-xs text-[var(--text-secondary)] hover:underline">Back to Sign in</Link>
        </CardContent>
      </Card>
    </div>
  );
}
