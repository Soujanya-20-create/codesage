import { Suspense } from "react";
import { ResetPasswordPage } from "@/routes/ResetPasswordPage";

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <ResetPasswordPage />
    </Suspense>
  );
}
