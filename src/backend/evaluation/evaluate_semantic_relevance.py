"""SC-001 Semantic Search Relevance Evaluation Runner (PII-free)."""

import argparse
import hashlib
import json
import math
import re
import sys
import tempfile
import time
from pathlib import Path

AI_SERVICE_DIR = Path(__file__).resolve().parents[2] / "ai-service"
if str(AI_SERVICE_DIR) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_DIR))

SAMPLE_QUERIES = [
    "i feel sad",
    "nhạc buồn trời mưa",
    "lofi chill để code",
    "nhạc không lời tập trung",
    "nhạc sôi động tập gym",
    "nhạc nhẹ nhàng trước khi ngủ",
    "nhạc ngắn dưới 3 phút",
    "late night acoustic study",
    "upbeat energetic workout",
    "cô đơn giữa thành phố đêm",
]

DEFAULT_SAMPLE_CATALOG = [
    {"song_id": "t1", "title": "Nàng thơ", "artist": "Hoàng Dũng", "album": "25", "genre": "ballad", "duration": 261, "total_plays": 1200000, "lyrics": "Em, ngày em đánh rơi nụ cười vào anh"},
    {"song_id": "t2", "title": "Bước qua mùa cô đơn", "artist": "Vũ.", "album": "Một vạn năm", "genre": "indie", "duration": 248, "total_plays": 986000, "lyrics": "Mùa thu đi qua phố vắng cô đơn"},
    {"song_id": "t4", "title": "Thích em hơi nhiều", "artist": "Wren Evans", "album": "Loi Choi", "genre": "vpop", "duration": 192, "total_plays": 765000, "lyrics": "Nhịp điệu vui tươi năng lượng"},
    {"song_id": "t8", "title": "Midnight Coffee", "artist": "AuraTune Studio", "album": "Lofi bên cửa sổ", "genre": "lofi", "duration": 204, "total_plays": 24000, "lyrics": None},
    {"song_id": "t9", "title": "Rainy Window", "artist": "AuraTune Studio", "album": "Lofi bên cửa sổ", "genre": "lofi", "duration": 178, "total_plays": 18000, "lyrics": None},
    {"song_id": "t10", "title": "Slow Afternoon", "artist": "AuraTune Studio", "album": "Deep Focus", "genre": "chill", "duration": 252, "total_plays": 21000, "lyrics": None},
]

MIN_SC001_QUERIES = 100
_DISALLOWED_SNAPSHOT_SOURCES = {"", "sample", "sample_default", "unknown"}


def load_queries(path: str | None) -> list[str]:
    if not path:
        return SAMPLE_QUERIES
    return [line.strip() for line in Path(path).read_text(encoding="utf-8").splitlines() if line.strip()]


def _normalize_query_key(value: object) -> str:
    if not isinstance(value, str):
        return ""
    return re.sub(r"\s+", " ", value.strip()).casefold()


def _catalog_sha256(catalog: list[dict]) -> str:
    canonical = sorted(
        (
            {
                "song_id": str(row.get("song_id") or ""),
                "title": row.get("title") or "",
                "artist": row.get("artist") or "",
                "album": row.get("album") or "",
                "genre": row.get("genre") or "",
                "duration": row.get("duration"),
                "lyrics": row.get("lyrics") or "",
            }
            for row in catalog
        ),
        key=lambda item: item["song_id"],
    )
    payload = json.dumps(canonical, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def _is_approved_snapshot(snapshot: object) -> tuple[bool, str]:
    if not isinstance(snapshot, dict):
        return False, "missing catalog snapshot metadata"
    source = str(snapshot.get("source") or "").strip().lower()
    snapshot_id = str(snapshot.get("snapshot_id") or "").strip()
    sha256 = str(snapshot.get("sha256") or "").strip()
    if source in _DISALLOWED_SNAPSHOT_SOURCES:
        return False, f"disallowed catalog source '{source or 'missing'}'"
    if snapshot.get("approved") is not True:
        return False, "snapshot is not marked approved (pass --snapshot-id with an approved catalog)"
    if not snapshot_id:
        return False, "missing snapshot_id"
    if not sha256:
        return False, "missing catalog sha256"
    return True, f"source={source}, snapshot_id={snapshot_id}, sha256={sha256[:12]}"


def _extract_report_parts(raw: object) -> tuple[dict | None, list | None]:
    if isinstance(raw, dict):
        return raw.get("snapshot"), raw.get("records")
    if isinstance(raw, list):
        return None, raw
    return None, None


def _is_valid_score(value: object) -> bool:
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
        and 1 <= value <= 5
    )


