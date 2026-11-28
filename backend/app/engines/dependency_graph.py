from collections import defaultdict, deque


def _resolve_import(imp: str, known_files: set[str]) -> str | None:
    if not imp:
        return None
    # Python dotted module -> path candidates
    dotted = imp.lstrip(".").replace(".", "/")
    for candidate in (f"{dotted}.py", f"{dotted}/__init__.py", f"src/{dotted}.py", f"backend/{dotted}.py"):
        if candidate in known_files:
            return candidate
    # JS/TS relative or alias import
    cleaned = imp.removeprefix("@/").removeprefix("./").removeprefix("../")
    for ext in ("", ".ts", ".tsx", ".js", ".jsx", "/index.ts", "/index.tsx"):
        for prefix in ("", "src/", "frontend/src/"):
            cand = f"{prefix}{cleaned}{ext}"
            if cand in known_files:
                return cand
    return None


def build_dependency_graph(file_metrics: list[dict]) -> dict:
    known_files = {f["file_path"] for f in file_metrics}
    adj: dict[str, set[str]] = defaultdict(set)
    rev_adj: dict[str, set[str]] = defaultdict(set)
    edges: list[dict] = []

    for f in file_metrics:
        src = f["file_path"]
        for imp in f.get("imports_json") or f.get("imports") or []:
            target = _resolve_import(imp, known_files)
            if target and target != src and target not in adj[src]:
                adj[src].add(target)
                rev_adj[target].add(src)
                edges.append({"source": src, "target": target, "kind": "internal_import"})

    # Detect circular dependencies via DFS
    cycles: list[list[str]] = []
    state: dict[str, int] = {}  # 0=unvisited, 1=visiting, 2=done
    stack: list[str] = []

    def _dfs(node: str) -> None:
        state[node] = 1
        stack.append(node)
        for nxt in sorted(adj.get(node, ())):
            st = state.get(nxt, 0)
            if st == 1:
                idx = stack.index(nxt)
                cycles.append([*stack[idx:], nxt])
            elif st == 0:
                _dfs(nxt)
        stack.pop()
        state[node] = 2

    for f_path in sorted(known_files):
        if state.get(f_path, 0) == 0:
            _dfs(f_path)

    nodes = [
        {
            "id": f["file_path"],
            "language": f["language"],
            "loc": f["loc"],
            "complexity": f["cyclomatic_complexity"],
            "risk_label": f["risk_label"],
            "in_degree": len(rev_adj.get(f["file_path"], ())),
            "out_degree": len(adj.get(f["file_path"], ())),
        }
        for f in file_metrics
    ]
    return {"nodes": nodes, "edges": edges, "circular_dependencies": cycles[:20]}


def analyze_change_impact(target_file: str, file_metrics: list[dict]) -> dict:
    graph = build_dependency_graph(file_metrics)
    rev_adj: dict[str, list[str]] = defaultdict(list)
    for e in graph["edges"]:
        rev_adj[e["target"]].append(e["source"])

    direct = sorted(rev_adj.get(target_file, []))
    visited = {target_file, *direct}
    indirect: list[str] = []
    queue = deque(direct)

    while queue:
        cur = queue.popleft()
        for dep in rev_adj.get(cur, []):
            if dep not in visited:
                visited.add(dep)
                indirect.append(dep)
                queue.append(dep)

    stem = target_file.rsplit("/", 1)[-1].split(".")[0]
    related_tests = sorted(
        f["file_path"]
        for f in file_metrics
        if ("test" in f["file_path"].lower()) and (stem in f["file_path"] or f["file_path"] in visited)
    )
    return {
        "target_file": target_file,
        "direct_dependents": direct,
        "indirect_dependents": sorted(indirect),
        "related_tests": related_tests,
        "disclaimer": (
            "Static dependency analysis estimates potential impacts; "
            "dynamic/runtime effects may not be captured."
        ),
    }
