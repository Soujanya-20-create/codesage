import { ShieldCheck } from "lucide-react";
import { FloatingNavbar } from "@/components/aceternity/FloatingNavbar";
import { SiteFooter } from "@/components/SiteFooter";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const CONTROLS = [
  { title: "Zero Code Execution", desc: "Repository files are inspected strictly via static AST and text parsing. No repository code, tests, or build scripts are ever executed." },
  { title: "SSRF & URL Allowlisting", desc: "Only HTTPS URLs on github.com/{owner}/{repo} are accepted. Outbound requests resolve DNS and block private, loopback, and link-local IPs." },
  { title: "Safe Tarball Streaming", desc: "Archives are streamed with strict byte, file-count, and per-file limits while rejecting symlinks, hardlinks, device nodes, and path traversal." },
  { title: "Prompt Injection Fencing", desc: "Untrusted source code is wrapped in <untrusted_repo_content> tags with secret redaction before reaching Gemini." },
  { title: "Authentication & Isolation", desc: "Argon2id password hashing, 15-minute JWTs, HttpOnly refresh cookies, PKCE OAuth, and 404 ownership checks prevent ID enumeration." },
];

export default function SecurityPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text-primary)]">
      <FloatingNavbar />
      <main className="flex-1 mx-auto max-w-4xl w-full px-6 py-16 space-y-8">
        <div className="space-y-3">
          <Badge variant="secondary" className="font-mono text-xs">Security</Badge>
          <h1 className="text-4xl font-semibold tracking-tight">Security Architecture</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Defense-in-depth controls protecting your workspaces, credentials, and analysis runtime.
          </p>
        </div>

        <div className="space-y-4">
          {CONTROLS.map((c) => (
            <Card key={c.title}>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[var(--primary)]" /> {c.title}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-[var(--text-secondary)]">{c.desc}</CardContent>
            </Card>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
