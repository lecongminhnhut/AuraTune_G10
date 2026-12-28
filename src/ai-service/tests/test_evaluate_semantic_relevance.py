"""Unit tests for SC-001 semantic search relevance evaluator guards."""

import json
import sys
from pathlib import Path

import pytest

EVAL_DIR = Path(__file__).resolve().parents[2] / "backend" / "evaluation"
if str(EVAL_DIR) not in sys.path:
    sys.path.insert(0, str(EVAL_DIR))

import evaluate_semantic_relevance as ev  # noqa: E402

APPROVED_SNAPSHOT = {
    "source": "supabase",
    "snapshot_id": "pa5-catalog-v1",
    "sha256": "a" * 64,
    "song_count": 60,
    "approved": True,
}

APPROVED_MANIFEST = {
    "snapshot_id": "pa5-catalog-v1",
    "sha256": "a" * 64,
    "song_count": 60,
    "approved": True,
}

VALID_RESULT = [{"id": "1", "title": "Midnight Coffee", "artist": "AuraTune", "score": 0.91}]


def _record(index: int, *, query: str | None = None, search_mode: str = "semantic",
            top_results=None, score=4) -> dict:
    return {
        "query_id": f"Q{index:03d}",
        "query": f"mood query {index}" if query is None else query,
        "search_mode": search_mode,
        "top_results": VALID_RESULT if top_results is None else top_results,
        "human_score_1_to_5": score,
    }


def _write_json(tmp_path: Path, name: str, payload) -> Path:
    path = tmp_path / name
    path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    return path


def _manifest_path(tmp_path: Path, manifest: dict | None = None) -> str:
    return str(_write_json(tmp_path, "approved-snapshot.json", APPROVED_MANIFEST if manifest is None else manifest))


def test_load_queries_keeps_all_lines_above_100(tmp_path: Path) -> None:
    qfile = tmp_path / "queries.txt"
    qfile.write_text("\n".join(f"mood query {i}" for i in range(1, 102)), encoding="utf-8")
    assert len(ev.load_queries(str(qfile))) == 101


def test_build_snapshot_does_not_auto_approve_one_song_fixture_with_arbitrary_id() -> None:
    one_song = [{"song_id": "1", "title": "Only Song", "artist": "Artist"}]
    snapshot, reason = ev._build_snapshot_metadata(
        one_song, using_sample_catalog=False, snapshot_id="unverified-id", approved_manifest=None
    )
    assert snapshot["approved"] is False
    assert snapshot["song_count"] == 1
    assert "approved-snapshot" in reason


def test_build_snapshot_approves_only_exact_match_with_manifest() -> None:
    catalog = [
        {"song_id": str(i), "title": f"Song {i}", "artist": "Artist", "album": "Album", "genre": "lofi", "duration": 180, "lyrics": ""}
        for i in range(1, 52)
    ]
    manifest = {
        "snapshot_id": "pa5-catalog-v1",
        "sha256": ev._catalog_sha256(catalog),
        "song_count": 51,
        "approved": True,
    }
    ok_snap, _ = ev._build_snapshot_metadata(
        catalog, using_sample_catalog=False, snapshot_id="pa5-catalog-v1", approved_manifest=manifest
    )
    assert ok_snap["approved"] is True

    bad_sha_snap, bad_reason = ev._build_snapshot_metadata(
        [{**catalog[0], "title": "Tampered"}, *catalog[1:]],
        using_sample_catalog=False,
        snapshot_id="pa5-catalog-v1",
        approved_manifest=manifest,
    )
    assert bad_sha_snap["approved"] is False
    assert "sha256 mismatch" in bad_reason


def test_score_report_passes_at_exact_80_of_100(tmp_path: Path, capsys) -> None:
    records = [_record(i, score=4 if i <= 80 else 2) for i in range(1, 101)]
    report = _write_json(tmp_path, "pass_80_100.json", {"snapshot": APPROVED_SNAPSHOT, "records": records})
    ev.summarize_scored(str(report), _manifest_path(tmp_path))
    out = capsys.readouterr().out
    assert "80/100 (80.0%)" in out
    assert "[PASS]" in out


def test_score_report_fails_80_of_101_when_unscored_query_has_empty_results(tmp_path: Path, capsys) -> None:
    records = [_record(i, score=4 if i <= 80 else 2) for i in range(1, 101)]
    records.append(_record(101, top_results=[], score=None))
    report = _write_json(tmp_path, "fail_80_101.json", {"snapshot": APPROVED_SNAPSHOT, "records": records})
    with pytest.raises(SystemExit) as exc:
        ev.summarize_scored(str(report), _manifest_path(tmp_path))
    assert exc.value.code == 1
    out = capsys.readouterr().out
    assert "no_valid_results=1" in out
    assert "unscored_with_results=0" in out
    assert "80/101 (79.2%)" in out
    assert "[FAIL]" in out


