"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api, ApiError } from "@/lib/api";

export function ResetPasswordPage() {
  const params = useSearchParams();
  const token = params?.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post("/auth/password-reset/confirm", { token, new_password: password });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Password reset failed");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] p-4">
      <Card className="w-full max-w-md">
        <CardHeader><CardTitle>Set New Password</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {done ? (
            <div className="space-y-3">
              <p className="text-sm text-[#22C55E]">Password updated. All previous sessions have been revoked.</p>
              <Button asChild className="w-full"><Link href="/login">Sign in</Link></Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              {error && <div role="alert" className="text-sm text-[#EF4444]">{error}</div>}
              <label htmlFor="np-pass" className="text-sm font-medium">New password (min 12 chars)</label>
              <Input id="np-pass" type="password" minLength={12} required value={password} onChange={(e) => setPassword(e.target.value)} />
              <Button type="submit" className="w-full">Update password</Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
