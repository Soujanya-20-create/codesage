def generate_onboarding_roadmap(
    repo_name: str, file_metrics: list[dict], graph: dict,
) -> dict:
    paths = [f["file_path"] for f in file_metrics]
    docs = [p for p in paths if p.lower().endswith(".md")][:3]
    entry_keywords = ("main.py", "app.py", "index.ts", "index.tsx", "server.")
    entry_points = [
        p for p in paths
        if any(k in p.lower() for k in entry_keywords)
    ][:4]
    central = [
        n["id"]
        for n in sorted(
            graph.get("nodes", []),
            key=lambda x: x["in_degree"],
            reverse=True,
        )[:4]
        if n["in_degree"] > 0
    ]
    risky = [
        f["file_path"]
        for f in sorted(
            file_metrics,
            key=lambda x: x["maintenance_risk_score"],
            reverse=True,
        )[:4]
    ]
    tests = [p for p in paths if "test" in p.lower()][:4]

    steps = [
        {
            "order": 1,
            "title": "Understand Project Overview",
            "description": "Start with README and top-level documentation.",
            "files": docs,
        },
        {
            "order": 2,
            "title": "Inspect Entry Points",
            "description": "Trace startup configuration and primary routes.",
            "files": entry_points,
        },
        {
            "order": 3,
            "title": "Study Central Modules",
            "description": (
                "Review the most-imported core modules "
                "in the dependency graph."
            ),
            "files": central,
        },
        {
            "order": 4,
            "title": "Review High-Risk Hotspots",
            "description": (
                "Examine complex or frequently changed files carefully."
            ),
            "files": risky,
        },
        {
            "order": 5,
            "title": "Explore Test Suites",
            "description": (
                "Verify expected behavior via existing unit "
                "and integration tests."
            ),
            "files": tests,
        },
    ]
    return {
        "repository": repo_name,
        "steps": [s for s in steps if s["files"]],
    }
