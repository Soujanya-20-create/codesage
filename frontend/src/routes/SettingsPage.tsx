"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Download, KeyRound, Moon, ShieldOff, Sun, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api, ApiError, setAccessToken } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";

interface SessionItem {
  id: string;
  user_agent: string | null;
  ip_address: string | null;
  revoked_at: string | null;
  created_at: string;
}

interface QuotaInfo {
  workspaces_count: number;
  repositories_count: number;
  snapshots_count: number;
  storage_bytes_estimate: number;
}

export function SettingsPage() {
  const { user, logout, refreshSession } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [bio, setBio] = useState("");
  const [githubUsername, setGithubUsername] = useState("");
  const [defaultExportFormat, setDefaultExportFormat] = useState("markdown");
  const [defaultSortBy, setDefaultSortBy] = useState("risk_score");

  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);

  const [newProfileName, setNewProfileName] = useState("");
  const [newProfileEmail, setNewProfileEmail] = useState("");
  const [newProfilePassword, setNewProfilePassword] = useState("");
  const [newProfileBio, setNewProfileBio] = useState("");
  const [profileCreating, setProfileCreating] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState("");
  const router = useRouter();

  useEffect(() => {
    if (user?.full_name) setFullName(user.full_name);
    const u = user as unknown as {
      avatar_url?: string | null;
      bio?: string | null;
      github_username?: string | null;
      preferences_json?: Record<string, string> | null;
    } | null;
    if (u?.avatar_url) setAvatarUrl(u.avatar_url);
    if (u?.bio) setBio(u.bio);
    if (u?.github_username) setGithubUsername(u.github_username);
    if (u?.preferences_json?.default_export_format) setDefaultExportFormat(u.preferences_json.default_export_format);
    if (u?.preferences_json?.default_sort_by) setDefaultSortBy(u.preferences_json.default_sort_by);
  }, [user]);

  const loadSessions = async () => {
    try {
      const [sessRes, quotaRes] = await Promise.all([
        api.get<SessionItem[]>("/users/me/sessions"),
        api.get<QuotaInfo>("/users/me/quota").catch(() => null),
      ]);
      setSessions(sessRes);
      if (quotaRes) setQuota(quotaRes);
    } catch {
      // ignore initial session fetch error
    }
  };

  useEffect(() => {
    void loadSessions();
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      await api.patch("/users/me", {
        full_name: fullName,
        avatar_url: avatarUrl || null,
        bio: bio || null,
        github_username: githubUsername || null,
        preferences_json: {
          default_export_format: defaultExportFormat,
          default_sort_by: defaultSortBy,
        },
      });
      await refreshSession();
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not update profile");
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setPwSaving(true);
    try {
      await api.post("/users/me/change-password", {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setNotice("Password updated successfully.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not change password");
    } finally {
      setPwSaving(false);
    }
  };

  const handleCreateProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setProfileCreating(true);
    try {
      const res = await api.post<{ access_token: string; user: { full_name: string } }>("/users/profiles", {
        full_name: newProfileName,
        email: newProfileEmail,
        password: newProfilePassword,
        bio: newProfileBio || null,
      });
      setAccessToken(res.access_token);
      await refreshSession();
      setNewProfileName("");
      setNewProfileEmail("");
      setNewProfilePassword("");
      setNewProfileBio("");
      setNotice(`Created and switched to profile: ${res.user.full_name}`);
      await loadSessions();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create profile");
    } finally {
      setProfileCreating(false);
    }
  };

  const handleExportProfile = async () => {
    try {
      const data = await api.get<Record<string, unknown>>("/users/me/export");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "reponexus-profile-export.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Failed to export profile data.");
    }
  };

  const revokeSession = async (id: string) => {
    setError(null);
    try {
      await api.delete(`/users/me/sessions/${id}`);
      await loadSessions();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to revoke session");
    }
  };

  const revokeAllSessions = async () => {
    setError(null);
    try {
      await api.post("/users/me/sessions/revoke-all", {});
      setNotice("All active sessions revoked.");
      await loadSessions();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to revoke all sessions");
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== "DELETE") {
      setError('Type "DELETE" to confirm account deletion.');
      return;
    }
    setError(null);
    try {
      await api.delete("/users/me");
      await logout();
      router.push("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete account");
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-[var(--text-secondary)]">Manage your profile, security, workspace defaults, and active sessions.</p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-sm text-[#EF4444]">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Profile &amp; Preferences</CardTitle>
          <CardDescription>{user?.email}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-medium">Profile Name</label>
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">GitHub Username</label>
                <Input value={githubUsername} onChange={(e) => setGithubUsername(e.target.value)} placeholder="octocat" />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Avatar URL</label>
              <Input value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://..." />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Bio</label>
              <Input value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Principal Engineer · Static Analysis" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-medium">Default Export Format</label>
                <select
                  value={defaultExportFormat}
                  onChange={(e) => setDefaultExportFormat(e.target.value)}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="markdown">Markdown</option>
                  <option value="json">JSON</option>
                  <option value="csv">CSV</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Default Risk Sort</label>
                <select
                  value={defaultSortBy}
                  onChange={(e) => setDefaultSortBy(e.target.value)}
                  className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="risk_score">Risk Score</option>
                  <option value="complexity">Cyclomatic Complexity</option>
                  <option value="loc">Lines of Code</option>
                </select>
              </div>
            </div>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save Profile"}</Button>
          </form>
          {saved && <p className="text-xs text-[#16A34A]">Profile updated successfully.</p>}
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--text-secondary)]">Linked OAuth:</span>
            {user?.oauth_providers?.length ? (
              user.oauth_providers.map((p) => <Badge key={p} variant="secondary">{p}</Badge>)
            ) : (
              <span className="text-xs text-[var(--text-secondary)]">None</span>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><UserPlus className="h-4 w-4 text-[var(--primary)]" /> Create &amp; Switch Profile</CardTitle>
          <CardDescription>Spin up a new verified profile and switch into it immediately.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateProfile} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input value={newProfileName} onChange={(e) => setNewProfileName(e.target.value)} placeholder="Profile name" required />
              <Input type="email" value={newProfileEmail} onChange={(e) => setNewProfileEmail(e.target.value)} placeholder="profile@example.com" required />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input type="password" value={newProfilePassword} onChange={(e) => setNewProfilePassword(e.target.value)} placeholder="Password (min 12 chars)" required minLength={12} />
              <Input value={newProfileBio} onChange={(e) => setNewProfileBio(e.target.value)} placeholder="Optional bio" />
            </div>
            <Button type="submit" variant="outline" disabled={profileCreating}>
              {profileCreating ? "Creating..." : "Create & Switch Profile"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-[var(--primary)]" /> Change Password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="grid gap-3 sm:grid-cols-3">
            <Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Current password" required />
            <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (12+ chars)" required minLength={12} />
            <Button type="submit" disabled={pwSaving}>{pwSaving ? "Updating..." : "Update Password"}</Button>
          </form>
        </CardContent>
      </Card>

      {quota && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Usage Quota &amp; Data Export</CardTitle>
              <CardDescription>Snapshot footprint and portable account JSON export.</CardDescription>
            </div>
            <Button size="sm" variant="outline" onClick={handleExportProfile}>
              <Download className="h-3.5 w-3.5 mr-1.5" /> Export JSON
            </Button>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg border border-[var(--border)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Workspaces</p>
              <p className="text-lg font-mono font-semibold">{quota.workspaces_count}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Repositories</p>
              <p className="text-lg font-mono font-semibold">{quota.repositories_count}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] p-3">
              <p className="text-xs text-[var(--text-secondary)]">Snapshots</p>
              <p className="text-lg font-mono font-semibold">{quota.snapshots_count}</p>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Workspace Appearance</CardTitle>
          <CardDescription>Switch between 60-30-10 Light Mode and Dark Mode across the workspace.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between">
          <span className="text-sm font-medium capitalize">{theme} Mode Active</span>
          <Button variant="outline" onClick={toggleTheme} className="gap-2">
            {theme === "dark" ? <Sun className="h-4 w-4 text-[var(--primary)]" /> : <Moon className="h-4 w-4 text-[var(--primary)]" />}
            Switch to {theme === "dark" ? "Light" : "Dark"} Mode
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Active Sessions</CardTitle>
          {sessions.some((s) => !s.revoked_at) && (
            <Button size="sm" variant="outline" onClick={revokeAllSessions}>
              <ShieldOff className="h-3.5 w-3.5 mr-1.5" /> Revoke All
            </Button>
          )}
        </CardHeader>
        <CardContent className="divide-y divide-[var(--border)]">
          {sessions.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] py-2">No active sessions found.</p>
          ) : (
            sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between py-2.5 text-xs gap-3">
                <div className="min-w-0">
                  <p className="truncate font-mono">{s.ip_address ?? "unknown"} — {s.user_agent ?? "Browser"}</p>
                  <p className="text-[var(--text-secondary)]">{s.revoked_at ? "Revoked" : "Active"}</p>
                </div>
                {!s.revoked_at && (
                  <Button size="sm" variant="outline" onClick={() => revokeSession(s.id)}>Revoke</Button>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="border-[#EF4444]/40">
        <CardHeader>
          <CardTitle className="text-[#EF4444]">Danger Zone</CardTitle>
          <CardDescription>Permanently delete your account, workspaces, snapshots, and vector indexes.</CardDescription>
        </CardHeader>
        <CardContent>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="destructive">Delete Account</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogTitle>Delete Account?</DialogTitle>
              <DialogDescription>Type DELETE to permanently erase your account and all workspaces.</DialogDescription>
              <Input
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="Type DELETE"
                className="mt-2"
              />
              <div className="mt-4 flex justify-end gap-2">
                <Button variant="destructive" onClick={handleDeleteAccount}>Confirm Delete</Button>
              </div>
            </DialogContent>
          </Dialog>
        </CardContent>
      </Card>
    </div>
  );
}
