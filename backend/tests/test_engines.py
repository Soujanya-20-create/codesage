from pathlib import Path
from unittest.mock import MagicMock

from app.engines import ai_gemini, static_analysis, vector_store
from app.engines.ml_maintenance import MaintenanceRiskScorer


def test_python_ast_analysis_valid_and_syntax_error():
    code = (
        "def add(a, b):\n"
        "    if a > 0:\n"
        "        return a + b\n"
        "    return b\n"
    )
    valid = static_analysis.analyze_python_content(code)
    assert valid["loc"] == 4
    assert valid["cyclomatic_complexity"] >= 1.0

    broken = static_analysis.analyze_python_content("def broken(:\n    pass\n")
    assert broken["loc"] == 2
    assert broken["maintainability_index"] is None


def test_skip_binary_and_detect_language(tmp_path):
    assert static_analysis.should_skip_file(Path("node_modules/pkg/index.js"))
    assert static_analysis.should_skip_file(Path("assets/logo.png"))
    assert not static_analysis.should_skip_file(Path("src/main.py"))
    assert static_analysis.detect_language(Path("src/main.py")) == "python"


def test_ml_risk_scorer_bounds():
    scorer = MaintenanceRiskScorer()
    test_cases = [
        (0, 1.0, 0.0, 100.0),
        (1000, 40.0, 500.0, 10.0),
        (50, 5.0, 10.0, None),
    ]
    for loc, cc, churn, mi in test_cases:
        score = scorer.compute_risk_score(loc, cc, churn, mi)
        assert 0.0 <= score <= 1.0
        assert scorer.classify_risk(score) in {"low", "medium", "high"}


def test_chroma_deterministic_chunk_id_and_scoping():
    cid1 = vector_store.make_chunk_id("snap1", "app/main.py", 0)
    cid2 = vector_store.make_chunk_id("snap1", "app/main.py", 0)
    assert cid1 == cid2

    mock_col = MagicMock()
    mock_col.query.return_value = {
        "documents": [["print(1)"]],
        "metadatas": [[{"file_path": "app/main.py"}]],
    }
    res = vector_store.query_chunks(
        "snap1", "a" * 40, "main", collection=mock_col,
    )
    assert len(res) == 1
    expected_where = {
        "$and": [{"snapshot_id": "snap1"}, {"commit_sha": "a" * 40}],
    }
    assert mock_col.query.call_args.kwargs["where"] == expected_where


def test_gemini_unavailable_graceful(monkeypatch):
    monkeypatch.setattr("app.config.settings.GEMINI_API_KEY", "")
    assert not ai_gemini.is_gemini_available()


def test_nexus_ai_cascades_from_gemini_to_groq(monkeypatch):
    from unittest.mock import MagicMock

    monkeypatch.setattr("app.config.settings.GEMINI_API_KEY", "bad-gemini")
    monkeypatch.setattr("app.config.settings.GROQ_API_KEY", "test-groq")
    monkeypatch.setattr("app.config.settings.OPENROUTER_API_KEY", "test-openrouter")
    monkeypatch.setattr(
        ai_gemini.genai, "Client", MagicMock(side_effect=RuntimeError("provider failed")),
    )
    response = MagicMock()
    response.json.return_value = {
        "model": "llama-3.3-70b-versatile",
        "choices": [{"message": {"content": "Grounded answer"}}],
    }
    post = MagicMock(return_value=response)
    monkeypatch.setattr(ai_gemini.httpx, "post", post)

    answer, model = ai_gemini.generate_with_model("question")
    assert (answer, model) == ("Grounded answer", "llama-3.3-70b-versatile")
    assert post.call_args.args[0] == "https://api.groq.com/openai/v1/chat/completions"


def test_nexus_ai_cascades_to_openrouter(monkeypatch):
    from unittest.mock import MagicMock

    monkeypatch.setattr("app.config.settings.GEMINI_API_KEY", "")
    monkeypatch.setattr("app.config.settings.GROQ_API_KEY", "test-groq")
    monkeypatch.setattr("app.config.settings.OPENROUTER_API_KEY", "test-openrouter")
    response = MagicMock()
    response.json.return_value = {
        "model": "free-model", "choices": [{"message": {"content": "Fallback answer"}}],
    }
    post = MagicMock(side_effect=[RuntimeError("groq failed"), response])
    monkeypatch.setattr(ai_gemini.httpx, "post", post)

    assert ai_gemini.generate_with_model("question") == ("Fallback answer", "free-model")
    assert post.call_count == 2
    assert post.call_args.args[0] == "https://openrouter.ai/api/v1/chat/completions"


def test_symbol_parser_python_and_ts():
    from app.engines.symbol_parser import extract_symbols_and_imports

    py_code = (
        "import os\n"
        "from fastapi import FastAPI\n"
        "\n"
        "class App:\n"
        "    pass\n"
        "\n"
        "def run():\n"
        "    return 1\n"
    )
    py_syms, py_imps = extract_symbols_and_imports(
        "app/main.py", "python", py_code,
    )
    assert {s["name"] for s in py_syms} == {"App", "run"}
    assert "os" in py_imps and "fastapi" in py_imps

    ts_code = (
        "import { useState } from 'react';\n"
        "export function Home() {}\n"
    )
    ts_syms, ts_imps = extract_symbols_and_imports(
        "src/app.ts", "typescript", ts_code,
    )
    assert [s["name"] for s in ts_syms] == ["Home"]
    assert ts_imps == ["react"]
