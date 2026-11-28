import { FloatingNavbar } from "@/components/aceternity/FloatingNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { Badge } from "@/components/ui/badge";

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text-primary)]">
      <FloatingNavbar />
      <main className="flex-1 mx-auto max-w-3xl w-full px-6 py-16 space-y-6">
        <Badge variant="secondary" className="font-mono text-xs">Legal</Badge>
        <h1 className="text-3xl font-semibold tracking-tight">Terms of Service</h1>
        <p className="text-xs text-[var(--text-secondary)]">Effective Date: 2026</p>
        <div className="space-y-4 text-sm leading-relaxed text-[var(--text-secondary)]">
          <p>RepoNexus is provided for read-only static analysis, software engineering research, and codebase comprehension on public GitHub repositories.</p>
          <p>You agree not to use RepoNexus to bypass rate limits, probe internal networks, or analyze unauthorized private repositories. Usage is subject to workspace and daily snapshot quotas.</p>
          <p>Analysis metrics, maintenance priority rankings, and AI-generated summaries are informational estimates and do not constitute a formal security certification or warranty.</p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
