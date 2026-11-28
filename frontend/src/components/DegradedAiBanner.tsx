import { AlertTriangle } from "lucide-react";

export function DegradedAiBanner({ message }: { message?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-3 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-4 py-3 text-sm text-[var(--text-primary)]"
    >
      <AlertTriangle className="h-4 w-4 shrink-0 text-[#F59E0B]" />
      <span>
        {message ?? "Gemini AI comprehension is currently unavailable. Static analysis and predictive maintenance metrics remain fully available."}
      </span>
    </div>
  );
}
