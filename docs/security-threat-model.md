# RepoNexus Security Threat Model (Phase 1)

1. **No repository code execution:** Never run `git clone` hooks, `subprocess`, `npm`/`pip`/`Makefile`, or repo-supplied linter configs. Inspect tarballs as static text and ASTs only.
2. **GitHub URL & SSRF protection:** `url_ssrf.py` accepts only `https://github.com/{owner}/{repo}`, resolves DNS before outbound requests/redirects, and blocks loopback, RFC1918, link-local, multicast, and reserved IPs.
3. **Safe archive extraction:** `archive.py` rejects `..` traversal, absolute paths, symlinks, hardlinks, FIFOs, device nodes, and zip bombs (`MAX_REPO_SIZE_MB`, `MAX_FILES_PER_SNAPSHOT`, `MAX_FILE_BYTES`).
4. **Resource limits:** Streaming byte caps + Celery `soft_time_limit` / `time_limit`.
5. **Prompt-injection boundary:** `prompt_fence.py` wraps code in `<untrusted_repo_content>` tags and instructs Gemini to treat it strictly as untrusted data with zero tool-calling permissions.
6. **Workspace/repo ownership isolation:** Every resource endpoint verifies `workspaces.owner_id == current_user.id` and returns `404` on mismatch.
7. **Secret redaction:** `redaction.py` scrubs AWS keys, GitHub PATs, PEM blocks, Bearer/key assignments, and high-entropy tokens before logs, DB, ChromaDB, or Gemini.
8. **Rate limiting & quotas:** `rate_limit.py` enforces Redis per-IP auth limits, per-user AI limits, and daily snapshot quotas (`429`).
9. **Parameterized ORM queries:** SQLAlchemy 2.0 `select()` with bound parameters and allowlisted `sort_by` column mapping.
10. **Auth, session & key handling:** Argon2id (`pwdlib`), SHA-256 hashed refresh/verification tokens, `HttpOnly; SameSite=Lax` cookies, short-lived in-memory access JWTs, OAuth PKCE `S256` + Redis `state`, server-side-only secrets.
