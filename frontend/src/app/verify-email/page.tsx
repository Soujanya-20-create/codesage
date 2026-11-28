import { Suspense } from "react";
import { VerifyEmailPage } from "@/routes/VerifyEmailPage";

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <VerifyEmailPage />
    </Suspense>
  );
}
