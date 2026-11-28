"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await api.post("/auth/password-reset/request", { email });
    setSent(true);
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
              <label htmlFor="fp-email" className="text-sm font-medium">Email</label>
              <Input id="fp-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              <Button type="submit" className="w-full">Send reset link</Button>
            </form>
          )}
          <Link href="/login" className="block text-center text-xs text-[var(--text-secondary)] hover:underline">Back to Sign in</Link>
        </CardContent>
      </Card>
    </div>
  );
}
