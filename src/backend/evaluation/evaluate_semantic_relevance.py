"""SC-001 Semantic Search Relevance Evaluation Runner (PII-free)."""

import argparse
import json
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


def load_queries(path: str | None) -> list[str]:
    if not path:
        return SAMPLE_QUERIES
    lines = [line.strip() for line in Path(path).read_text(encoding="utf-8").splitlines() if line.strip()]
    return lines[:100]


MIN_SC001_QUERIES = 100


def summarize_scored(path: str) -> None:
    records = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(records, list):
        print("Invalid report format: expected a JSON array of query records.")
        raise SystemExit(1)

    total = len(records)
    valid_scored = [
        r for r in records
        if isinstance(r.get("human_score_1_to_5"), (int, float))
        and not isinstance(r.get("human_score_1_to_5"), bool)
        and 1 <= r["human_score_1_to_5"] <= 5
    ]
    semantic_scored = [r for r in valid_scored if r.get("search_mode") == "semantic"]
    non_semantic_scored = len(valid_scored) - len(semantic_scored)
    unscored = total - len(valid_scored)

    print(
        f"Records: {total} | Scored (1-5): {len(valid_scored)} "
        f"(semantic={len(semantic_scored)}, non_semantic_or_unknown={non_semantic_scored}) | "
        f"Unscored: {unscored}"
    )

    if len(semantic_scored) < MIN_SC001_QUERIES:
        print(
            f"SC-001 Status: INCOMPLETE — requires at least {MIN_SC001_QUERIES} scored "
            f"semantic mood/context queries (found {len(semantic_scored)}). Threshold 80.0% not evaluated."
        )
        raise SystemExit(1)

    relevant = sum(1 for r in semantic_scored if r["human_score_1_to_5"] >= 4)
    rate = relevant / len(semantic_scored) * 100.0
    status = "PASS" if rate >= 80.0 else "FAIL"
    print(f"SC-001 Relevant (>=4, semantic only): {relevant}/{len(semantic_scored)} ({rate:.1f}%) — Target >= 80.0% [{status}]")
    if status != "PASS":
        raise SystemExit(1)


def main() -> None:
    parser = argparse.ArgumentParser(description="Run SC-001 semantic search relevance evaluation.")
    parser.add_argument("--queries", help="Path to newline-delimited query file (up to 100 queries).")
    parser.add_argument("--output", default="sc001-eval-output.json", help="Output JSON path for human scoring.")
    parser.add_argument("--score-report", help="Compute SC-001 pass rate from an annotated JSON file.")
    parser.add_argument("--chroma-dir", help="Optional dedicated ChromaDB directory for evaluation.")
    args = parser.parse_args()

    if args.score_report:
        summarize_scored(args.score_report)
        return

    from main import semantic_catalog  # noqa: E402
    from semantic_engine import SemanticEngine  # noqa: E402

    queries = load_queries(args.queries)
    catalog = semantic_catalog() or DEFAULT_SAMPLE_CATALOG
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

        Path(args.output).write_text(json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8")
        avg_ms = sum(latencies) / len(latencies) if latencies else 0.0
        print(f"Evaluated {len(records)} queries (vector={engine.vector_enabled}, avg_latency={avg_ms:.2f} ms) -> {args.output}")

    if args.chroma_dir:
        run_eval(args.chroma_dir)
    else:
        with tempfile.TemporaryDirectory(prefix="auratune-sc001-chroma-", ignore_cleanup_errors=True) as tmp_dir:
            run_eval(tmp_dir)


if __name__ == "__main__":
    main()
