import ast
import re

_JS_FUNC_RE = re.compile(r"^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(")
_JS_CLASS_RE = re.compile(r"^\s*(?:export\s+)?class\s+([A-Za-z_$][\w$]*)")
_JS_IMPORT_RE = re.compile(r"""^\s*import\s+.*?from\s+['"]([^'"]+)['"]""")


def extract_symbols_and_imports(file_path: str, language: str, content: str) -> tuple[list[dict], list[str]]:
    # shortcut: Python stdlib ast + lightweight regex for JS/TS,
    # upgrade to tree-sitter grammars for full multi-language ASTs
    symbols: list[dict] = []
    imports: list[str] = []

    if language == "python":
        try:
            tree = ast.parse(content)
        except SyntaxError:
            return symbols, imports

        for node in ast.walk(tree):
            if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef):
                symbols.append({
                    "file_path": file_path,
                    "name": node.name,
                    "kind": "function",
                    "start_line": node.lineno,
                    "end_line": getattr(node, "end_lineno", node.lineno) or node.lineno,
                })
            elif isinstance(node, ast.ClassDef):
                symbols.append({
                    "file_path": file_path,
                    "name": node.name,
                    "kind": "class",
                    "start_line": node.lineno,
                    "end_line": getattr(node, "end_lineno", node.lineno) or node.lineno,
                })
            elif isinstance(node, ast.Import):
                for alias in node.names:
                    imports.append(alias.name)
            elif isinstance(node, ast.ImportFrom) and node.module:
                imports.append(node.module)
        return symbols, sorted(set(imports))

    if language in ("typescript", "javascript"):
        for idx, line in enumerate(content.splitlines(), start=1):
            if m := _JS_FUNC_RE.match(line):
                symbols.append({
                    "file_path": file_path,
                    "name": m.group(1),
                    "kind": "function",
                    "start_line": idx,
                    "end_line": idx,
                })
            elif m := _JS_CLASS_RE.match(line):
                symbols.append({
                    "file_path": file_path,
                    "name": m.group(1),
                    "kind": "class",
                    "start_line": idx,
                    "end_line": idx,
                })
            elif m := _JS_IMPORT_RE.match(line):
                imports.append(m.group(1))
        return symbols, sorted(set(imports))

    return symbols, imports
