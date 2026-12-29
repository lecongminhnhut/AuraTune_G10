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
MIN_APPROVED_SONGS = 51
_SHA256_RE = re.compile(r"^[0-9a-fA-F]{64}$")
_DISALLOWED_SNAPSHOT_SOURCES = {"", "sample", "sample_default", "unknown"}
# Mirrors semantic_engine.AUDIO_FIELDS so --score-report stays fast without importing ML deps.
RANKING_AUDIO_FIELDS = (
    "tempo",
    "bpm",
    "key",
    "mode",
    "energy",
    "valence",
    "danceability",
    "acousticness",
    "instrumentalness",
    "speechiness",
    "loudness",
    "liveness",
    "time_signature",
    "duration",
)
RANKING_TEXT_FIELDS = ("title", "artist", "album", "genre", "lyrics")


def load_queries(path: str | None) -> list[str]:
    if not path:
        return SAMPLE_QUERIES
    return [line.strip() for line in Path(path).read_text(encoding="utf-8").splitlines() if line.strip()]


def _normalize_query_key(value: object) -> str:
    if not isinstance(value, str):
        return ""
    return re.sub(r"\s+", " ", value.strip()).casefold()


def _canonical_ranking_number(value: object) -> object:
    if value is None or isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        if not math.isfinite(value):
            return str(value)
        return int(value) if float(value).is_integer() else float(value)
    if isinstance(value, str):
        stripped = value.strip()
        if not stripped:
            return None
        try:
            num = float(stripped)
        except ValueError:
            return stripped
        if not math.isfinite(num):
            return stripped
        return int(num) if num.is_integer() else num
    return value


