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


def test_ranking_audio_fields_match_semantic_engine() -> None:
    ai_service_dir = Path(__file__).resolve().parents[1]
    if str(ai_service_dir) not in sys.path:
        sys.path.insert(0, str(ai_service_dir))
    import semantic_engine  # noqa: E402

    assert list(ev.RANKING_AUDIO_FIELDS) == list(semantic_engine.AUDIO_FIELDS)


def test_catalog_sha256_invalidates_manifest_on_total_plays_or_audio_change(tmp_path: Path, capsys) -> None:
    base_catalog = [
        {
            "song_id": str(i),
            "title": f"Song {i}",
            "artist": "Artist",
            "album": "Album",
            "genre": "lofi",
            "lyrics": "quiet rain",
            "total_plays": 100,
            "tempo": 80.0,
            "energy": 0.3,
            "duration": 180,
        }
        for i in range(1, 52)
    ]
    old_sha = ev._catalog_sha256(base_catalog)
    old_manifest = {
        "snapshot_id": "pa5-catalog-v1",
        "sha256": old_sha,
        "song_count": 51,
        "approved": True,
    }
    manifest_file = _manifest_path(tmp_path, old_manifest)

    for label, changes in [
        ("total_plays", {"total_plays": 999999}),
        ("tempo_and_energy", {"tempo": 128.0, "energy": 0.85}),
        *[(field, {field: 1.0 if field not in {"duration", "tempo", "bpm"} else 222.0}) for field in ev.RANKING_AUDIO_FIELDS],
    ]:
        mutated = [
            {**row, **changes} if row["song_id"] == "6" else row
            for row in base_catalog
        ]
        mutated_sha = ev._catalog_sha256(mutated)
        assert mutated_sha != old_sha, f"Expected sha256 to change when {label} changes"
        snap, reason = ev._build_snapshot_metadata(
            mutated,
            using_sample_catalog=False,
            snapshot_id="pa5-catalog-v1",
            approved_manifest=old_manifest,
        )
        assert snap["approved"] is False, f"Expected approved=False when {label} changes"
        assert "sha256 mismatch" in reason

    tampered_report = _write_json(
        tmp_path,
        "tampered_plays.json",
        {
            "snapshot": {
                "source": "supabase",
                "snapshot_id": "pa5-catalog-v1",
                "sha256": ev._catalog_sha256([{**r, "total_plays": 999999} if r["song_id"] == "6" else r for r in base_catalog]),
                "song_count": 51,
                "approved": True,
            },
            "records": [_record(i, score=4) for i in range(1, 101)],
        },
    )
    with pytest.raises(SystemExit) as exc:
        ev.summarize_scored(str(tampered_report), manifest_file)
    assert exc.value.code == 1
    out = capsys.readouterr().out
    assert "sha256 mismatch" in out
    assert "INCOMPLETE" in out


def test_catalog_sha256_canonicalizes_row_order_and_numeric_format() -> None:
    cat_a = [
        {"song_id": "1", "title": "A", "total_plays": 100, "tempo": 128},
        {"song_id": "2", "title": "B", "total_plays": 50, "energy": None},
    ]
    cat_b = [
        {"song_id": "2", "title": "B", "total_plays": "50.0"},
        {"song_id": "1", "title": "A", "total_plays": 100.0, "tempo": "128.0"},
    ]
    cat_zero_vs_none = [
        {"song_id": "1", "title": "A", "total_plays": 100, "tempo": 128},
        {"song_id": "2", "title": "B", "total_plays": 0, "energy": None},
    ]
    cat_missing_vs_zero = [
        {"song_id": "1", "title": "A", "total_plays": 100, "tempo": 128},
        {"song_id": "2", "title": "B", "total_plays": None, "energy": None},
    ]
    assert ev._catalog_sha256(cat_a) == ev._catalog_sha256(cat_b)
    assert ev._catalog_sha256(cat_zero_vs_none) != ev._catalog_sha256(cat_missing_vs_zero)


@pytest.mark.parametrize("bad_id", [123, 45.6, True, ["pa5"], {"id": "pa5"}, "   "])
def test_non_string_snapshot_id_returns_incomplete_without_crash(tmp_path: Path, capsys, bad_id) -> None:
    valid_records = [_record(i, score=4) for i in range(1, 101)]
    valid_manifest_path = _manifest_path(tmp_path, APPROVED_MANIFEST)
    bad_manifest = {**APPROVED_MANIFEST, "snapshot_id": bad_id}
    bad_manifest_path = str(_write_json(tmp_path, "bad-manifest.json", bad_manifest))
    valid_report_path = _write_json(tmp_path, "valid-report.json", {"snapshot": APPROVED_SNAPSHOT, "records": valid_records})
    bad_report_path = _write_json(tmp_path, "bad-report.json", {"snapshot": {**APPROVED_SNAPSHOT, "snapshot_id": bad_id}, "records": valid_records})

    for report_path, manifest_path in [
        (bad_report_path, valid_manifest_path),
        (valid_report_path, bad_manifest_path),
        (bad_report_path, bad_manifest_path),
    ]:
        with pytest.raises(SystemExit) as exc:
            ev.summarize_scored(str(report_path), manifest_path)
        assert exc.value.code == 1
        out = capsys.readouterr().out
        assert "INCOMPLETE" in out
        assert "snapshot_id" in out

    catalog = [{"song_id": str(i), "title": f"Song {i}"} for i in range(1, 52)]
    snap_arg, reason_arg = ev._build_snapshot_metadata(
        catalog, using_sample_catalog=False, snapshot_id=bad_id, approved_manifest=APPROVED_MANIFEST
    )
    assert snap_arg["approved"] is False
    assert "snapshot_id" in reason_arg

    snap_man, reason_man = ev._build_snapshot_metadata(
        catalog, using_sample_catalog=False, snapshot_id="pa5-catalog-v1", approved_manifest=bad_manifest
    )
    assert snap_man["approved"] is False
    assert "snapshot_id" in reason_man


def test_non_string_source_returns_incomplete_without_crash(tmp_path: Path, capsys) -> None:
    report = _write_json(
        tmp_path,
        "bad-source.json",
        {"snapshot": {**APPROVED_SNAPSHOT, "source": 123}, "records": [_record(i, score=4) for i in range(1, 101)]},
    )
    with pytest.raises(SystemExit) as exc:
        ev.summarize_scored(str(report), _manifest_path(tmp_path))
    assert exc.value.code == 1
    out = capsys.readouterr().out
    assert "INCOMPLETE" in out
    assert "source" in out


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
