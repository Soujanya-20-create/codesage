"use client";

import { useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth";
import { api, setAccessToken } from "@/lib/api";

export function OAuthCallbackPage() {
  const params = useParams<{ provider: string }>();
  const provider = params?.provider;
  const { refreshSession } = useAuth();
  const router = useRouter();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const ticket = new URLSearchParams(window.location.hash.slice(1)).get("ticket");
    window.history.replaceState(null, "", window.location.pathname);
    if (!ticket) {
      router.replace(`/login?error=oauth_failed&provider=${provider ?? "oauth"}`);
      return;
    }
    api.post<{ access_token: string }>("/auth/oauth/exchange", { ticket }).then(async (token) => {
      setAccessToken(token.access_token);
      return refreshSession();
    }).then((ok) => {
      router.replace(ok ? "/app" : `/login?error=oauth_failed&provider=${provider ?? "oauth"}`);
    }).catch(() => router.replace(`/login?error=oauth_failed&provider=${provider ?? "oauth"}`));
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