def _catalog_sha256(catalog: list[dict]) -> str:
    canonical = sorted(
        (
            {
                "song_id": "" if row.get("song_id") is None else str(row.get("song_id")),
                **{field: "" if row.get(field) is None else str(row.get(field)) for field in RANKING_TEXT_FIELDS},
                "total_plays": _canonical_ranking_number(row.get("total_plays")),
                **{field: _canonical_ranking_number(row.get(field)) for field in RANKING_AUDIO_FIELDS},
            }
            for row in catalog
        ),
        key=lambda item: item["song_id"],
    )
    payload = json.dumps(
        canonical, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def _is_non_empty_str(value: object) -> bool:
    return isinstance(value, str) and bool(value.strip())


def _is_valid_sha256(value: object) -> bool:
    return isinstance(value, str) and bool(_SHA256_RE.match(value.strip()))


def _is_valid_song_count(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and value >= MIN_APPROVED_SONGS


def _validate_snapshot_fields(snapshot: object, *, require_source: bool = True) -> tuple[bool, str]:
    if not isinstance(snapshot, dict):
        return False, "missing catalog snapshot metadata"
    raw_source = snapshot.get("source")
    if require_source or "source" in snapshot:
        if not isinstance(raw_source, str):
            return False, "invalid catalog source (expected non-empty string)"
        source = raw_source.strip().lower()
        if source in _DISALLOWED_SNAPSHOT_SOURCES:
            return False, f"disallowed catalog source '{source or 'missing'}'"
    else:
        source = "manifest"
    if snapshot.get("approved") is not True:
        return False, "snapshot is not marked approved"
    snapshot_id = snapshot.get("snapshot_id")
    if not _is_non_empty_str(snapshot_id):
        return False, "invalid or missing snapshot_id (expected non-empty string)"
    sha256 = snapshot.get("sha256")
    if not _is_valid_sha256(sha256):
        return False, "invalid or missing sha256 (expected 64 hex characters)"
    song_count = snapshot.get("song_count")
    if not _is_valid_song_count(song_count):
        return False, f"invalid or missing song_count (expected integer >= {MIN_APPROVED_SONGS})"
    return True, f"source={source}, snapshot_id={snapshot_id.strip()}, sha256={sha256.strip().lower()[:12]}, song_count={song_count}"


def _load_approved_manifest(path: str | None) -> tuple[dict | None, str]:
    if not path:
        return None, "missing --approved-snapshot manifest from PA5-11"
    manifest_path = Path(path)
    if not manifest_path.is_file():
        return None, f"approved snapshot manifest not found: {path}"
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        return None, f"failed to read approved snapshot manifest: {error}"
    ok, info = _validate_snapshot_fields(manifest, require_source=False)
    if not ok:
        return None, f"invalid approved snapshot manifest ({info})"
    return manifest, info


def _is_approved_snapshot(snapshot: object, manifest: dict | None) -> tuple[bool, str]:
    ok, info = _validate_snapshot_fields(snapshot, require_source=True)
    if not ok:
        return False, info
    if manifest is None:
        return False, "missing approved snapshot manifest"
    man_ok, man_info = _validate_snapshot_fields(manifest, require_source=False)
    if not man_ok:
        return False, f"invalid approved snapshot manifest ({man_info})"
    assert isinstance(snapshot, dict)
    assert isinstance(manifest, dict)
    rep_id = snapshot["snapshot_id"].strip()
    man_id = manifest["snapshot_id"].strip()
    if rep_id != man_id:
        return False, f"snapshot_id mismatch (report='{rep_id}', approved='{man_id}')"
    rep_sha = snapshot["sha256"].strip().lower()
    man_sha = manifest["sha256"].strip().lower()
    if rep_sha != man_sha:
        return False, f"sha256 mismatch (report='{rep_sha[:12]}', approved='{man_sha[:12]}')"
    rep_count = snapshot["song_count"]
    man_count = manifest["song_count"]
    if rep_count != man_count:
        return False, f"song_count mismatch (report={rep_count}, approved={man_count})"
    return True, info


def _build_snapshot_metadata(
    catalog: list[dict],
    *,
    using_sample_catalog: bool,
    snapshot_id: object = None,
    approved_manifest: dict | None = None,
) -> tuple[dict, str]:
    source = "sample_default" if using_sample_catalog else "supabase"
    sha256 = _catalog_sha256(catalog)
    song_count = len(catalog)
    snapshot = {
        "source": source,
        "snapshot_id": None,
        "sha256": sha256,
        "song_count": song_count,
        "approved": False,
    }
    if snapshot_id is not None:
        if not _is_non_empty_str(snapshot_id):
            return snapshot, "invalid snapshot_id (expected non-empty string)"
        clean_id = snapshot_id.strip()
    else:
        clean_id = None

    manifest_id = None
    if approved_manifest is not None:
        man_ok, man_info = _validate_snapshot_fields(approved_manifest, require_source=False)
        if not man_ok:
            snapshot["snapshot_id"] = clean_id
            return snapshot, f"invalid approved snapshot manifest ({man_info})"
        manifest_id = approved_manifest["snapshot_id"].strip()

    snapshot["snapshot_id"] = clean_id or manifest_id
    if using_sample_catalog:
        return snapshot, "sample catalog cannot be approved for SC-001"
    if approved_manifest is None:
        return snapshot, "missing --approved-snapshot manifest from PA5-11"
    if clean_id and clean_id != manifest_id:
        return snapshot, f"--snapshot-id '{clean_id}' does not match manifest '{manifest_id}'"
    candidate = {**snapshot, "approved": True}
    ok, info = _is_approved_snapshot(candidate, approved_manifest)
    if not ok:
        return snapshot, info
    return candidate, info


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


def summarize_scored(path: str, approved_snapshot_path: str | None = None) -> None:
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

    manifest, manifest_info = _load_approved_manifest(approved_snapshot_path)
    if manifest is None:
        print(
            f"SC-001 Status: INCOMPLETE — cannot evaluate SC-001 without an approved PA5-11 snapshot manifest "
            f"({manifest_info})."
        )
        raise SystemExit(1)

    snapshot_ok, snapshot_info = _is_approved_snapshot(snapshot, manifest)
    if not snapshot_ok:
        print(
            f"SC-001 Status: INCOMPLETE — report snapshot does not match approved PA5-11 snapshot "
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
    parser.add_argument("--snapshot-id", help="Catalog snapshot identifier (must match --approved-snapshot for approved runs).")
    parser.add_argument("--approved-snapshot", help="Path to PA5-11 approved catalog snapshot manifest JSON (snapshot_id, sha256, song_count>=51, approved=true).")
    parser.add_argument("--score-report", help="Compute SC-001 pass rate from an annotated JSON report.")
    parser.add_argument("--chroma-dir", help="Optional dedicated ChromaDB directory for evaluation.")
    args = parser.parse_args()

    if args.score_report:
        summarize_scored(args.score_report, args.approved_snapshot)
        return

    from main import semantic_catalog  # noqa: E402
    from semantic_engine import SemanticEngine  # noqa: E402

    manifest = None
    manifest_note = ""
    if args.approved_snapshot:
        manifest, manifest_note = _load_approved_manifest(args.approved_snapshot)

    queries = load_queries(args.queries)
    live_catalog = semantic_catalog()
    using_sample_catalog = not live_catalog
    catalog = live_catalog if live_catalog else DEFAULT_SAMPLE_CATALOG
    snapshot, snapshot_reason = _build_snapshot_metadata(
        catalog,
        using_sample_catalog=using_sample_catalog,
        snapshot_id=args.snapshot_id,
        approved_manifest=manifest,
    )
    if args.approved_snapshot and manifest is None:
        snapshot_reason = manifest_note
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
                f"Note: dry-run output only ({snapshot_reason}); "
                "cannot be used to conclude SC-001."
            )

    if args.chroma_dir:
        run_eval(args.chroma_dir)
    else:
        with tempfile.TemporaryDirectory(prefix="auratune-sc001-chroma-", ignore_cleanup_errors=True) as tmp_dir:
            run_eval(tmp_dir)


if __name__ == "__main__":
    main()
