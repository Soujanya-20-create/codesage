import { Suspense } from "react";
import { RepositoriesPage } from "@/routes/RepositoriesPage";

export default function Page() {
  return (
    <Suspense fallback={<div className="p-6" />}>
      <RepositoriesPage />
    </Suspense>
  );
}
