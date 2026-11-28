"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth";

export function OAuthCallbackPage() {
  const params = useParams<{ provider: string }>();
  const provider = params?.provider;
  const { refreshSession } = useAuth();
  const router = useRouter();

  useEffect(() => {
    refreshSession().then((ok) => {
      router.replace(ok ? "/app" : `/login?error=oauth_failed&provider=${provider ?? "oauth"}`);
    });
  }, [provider, refreshSession, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] p-6">
      <div className="w-64 space-y-3 text-center">
        <Skeleton className="h-6 w-full" />
        <p className="text-sm text-[var(--text-secondary)]">Completing {provider} sign-in...</p>
      </div>
    </div>
  );
}
