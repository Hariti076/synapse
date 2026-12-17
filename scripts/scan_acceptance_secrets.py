"""Scan docs/acceptance for accidental secret leakage."""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PATTERNS = [
    re.compile(
        r"(?i)(api[_-]?key|hindsight_api_key|groq_api_key|synapse_webhook_secret|synapse_secret_key)"
        r"\s*[:=]\s*['\"]?[A-Za-z0-9_\-]{16,}"
    ),
    re.compile(r"(?i)sk-[A-Za-z0-9]{20,}"),
    re.compile(r"(?i)Bearer\s+[A-Za-z0-9\-_\.]{30,}"),
]


def main() -> int:
    hits: list[str] = []
    docs = ROOT / "docs"
    for path in list(docs.rglob("*.json")) + list(docs.rglob("*.md")):
        text = path.read_text(encoding="utf-8", errors="ignore")
        for pat in PATTERNS:
            m = pat.search(text)
            if m:
                hits.append(f"{path.relative_to(ROOT)}: {m.group(0)[:48]}…")
    markers = set()
    for path in (docs / "acceptance").glob("*.json"):
        markers.update(re.findall(r"ACCEPTANCE-[A-Z0-9\-]+", path.read_text(encoding="utf-8", errors="ignore")))
    print(f"secret_hits={len(hits)}")
    for h in hits:
        print(h)
    print("markers=" + ",".join(sorted(markers)))
    return 1 if hits else 0


if __name__ == "__main__":
    raise SystemExit(main())