def _is_valid_result_item(item: object) -> bool:
    if not isinstance(item, dict):
        return False
    item_id = item.get("id")
    if not isinstance(item_id, str) or not item_id.strip():
        return False
    score = item.get("score")
    if isinstance(score, bool) or not isinstance(score, (int, float)):
        return False
    return math.isfinite(score)


def _has_valid_result(top_results: object) -> bool:
    return isinstance(top_results, list) and any(_is_valid_result_item(item) for item in top_results)


def summarize_scored(path: str) -> None:
    raw = json.loads(Path(path).read_text(encoding="utf-8"))
    snapshot, records = _extract_report_parts(raw)
    if not isinstance(records, list):
        print("Invalid report format: expected {'snapshot': {...}, 'records': [...]} or a JSON array.")
        raise SystemExit(1)

    total = len(records)
    seen_keys: set[str] = set()
    unique_semantic: list[dict] = []
    invalid_records = 0
    non_semantic = 0
    duplicates_skipped = 0
    blank_query = 0

    for record in records:
        if not isinstance(record, dict):
            invalid_records += 1
            continue
        if record.get("search_mode") != "semantic":
            non_semantic += 1
            continue
        key = _normalize_query_key(record.get("query"))
        if not key:
            blank_query += 1
            continue
        if key in seen_keys:
            duplicates_skipped += 1
            continue
        seen_keys.add(key)
        unique_semantic.append(record)

    scored_with_results = 0
    no_valid_results = 0
    unscored_with_results = 0
    relevant = 0

    for record in unique_semantic:
        if not _has_valid_result(record.get("top_results")):
            no_valid_results += 1
            continue
        score = record.get("human_score_1_to_5")
        if not _is_valid_score(score):
            unscored_with_results += 1
            continue
        scored_with_results += 1
        if score >= 4:
            relevant += 1

    print(
        f"Records: {total} | Unique semantic: {len(unique_semantic)} "
        f"(scored_with_results={scored_with_results}, no_valid_results={no_valid_results}, "
        f"unscored_with_results={unscored_with_results}) | Excluded: "
        f"duplicates={duplicates_skipped}, blank_query={blank_query}, "
        f"non_semantic_or_unknown={non_semantic}, invalid_records={invalid_records}"
    )

    snapshot_ok, snapshot_info = _is_approved_snapshot(snapshot)
    if not snapshot_ok:
        print(
            f"SC-001 Status: INCOMPLETE — cannot evaluate SC-001 without an approved catalog snapshot "
            f"({snapshot_info})."
        )
        raise SystemExit(1)

    print(f"Snapshot: {snapshot_info}")

    if len(unique_semantic) < MIN_SC001_QUERIES:
        print(
            f"SC-001 Status: INCOMPLETE — requires at least {MIN_SC001_QUERIES} unique "
            f"semantic mood/context queries (found {len(unique_semantic)}). Threshold 80.0% not evaluated."
        )
        raise SystemExit(1)

    if unscored_with_results > 0:
        print(
            f"SC-001 Status: INCOMPLETE — {unscored_with_results} unique semantic "
            f"queries have valid results but missing/invalid human_score_1_to_5. "
            f"Threshold 80.0% not evaluated."
        )
        raise SystemExit(1)

    rate = relevant / len(unique_semantic) * 100.0
    status = "PASS" if rate >= 80.0 else "FAIL"
    print(
        f"SC-001 Relevant (>=4, unique semantic only): {relevant}/{len(unique_semantic)} "
        f"({rate:.1f}%) — Target >= 80.0% [{status}]"
    )
    if status != "PASS":
        raise SystemExit(1)


