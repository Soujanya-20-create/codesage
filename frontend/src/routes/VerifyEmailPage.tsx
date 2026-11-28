"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, ApiError } from "@/lib/api";

export function VerifyEmailPage() {
  const params = useSearchParams();
  const token = params?.get("token");
  const [status, setStatus] = useState<"loading" | "ok" | "error">(token ? "loading" : "error");
  const [message, setMessage] = useState(token ? "Verifying email..." : "Missing verification token.");

  useEffect(() => {
    if (!token) return;
    api.post("/auth/verify-email", { token })
      .then(() => {
        setStatus("ok");
        setMessage("Your email is verified. You can now sign in.");
      })
      .catch((err) => {
        setStatus("error");
        setMessage(err instanceof ApiError ? err.message : "Verification failed.");
      });
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] p-4">
      <Card className="w-full max-w-md">
        <CardHeader><CardTitle>Email Verification</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className={status === "error" ? "text-sm text-[#EF4444]" : "text-sm text-[var(--text-secondary)]"}>{message}</p>
          <Button asChild className="w-full"><Link href="/login">Continue to Sign in</Link></Button>
        </CardContent>
      </Card>
    </div>
  );
}
