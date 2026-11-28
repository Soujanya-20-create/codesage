import { FloatingNavbar } from "@/components/aceternity/FloatingNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { Badge } from "@/components/ui/badge";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text-primary)]">
      <FloatingNavbar />
      <main className="flex-1 mx-auto max-w-3xl w-full px-6 py-16 space-y-6">
        <Badge variant="secondary" className="font-mono text-xs">Legal</Badge>
        <h1 className="text-3xl font-semibold tracking-tight">Privacy Policy</h1>
        <p className="text-xs text-[var(--text-secondary)]">Effective Date: 2026</p>
        <div className="space-y-4 text-sm leading-relaxed text-[var(--text-secondary)]">
          <p>RepoNexus collects only the account information required to authenticate your workspace (email address, full name, and OAuth provider identifier when using Google or GitHub sign-in).</p>
          <p>Repositories analyzed in RepoNexus are public GitHub repositories accessed in read-only mode. Secrets detected in source files are automatically redacted before storage, logging, or AI prompt construction.</p>
          <p>You can revoke active sessions or permanently delete your account—along with all workspaces, snapshots, metrics, and vector embeddings—from your Settings page at any time.</p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