def main() -> None:
    parser = argparse.ArgumentParser(description="Run SC-001 semantic search relevance evaluation.")
    parser.add_argument("--queries", help="Path to newline-delimited query file (no 100-query cap before filtering).")
    parser.add_argument("--output", default="sc001-eval-output.json", help="Output JSON path for human scoring.")
    parser.add_argument("--snapshot-id", help="Approved catalog snapshot identifier for official SC-001 runs.")
    parser.add_argument("--score-report", help="Compute SC-001 pass rate from an annotated JSON report.")
    parser.add_argument("--chroma-dir", help="Optional dedicated ChromaDB directory for evaluation.")
    args = parser.parse_args()

    if args.score_report:
        summarize_scored(args.score_report)
        return

    from main import semantic_catalog  # noqa: E402
    from semantic_engine import SemanticEngine  # noqa: E402

    queries = load_queries(args.queries)
    live_catalog = semantic_catalog()
    using_sample_catalog = not live_catalog
    catalog = live_catalog if live_catalog else DEFAULT_SAMPLE_CATALOG
    snapshot_id = (args.snapshot_id or "").strip() or None
    snapshot = {
        "source": "sample_default" if using_sample_catalog else "supabase",
        "snapshot_id": snapshot_id,
        "sha256": _catalog_sha256(catalog),
        "song_count": len(catalog),
        "approved": bool(not using_sample_catalog and snapshot_id),
    }
    by_id = {str(row["song_id"]): row for row in catalog}

    def run_eval(chroma_dir: str) -> None:
        engine = SemanticEngine(chroma_path=chroma_dir)
        engine.sync_catalog(catalog)

        records = []
        latencies = []
        for idx, query in enumerate(queries, start=1):
            t0 = time.perf_counter()
            results = engine.search(query, catalog, limit=5, offset=0)
            search_mode = getattr(engine, "last_search_mode", "semantic" if engine.vector_enabled else "keyword_fallback")
            dt_ms = (time.perf_counter() - t0) * 1000.0
            latencies.append(dt_ms)
            records.append({
                "query_id": f"Q{idx:03d}",
                "query": query,
                "latency_ms": round(dt_ms, 2),
                "vector_enabled": engine.vector_enabled,
                "search_mode": search_mode,
                "top_results": [
                    {
                        "id": item["id"],
                        "title": by_id[item["id"]].get("title"),
                        "artist": by_id[item["id"]].get("artist"),
                        "score": round(item["score"], 4),
                    }
                    for item in results
                ],
                "human_score_1_to_5": None,
            })

        report = {"snapshot": snapshot, "records": records}
        Path(args.output).write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        avg_ms = sum(latencies) / len(latencies) if latencies else 0.0
        sem_count = sum(1 for r in records if r["search_mode"] == "semantic")
        print(
            f"Evaluated {len(records)} queries (semantic={sem_count}, vector={engine.vector_enabled}, "
            f"catalog={snapshot['source']}, approved={snapshot['approved']}, avg_latency={avg_ms:.2f} ms) -> {args.output}"
        )
        if not snapshot["approved"]:
            print(
                "Note: dry-run output only (sample catalog or missing --snapshot-id); "
                "cannot be used to conclude SC-001."
            )

    if args.chroma_dir:
        run_eval(args.chroma_dir)
    else:
        with tempfile.TemporaryDirectory(prefix="auratune-sc001-chroma-", ignore_cleanup_errors=True) as tmp_dir:
            run_eval(tmp_dir)


if __name__ == "__main__":
    main()
