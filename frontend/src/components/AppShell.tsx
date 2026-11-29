"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  BookOpen,
  ChevronLeft,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Moon,
  Pin,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  User as UserIcon,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Dock from "@/components/Dock";
import WorkspaceAssistant from "@/components/WorkspaceAssistant";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/app", label: "Workspaces", icon: LayoutDashboard, exact: true },
  { to: "/app/repositories", label: "Repositories", icon: GitBranch, exact: false },
  { to: "/app/nexus-ai", label: "Nexus AI", icon: Sparkles, exact: false },
  { to: "/app/settings", label: "Profile & Settings", icon: Settings, exact: false },
  { to: "/docs", label: "Documentation", icon: BookOpen, exact: false },
  { to: "/security", label: "Security Audit", icon: ShieldCheck, exact: false },
  { to: "/contact", label: "Enterprise Support", icon: Mail, exact: false },
];

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [cmdResults, setCmdResults] = useState<{
    workspaces: { id: string; name: string }[];
    repositories: { id: string; full_name: string; workspace_id: string }[];
  }>({ workspaces: [], repositories: [] });
  const [pinnedWorkspaces, setPinnedWorkspaces] = useState<{ id: string; name: string; is_pinned?: boolean }[]>([]);

  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname() ?? "/";
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    api
      .get<{ items: { id: string; name: string; is_pinned?: boolean }[] }>("/workspaces")
      .then((res) => setPinnedWorkspaces(res.items.slice(0, 4)))
      .catch(() => {});
  }, [pathname]);

  useEffect(() => {
    if (!cmdOpen) return;
    let active = true;
    const t = window.setTimeout(async () => {
      try {
        const res = await api.get<{
          workspaces: { id: string; name: string }[];
          repositories: { id: string; full_name: string; workspace_id: string }[];
        }>(`/workspaces/search?q=${encodeURIComponent(cmdQuery.trim())}`);
        if (active) setCmdResults(res);
      } catch {
        // ignore search errors while typing
      }
    }, 150);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [cmdOpen, cmdQuery]);

  const dockItems = [
    {
      icon: <LayoutDashboard className="h-5 w-5" />,
      label: "Workspaces",
      active: pathname === "/app",
      onClick: () => router.push("/app"),
    },
    {
      icon: <GitBranch className="h-5 w-5" />,
      label: "Repositories",
      active: pathname.startsWith("/app/repositories"),
      onClick: () => router.push("/app/repositories"),
    },
    {
      icon: <Sparkles className="h-5 w-5" />,
      label: "Nexus AI",
      active: pathname.startsWith("/app/nexus-ai"),
      onClick: () => router.push("/app/nexus-ai"),
    },
    {
      icon: <Search className="h-5 w-5" />,
      label: "Search (Ctrl+K)",
      onClick: () => setCmdOpen(true),
    },
    {
      icon: <Settings className="h-5 w-5" />,
      label: "Settings",
      active: pathname.startsWith("/app/settings"),
      onClick: () => router.push("/app/settings"),
    },
    { separator: true as const },
    {
      icon: theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />,
      label: theme === "dark" ? "Light Mode" : "Dark Mode",
      onClick: toggleTheme,
    },
    {
      icon: <BookOpen className="h-5 w-5" />,
      label: "Docs",
      onClick: () => router.push("/docs"),
    },
  ];

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  const initials = (user?.full_name || user?.email || "RN")
    .split(/\s+/)
    .map((p) => p[0]?.toUpperCase())
    .slice(0, 2)
    .join("");

  const navContent = (
    <div className="flex flex-1 flex-col justify-between overflow-y-auto p-3">
      <div className="space-y-5">
        <nav aria-label="Primary" className="flex flex-col gap-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, exact }) => {
            const active = exact ? pathname === to : pathname.startsWith(to);
            return (
              <Link
                key={to}
                href={to}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-[var(--primary)] text-white shadow-sm"
                    : "text-[var(--contrast-muted)] hover:bg-white/10 hover:text-white",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span>{label}</span>}
              </Link>
            );
          })}
        </nav>

        {!collapsed && pinnedWorkspaces.length > 0 && (
          <div className="space-y-1.5 border-t border-[var(--contrast-border)] pt-3">
            <p className="px-3 font-mono text-[10px] uppercase tracking-wider text-[var(--contrast-muted)]">
              Quick Workspaces
            </p>
            {pinnedWorkspaces.map((ws) => (
              <Link
                key={ws.id}
                href={`/app/repositories?workspace=${ws.id}`}
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-1.5 text-xs text-[var(--contrast-muted)] hover:bg-white/10 hover:text-white transition-colors"
              >
                <span className="truncate">{ws.name}</span>
                {ws.is_pinned && <Pin className="h-3 w-3 text-[#60A5FA] shrink-0" />}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Left Sidebar Profile Card */}
      <div className="mt-4 border-t border-[var(--contrast-border)] pt-3">
        {collapsed ? (
          <Link
            href="/app/settings"
            title={user?.full_name ?? "Profile"}
            className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-[var(--primary)] text-xs font-semibold text-white"
          >
            {initials}
          </Link>
        ) : (
          <div className="rounded-xl border border-[var(--contrast-border)] bg-white/5 p-3 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-xs font-semibold text-white">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">
                  {user?.full_name ?? "Workspace Member"}
                </p>
                <p className="truncate text-[11px] text-[var(--contrast-muted)]">
                  {user?.email ?? ""}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Link
                href="/app/settings"
                onClick={() => setMobileOpen(false)}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-white hover:bg-white/10"
              >
                <UserIcon className="h-3 w-3" /> Profile
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center justify-center rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-[#FCA5A5] hover:bg-white/10"
                aria-label="Sign out"
              >
                <LogOut className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-[var(--primary)] focus:px-3 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>

      {/* Desktop sidebar: 30% Black structural anchor */}
      <aside
        className={cn(
          "hidden md:flex flex-col border-r border-[var(--contrast-border)] bg-[var(--contrast-bg)] text-[var(--contrast-fg)] transition-all",
          collapsed ? "w-16" : "w-64",
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-[var(--contrast-border)] px-4">
          {!collapsed && (
            <Link href="/app" className="flex items-center gap-2 font-semibold tracking-tight text-white">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[var(--primary)] text-white">
                <GitBranch className="h-3.5 w-3.5" />
              </span>
              <span>RepoNexus</span>
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="text-[var(--contrast-muted)] hover:bg-white/10 hover:text-white"
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((c) => !c)}
          >
            <ChevronLeft className={cn("h-4 w-4 transition-transform", collapsed && "rotate-180")} />
          </Button>
        </div>
        {navContent}
      </aside>

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="relative z-50 w-64 bg-[var(--contrast-bg)] text-[var(--contrast-fg)] border-r border-[var(--contrast-border)] flex flex-col">
            <div className="flex h-14 items-center justify-between border-b border-[var(--contrast-border)] px-4">
              <span className="font-semibold text-white">RepoNexus</span>
              <Button
                variant="ghost"
                size="icon"
                className="text-[var(--contrast-muted)] hover:bg-white/10 hover:text-white"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            {navContent}
          </div>
        </div>
      )}

      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-md px-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <Button variant="ghost" size="icon" className="md:hidden shrink-0" aria-label="Open navigation" onClick={() => setMobileOpen(true)}>
              <Menu className="h-4 w-4" />
            </Button>
            {/* Universal Search Bar */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex h-9 w-full max-w-md items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--text-secondary)] hover:border-[var(--primary)]/50 transition-colors"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                <span className="truncate">Search workspaces, repositories, files...</span>
              </span>
              <kbd className="hidden sm:inline-flex rounded border border-[var(--border)] bg-[var(--surface-elevated)] px-1.5 py-0.5 font-mono text-[10px]">
                Ctrl+K
              </kbd>
            </button>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              aria-pressed={theme === "dark"}
              aria-label="Toggle theme"
              onClick={toggleTheme}
              className="gap-1.5 text-xs"
            >
              {theme === "dark" ? <Sun className="h-3.5 w-3.5 text-[var(--primary)]" /> : <Moon className="h-3.5 w-3.5 text-[var(--primary)]" />}
              <span className="hidden sm:inline">{theme === "dark" ? "Light" : "Dark"}</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  {user?.full_name ?? "Account"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => router.push("/app/settings")}>
                  <Settings className="h-4 w-4" /> Profile &amp; Settings
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={handleLogout}>
                  <LogOut className="h-4 w-4" /> Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-6 pb-28 max-w-7xl w-full mx-auto">
          {children}
        </main>
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-24 [&_.dock]:pointer-events-auto">
          <Dock
            items={dockItems}
            theme={theme === "dark" ? "dark" : "light"}
            accentColor="#2563EB"
            baseItemSize={44}
            magnification={62}
            panelHeight={60}
          />
        </div>
      </div>

      {pathname !== "/app/nexus-ai" && <WorkspaceAssistant />}

      <Dialog open={cmdOpen} onOpenChange={setCmdOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogTitle>Universal Search (Workspaces &amp; Repositories)</DialogTitle>
          <div className="space-y-4">
            <Input
              value={cmdQuery}
              onChange={(e) => setCmdQuery(e.target.value)}
              placeholder="Search workspaces or owner/repo..."
              autoFocus
            />
            <div className="max-h-64 overflow-y-auto space-y-3">
              {cmdResults.workspaces.length > 0 && (
                <div className="space-y-1">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-secondary)]">Workspaces</p>
                  {cmdResults.workspaces.map((ws) => (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => {
                        setCmdOpen(false);
                        router.push(`/app?workspace=${ws.id}`);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-[var(--surface-elevated)]"
                    >
                      <span className="font-medium">{ws.name}</span>
                      <span className="text-xs text-[var(--primary)]">Open</span>
                    </button>
                  ))}
                </div>
              )}
              {cmdResults.repositories.length > 0 && (
                <div className="space-y-1">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-secondary)]">Repositories</p>
                  {cmdResults.repositories.map((repo) => (
                    <button
                      key={repo.id}
                      type="button"
                      onClick={() => {
                        setCmdOpen(false);
                        router.push(`/app/repositories/${repo.id}`);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-[var(--surface-elevated)]"
                    >
                      <span className="font-mono text-xs">{repo.full_name}</span>
                      <span className="text-xs text-[var(--primary)]">Inspect</span>
                    </button>
                  ))}
                </div>
              )}
              {cmdResults.workspaces.length === 0 && cmdResults.repositories.length === 0 && (
                <p className="py-4 text-center text-xs text-[var(--text-secondary)]">
                  No matching workspaces or repositories.
                </p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
