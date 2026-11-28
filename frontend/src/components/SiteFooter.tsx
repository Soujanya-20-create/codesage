import { GitBranch } from "lucide-react";
import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--contrast-bg)] text-[var(--contrast-fg)]">
      <div className="mx-auto max-w-6xl px-6 py-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <Link href="/" className="flex items-center gap-2 font-semibold text-white">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--primary)] text-white">
              <GitBranch className="h-3.5 w-3.5" />
            </span>
            <span>RepoNexus</span>
          </Link>
          <p className="text-xs leading-relaxed text-[var(--contrast-muted)]">
            Read-only AI repository intelligence for engineering teams, researchers, and security reviewers.
          </p>
        </div>

        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-white">Product</h4>
          <ul className="space-y-2 text-xs text-[var(--contrast-muted)]">
            <li><Link href="/#features" className="hover:text-white">Features</Link></li>
            <li><Link href="/#showcase" className="hover:text-white">Visual Showcase</Link></li>
            <li><Link href="/docs" className="hover:text-white">Documentation</Link></li>
            <li><Link href="/app" className="hover:text-white">Workspace App</Link></li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-white">Security &amp; Trust</h4>
          <ul className="space-y-2 text-xs text-[var(--contrast-muted)]">
            <li><Link href="/security" className="hover:text-white">Security Architecture</Link></li>
            <li><Link href="/docs#engines" className="hover:text-white">Analysis Engines</Link></li>
            <li><Link href="/login" className="hover:text-white">Sign in</Link></li>
            <li><Link href="/register" className="hover:text-white">Create account</Link></li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-white">Company &amp; Legal</h4>
          <ul className="space-y-2 text-xs text-[var(--contrast-muted)]">
            <li><Link href="/contact" className="hover:text-white">Contact Sales</Link></li>
            <li><Link href="/privacy" className="hover:text-white">Privacy Policy</Link></li>
            <li><Link href="/terms" className="hover:text-white">Terms of Service</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-[var(--contrast-border)] py-5 text-center text-xs text-[var(--contrast-muted)]">
        &copy; {new Date().getFullYear()} RepoNexus. Read-only · Commit-pinned · Zero code execution.
      </div>
    </footer>
  );
}
