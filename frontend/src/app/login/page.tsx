import { Suspense } from "react";
import { LoginPage } from "@/routes/LoginPage";

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <LoginPage />
    </Suspense>
  );
}