@pytest.mark.parametrize("bad_results", [[], [{}], [{"id": "", "score": 0.8}], [{"id": "1"}]])
def test_score_report_counts_invalid_or_empty_results_as_not_relevant(
    tmp_path: Path, capsys, bad_results: list
) -> None:
    records = [_record(i, top_results=bad_results, score=4) for i in range(1, 101)]
    report = _write_json(tmp_path, "bad_results.json", {"snapshot": APPROVED_SNAPSHOT, "records": records})
    with pytest.raises(SystemExit) as exc:
        ev.summarize_scored(str(report), _manifest_path(tmp_path))
    assert exc.value.code == 1
    out = capsys.readouterr().out
    assert "no_valid_results=100" in out
    assert "0/100 (0.0%)" in out
    assert "[FAIL]" in out


def test_score_report_marks_unscored_with_valid_results_incomplete(tmp_path: Path, capsys) -> None:
    records = [_record(i, score=4 if i <= 80 else 2) for i in range(1, 101)]
    records.append(_record(101, top_results=VALID_RESULT, score=None))
    report = _write_json(tmp_path, "unscored_valid.json", {"snapshot": APPROVED_SNAPSHOT, "records": records})
    with pytest.raises(SystemExit) as exc:
        ev.summarize_scored(str(report), _manifest_path(tmp_path))
    assert exc.value.code == 1
    out = capsys.readouterr().out
    assert "unscored_with_results=1" in out
    assert "INCOMPLETE" in out


def test_score_report_deduplicates_normalized_queries_before_scoring(tmp_path: Path, capsys) -> None:
    records = [_record(i, query="i feel sad" if i % 2 else "  I FEEL SAD  ", score=5) for i in range(1, 101)]
    report = _write_json(tmp_path, "duplicates.json", {"snapshot": APPROVED_SNAPSHOT, "records": records})
    with pytest.raises(SystemExit) as exc:
        ev.summarize_scored(str(report), _manifest_path(tmp_path))
    assert exc.value.code == 1
    out = capsys.readouterr().out
    assert "Unique semantic: 1 " in out
    assert "duplicates=99" in out
    assert "INCOMPLETE" in out


def test_score_report_filters_fallback_before_applying_100_minimum(tmp_path: Path, capsys) -> None:
    records = [_record(1, search_mode="keyword_fallback", score=5)]
    records.extend(_record(i, score=4 if i <= 81 else 2) for i in range(2, 102))
    report = _write_json(tmp_path, "101_with_fallback.json", {"snapshot": APPROVED_SNAPSHOT, "records": records})
    ev.summarize_scored(str(report), _manifest_path(tmp_path))
    out = capsys.readouterr().out
    assert "Unique semantic: 100 " in out
    assert "non_semantic_or_unknown=1" in out
    assert "80/100 (80.0%)" in out
    assert "[PASS]" in out


def test_score_report_requires_approved_snapshot_manifest(tmp_path: Path, capsys) -> None:
    records = [_record(i, score=4) for i in range(1, 101)]
    report = _write_json(tmp_path, "valid_report_no_manifest.json", {"snapshot": APPROVED_SNAPSHOT, "records": records})
    with pytest.raises(SystemExit) as exc:
        ev.summarize_scored(str(report), None)
    assert exc.value.code == 1
    assert "INCOMPLETE" in capsys.readouterr().out


@pytest.mark.parametrize(
    "payload",
    [
        {"snapshot": {**APPROVED_SNAPSHOT, "source": "sample_default", "approved": False}, "records": [_record(i) for i in range(1, 101)]},
        {"snapshot": {**APPROVED_SNAPSHOT, "snapshot_id": None, "approved": False}, "records": [_record(i) for i in range(1, 101)]},
        {"snapshot": {k: v for k, v in APPROVED_SNAPSHOT.items() if k != "song_count"}, "records": [_record(i) for i in range(1, 101)]},
        {"snapshot": {**APPROVED_SNAPSHOT, "sha256": "x"}, "records": [_record(i) for i in range(1, 101)]},
        {"snapshot": {**APPROVED_SNAPSHOT, "song_count": 1}, "records": [_record(i) for i in range(1, 101)]},
        {"snapshot": {**APPROVED_SNAPSHOT, "snapshot_id": "unverified-id"}, "records": [_record(i) for i in range(1, 101)]},
        {"snapshot": {**APPROVED_SNAPSHOT, "sha256": "b" * 64}, "records": [_record(i) for i in range(1, 101)]},
        {"snapshot": {**APPROVED_SNAPSHOT, "song_count": 59}, "records": [_record(i) for i in range(1, 101)]},
        [_record(i) for i in range(1, 101)],
    ],
)
def test_score_report_rejects_unapproved_invalid_or_mismatched_snapshot(
    tmp_path: Path, capsys, payload
) -> None:
    report = _write_json(tmp_path, "bad_snapshot.json", payload)
    with pytest.raises(SystemExit) as exc:
        ev.summarize_scored(str(report), _manifest_path(tmp_path))
    assert exc.value.code == 1
    assert "INCOMPLETE" in capsys.readouterr().out
