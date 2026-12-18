import asyncio
import io
import json
import unittest
from types import SimpleNamespace
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import parse_qs, unquote, urlparse

import main
import semantic_engine as semantic_engine_mod
from semantic_engine import (
    SemanticEngine,
    _chunk_lyrics,
    audio_similarity,
    extract_audio_intent,
    lyrics_similarity,
    normalize,
)


class FakeCollection:
    def __init__(self, name):
        self.name = name
        self.records = {}

    def count(self):
        return len(self.records)

    def get(self, include=None):
        ids = list(self.records.keys())
        return {
            "ids": ids,
            "metadatas": [self.records[i]["metadata"] for i in ids],
        }

    def upsert(self, ids, documents, embeddings, metadatas):
        if len(ids) > getattr(self, "max_batch_size", 10_000):
            raise ValueError(f"Batch size {len(ids)} exceeds max_batch_size {self.max_batch_size}")
        for doc_id, doc, emb, meta in zip(ids, documents, embeddings, metadatas):
            self.records[doc_id] = {"document": doc, "embedding": emb, "metadata": meta}

    def delete(self, ids=None, where=None):
        if ids is not None:
            for doc_id in ids:
                self.records.pop(doc_id, None)
        if where is not None:
            target = where.get("song_id")
            to_remove = [k for k, v in self.records.items() if v["metadata"].get("song_id") == target]
            for k in to_remove:
                self.records.pop(k, None)

    def query(self, query_embeddings, n_results, include=None):
        q = query_embeddings[0]
        scored = []
        for rec in self.records.values():
            dot = sum(a * b for a, b in zip(q, rec["embedding"]))
            dist = 1.0 - dot
            scored.append((dist, rec["metadata"]))
        scored.sort(key=lambda item: item[0])
        top = scored[:n_results]
        return {
            "distances": [[item[0] for item in top]],
            "metadatas": [[item[1] for item in top]],
        }


class FakeChromaClient:
    def __init__(self, max_batch_size=None):
        self.collections = {}
        self.max_batch_size = max_batch_size

    def get_max_batch_size(self):
        return self.max_batch_size if self.max_batch_size is not None else 5461

    def get_or_create_collection(self, name, metadata=None):
        if name not in self.collections:
            col = FakeCollection(name)
            if self.max_batch_size is not None:
                col.max_batch_size = self.max_batch_size
            self.collections[name] = col
        return self.collections[name]


class FakeEmbeddingModel:
    """Maps sad/rain concepts to dim 0, upbeat/energy to dim 1, lofi/chill to dim 2."""

    def __init__(self):
        self.encode_calls = []

    def encode(self, texts, normalize_embeddings=True, show_progress_bar=False):
        self.encode_calls.append(list(texts))
        vectors = []
        for text in texts:
            low = text.lower()
            v = [0.0, 0.0, 0.0]
            if any(k in low for k in ("sad", "buồn", "mưa", "rain", "feel sad")):
                v[0] = 1.0
            if any(k in low for k in ("happy", "energy", "vui", "dance")):
                v[1] = 1.0
            if any(k in low for k in ("lofi", "chill", "focus")):
                v[2] = 1.0
            if v == [0.0, 0.0, 0.0]:
                v = [0.1, 0.1, 0.1]
            norm = sum(x * x for x in v) ** 0.5
            vectors.append([x / norm for x in v])
        return vectors


class FakeResponse:
    def __init__(self, rows):
        self.rows = rows

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def read(self):
        return json.dumps(self.rows).encode("utf-8")


class SemanticEngineTests(unittest.TestCase):
    def setUp(self):
        with patch.object(semantic_engine_mod, "SentenceTransformer", None), \
                patch.object(semantic_engine_mod, "chromadb", None):
            self.engine = SemanticEngine()

    def test_normalize_strips_lrc_timestamps_and_punctuation(self):
        text = "[01:23.45] Mưa rơi, nhẹ nhàng! (Remix)"
        self.assertEqual(normalize(text), "mua roi nhe nhang remix")

    def test_long_lyrics_match_outranks_missing_lyrics_partial_metadata(self):
        filler = " ".join(f"word{i}" for i in range(180))
        catalog = [
            {
                "song_id": "1",
                "title": "Mưa đêm",
                "genre": "ballad",
                "album": "",
                "artist": "Ca si A",
                "lyrics": None,
                "total_plays": 100,
            },
            {
                "song_id": "2",
                "title": "Rainy Window",
                "genre": "lofi",
                "album": "",
                "artist": "Ca si B",
                "lyrics": f"[00:12.00] Ngồi nghe mưa rơi buồn trong đêm. {filler}",
                "total_plays": 10,
            },
        ]
        results = self.engine.search("nghe mưa rơi buồn", catalog)
        self.assertEqual(results[0]["id"], "2")
        self.assertGreater(lyrics_similarity("nghe mưa rơi buồn", catalog[1]["lyrics"]), 0.8)

    def test_tie_breaking_uses_total_plays_desc_then_numeric_id_asc(self):
        catalog = [
            {"song_id": "10", "title": "Rain", "genre": "lofi", "album": "", "artist": "", "lyrics": None, "total_plays": 50},
            {"song_id": "2", "title": "Rain", "genre": "lofi", "album": "", "artist": "", "lyrics": None, "total_plays": 50},
            {"song_id": "3", "title": "Rain", "genre": "lofi", "album": "", "artist": "", "lyrics": None, "total_plays": 200},
            {"song_id": "4", "title": "Rain", "genre": "lofi", "album": "", "artist": "", "lyrics": None, "total_plays": None},
        ]
        results = self.engine.search("Rain", catalog)
        self.assertEqual([item["id"] for item in results], ["3", "2", "10", "4"])

    def test_direct_engine_pagination_offset_gt_zero_not_empty(self):
        catalog = [
            {"song_id": str(i), "title": "Rain Song", "genre": "lofi", "album": "", "artist": "", "lyrics": None, "total_plays": 100 - i}
            for i in range(1, 6)
        ]
        page1 = self.engine.search("Rain", catalog, limit=2, offset=0)
        page2 = self.engine.search("Rain", catalog, limit=2, offset=2)
        self.assertEqual([item["id"] for item in page1], ["1", "2"])
        self.assertEqual([item["id"] for item in page2], ["3", "4"])

    def test_vietnamese_diacritics_and_no_diacritics_match_equally(self):
        catalog = [{"song_id": "1", "title": "Mưa Rơi Nhẹ Nhàng", "genre": "ballad", "album": "", "artist": "", "lyrics": None}]
        with_diacritics = self.engine.search("mưa rơi", catalog)
        without_diacritics = self.engine.search("mua roi", catalog)
        self.assertEqual(len(with_diacritics), 1)
        self.assertAlmostEqual(with_diacritics[0]["score"], without_diacritics[0]["score"])


class AudioSignalTests(unittest.TestCase):
    def setUp(self):
        self.engine = SemanticEngine(model=None, client=None)

    def test_non_audio_query_returns_none_intent_for_renormalization(self):
        self.assertIsNone(extract_audio_intent("tìm bài hát của Hoàng Dũng"))

    def test_instrumental_and_duration_intent_ranking(self):
        catalog = [
            {
                "song_id": "1",
                "title": "Vocal Ballad",
                "genre": "ballad",
                "album": "",
                "artist": "Ca sĩ A",
                "lyrics": "Lời bài hát rất dài về tình yêu",
                "duration": 310,
            },
            {
                "song_id": "2",
                "title": "Focus Study",
                "genre": "lofi",
                "album": "",
                "artist": "AuraTune",
                "lyrics": None,
                "duration": 145,
            },
        ]
        res_inst = self.engine.search("nhạc không lời ngắn dưới 3 phút", catalog)
        self.assertEqual(res_inst[0]["id"], "2")
        self.assertGreater(res_inst[0]["score"], res_inst[1]["score"])

    def test_energetic_vs_gentle_audio_fields(self):
        upbeat = {"song_id": "1", "title": "Track A", "genre": "edm", "energy": 0.9, "tempo": 130, "lyrics": None}
        gentle = {"song_id": "2", "title": "Track B", "genre": "lofi", "energy": 0.25, "tempo": 78, "acousticness": 0.8, "lyrics": None}
        self.assertGreater(
            audio_similarity(extract_audio_intent("nhạc sôi động"), upbeat),
            audio_similarity(extract_audio_intent("nhạc sôi động"), gentle),
        )
        self.assertGreater(
            audio_similarity(extract_audio_intent("nhạc nhẹ nhàng"), gentle),
            audio_similarity(extract_audio_intent("nhạc nhẹ nhàng"), upbeat),
        )

    def test_duration_decimal_and_comparison_operators_preserved(self):
        self.assertEqual(extract_audio_intent("under 2.5 minutes"), {"duration_max": 150.0})
        self.assertEqual(extract_audio_intent("< 150 seconds"), {"duration_max": 150.0})
        self.assertEqual(extract_audio_intent("trên 3,5 phút"), {"duration_min": 210.0})


class SemanticVectorHybridTests(unittest.TestCase):
    def test_chunk_lyrics_strips_lrc_and_respects_max_words(self):
        long_lyrics = "\n".join(f"[00:{i:02d}.00] dòng lời thứ {i} với nhiều từ để tách đoạn" for i in range(15))
        chunks = _chunk_lyrics(long_lyrics, max_words=25, overlap_words=5)
        self.assertGreater(len(chunks), 2)
        self.assertTrue(all(len(c.split()) <= 25 for c in chunks))
        self.assertTrue(all("[00:" not in c for c in chunks))

    def test_vector_hybrid_search_syncs_incrementally_and_scores_chunk_max(self):
        model = FakeEmbeddingModel()
        client = FakeChromaClient()
        engine = SemanticEngine(model=model, client=client)
        self.assertTrue(engine.vector_enabled)

        filler = "\n".join("la la la neutral filler words here" for _ in range(12))
        catalog = [
            {
                "song_id": "1",
                "title": "Nỗi nhớ",
                "genre": "ballad",
                "album": "",
                "artist": "Ca sĩ A",
                "lyrics": f"{filler}\nĐêm mưa buồn rơi ngoài hiên",
                "total_plays": 10,
            },
            {
                "song_id": "2",
                "title": "Sunny Dance",
                "genre": "pop",
                "album": "",
                "artist": "Ca sĩ B",
                "lyrics": "happy energy all day",
                "total_plays": 500,
            },
        ]

        # Query in English ("i feel sad") has zero lexical overlap with Vietnamese lyrics ("buồn", "mưa")
        # yet vector search on chunked lyrics matches song "1" at top!
        first = engine.search("i feel sad", catalog)
        self.assertEqual(first[0]["id"], "1")
        self.assertGreater(first[0]["score"], first[1]["score"])
        # Calls: 1 metadata batch + 1 lyrics chunks batch + 1 query encode
        self.assertEqual(len(model.encode_calls), 3)

        # Second query with unchanged catalog must ONLY encode the query string (no catalog re-encoding)
        model.encode_calls.clear()
        second = engine.search("lofi chill", catalog)
        self.assertEqual(model.encode_calls, [["lofi chill"]])
        self.assertIsInstance(second, list)

    def test_vector_error_falls_back_cleanly_to_lexical(self):
        model = FakeEmbeddingModel()
        client = FakeChromaClient()
        engine = SemanticEngine(model=model, client=client)
        engine.sync_catalog = lambda _cat: (_ for _ in ()).throw(RuntimeError("chroma failure"))
        catalog = [{"song_id": "1", "title": "Lofi Chill", "genre": "lofi", "album": "", "artist": "", "lyrics": None, "total_plays": 10}]
        results = engine.search("lofi chill", catalog)
        self.assertEqual([item["id"] for item in results], ["1"])
        self.assertEqual(engine.last_search_mode, "keyword_fallback")

    def test_sync_catalog_splits_upserts_within_chroma_batch_limit(self):
        model = FakeEmbeddingModel()
        client = FakeChromaClient(max_batch_size=3)
        engine = SemanticEngine(model=model, client=client)
        long_lyrics = "\n".join(f"line {i} sad rain night mood words" for i in range(12))
        catalog = [
            {"song_id": "1", "title": "Song 1", "genre": "ballad", "album": "", "artist": "A", "lyrics": long_lyrics},
            {"song_id": "2", "title": "Song 2", "genre": "lofi", "album": "", "artist": "B", "lyrics": long_lyrics},
        ]
        stats = engine.sync_catalog(catalog)
        self.assertGreaterEqual(stats["indexed_lyrics_chunks"], 6)
        results = engine.search("sad rain", catalog)
        self.assertEqual(len(results), 2)
        self.assertEqual(engine.last_search_mode, "semantic")

    def test_restart_reindexes_incomplete_lyrics_chunks_after_batch_write_failure(self):
        model = FakeEmbeddingModel()
        client = FakeChromaClient(max_batch_size=2)
        engine = SemanticEngine(model=model, client=client)
        four_chunk_lyrics = "\n".join(f"line {i} sad rain night mood words alpha beta gamma" for i in range(16))
        expected_chunks = len(_chunk_lyrics(four_chunk_lyrics))
        self.assertGreater(expected_chunks, 2)
        catalog = [{"song_id": "1", "title": "Song 1", "genre": "ballad", "album": "", "artist": "A", "lyrics": four_chunk_lyrics}]

        lyrics_col = client.get_or_create_collection("songs_lyrics")
        orig_upsert = lyrics_col.upsert
        calls = 0

        def fail_second_batch(ids, documents, embeddings, metadatas):
            nonlocal calls
            calls += 1
            if calls == 2:
                raise RuntimeError("simulated second batch failure")
            return orig_upsert(ids, documents, embeddings, metadatas)

        lyrics_col.upsert = fail_second_batch
        with self.assertRaises(RuntimeError):
            engine.sync_catalog(catalog)
        # Only first 2 of 4 chunks were persisted before the error
        self.assertEqual(lyrics_col.count(), 2)

        # Simulate restart with a fresh SemanticEngine reading the same ChromaDB client
        lyrics_col.upsert = orig_upsert
        restarted = SemanticEngine(model=model, client=client)
        restarted._ensure_hashes_loaded()
        self.assertNotIn("1", restarted._synced_lyrics_hashes)

        stats = restarted.sync_catalog(catalog)
        self.assertEqual(stats["indexed_lyrics_chunks"], expected_chunks)
        self.assertEqual(lyrics_col.count(), expected_chunks)
        self.assertIn("1", restarted._synced_lyrics_hashes)


class SemanticCatalogAndEndpointTests(unittest.TestCase):
    def setUp(self):
        main.invalidate_semantic_catalog_cache()

    def call_recommend(self, songs, artists=None, *, select_failures=None, limit=2, offset=1):
        requests = []
        select_failures = select_failures or set()
        artists = artists or []

        def urlopen(request, timeout):
            parsed = urlparse(request.full_url)
            params = parse_qs(parsed.query)
            select = unquote(params.get("select", [""])[0])
            start = int(params.get("offset", [0])[0])
            count = int(params.get("limit", [500])[0])
            requests.append((parsed.path, select, start, count))
            if parsed.path.endswith("/songs") and select in select_failures:
                raise HTTPError(request.full_url, 400, "Bad Request", {}, io.BytesIO(b'{"code":"PGRST200"}'))
            source = songs if parsed.path.endswith("/songs") else artists
            return FakeResponse(source[start:start + count])

        req = main.RecommendRequest(purpose="semantic_search", query="rain", limit=limit, offset=offset)
        http_req = SimpleNamespace(headers={"X-Internal-Api-Key": "internal"})
        with patch.object(main.settings, "SUPABASE_URL", "http://localhost:3000"), \
                patch.object(main.settings, "SUPABASE_SERVICE_ROLE_KEY", "test-key"), \
                patch.object(main.settings, "INTERNAL_API_KEY", "internal"), \
                patch.object(semantic_engine_mod, "SentenceTransformer", None), \
                patch.object(semantic_engine_mod, "chromadb", None), \
                patch.object(main, "semantic_engine", SemanticEngine()), \
                patch.object(main, "urlopen", side_effect=urlopen):
            res = asyncio.run(main.recommend(req, http_req))
        return res, requests

    def test_visibility_pagination_beyond_500_and_no_offset_slicing(self):
        songs = [{"song_id": str(i), "title": "Other", "is_active": True} for i in range(1, 505)]
        songs[0]["title"] = "Rain"
        songs[0]["is_active"] = False
        songs[1]["title"] = "Rain"
        songs[1]["deleted_at"] = "2026-01-01"
        songs[2]["title"] = "Rain"
        songs[2]["management_artist_id"] = "99"
        songs[2]["artist_preference"] = "active"
        songs[-1]["title"] = "Rain"
        songs[-2]["title"] = "Rain"
        songs[-2]["total_plays"] = 999

        res, requests = self.call_recommend(songs, artists=[{"id": "100"}], limit=1, offset=1)
        self.assertTrue(res["success"])
        self.assertEqual([item["id"] for item in res["data"]], ["503", "504"])
        self.assertIn(("/rest/v1/songs", "*,albums(title,artists(name))", 500, 500), requests)

    def test_falls_back_safely_when_artists_or_albums_relation_returns_400(self):
        songs = [{"song_id": "1", "title": "Rain", "artist": "Fallback Artist", "is_active": True}]
        res, requests = self.call_recommend(
            songs,
            select_failures={"*,albums(title,artists(name))", "*,albums(title)"},
            limit=10,
            offset=0,
        )
        self.assertTrue(res["success"])
        self.assertEqual([item["id"] for item in res["data"]], ["1"])
        self.assertEqual(requests[-1][1], "*")

    def test_semantic_catalog_ttl_cache_hit_and_expire(self):
        reads = 0

        def urlopen(request, timeout):
            nonlocal reads
            reads += 1
            return FakeResponse([{"song_id": str(reads), "title": f"Song {reads}", "is_active": True}])

        with patch.object(main.settings, "SUPABASE_URL", "http://localhost:3000"), \
                patch.object(main.settings, "SUPABASE_SERVICE_ROLE_KEY", "test-key"), \
                patch.object(main, "urlopen", side_effect=urlopen):
            first = main.semantic_catalog(ttl_seconds=0.08)
            second = main.semantic_catalog(ttl_seconds=0.08)
            self.assertEqual(reads, 1)
            self.assertEqual(first[0]["song_id"], second[0]["song_id"])

            import time
            time.sleep(0.11)
            third = main.semantic_catalog(ttl_seconds=0.08)
            self.assertEqual(reads, 2)
            self.assertEqual(third[0]["song_id"], "2")

    def test_recommend_reports_keyword_fallback_when_vector_fails(self):
        req = main.RecommendRequest(purpose="semantic_search", query="rain", limit=10, offset=0)
        http_req = SimpleNamespace(headers={"X-Internal-Api-Key": "internal"})
        with patch.object(semantic_engine_mod, "SentenceTransformer", None), \
                patch.object(semantic_engine_mod, "chromadb", None):
            broken_engine = SemanticEngine()
        with patch.object(main, "semantic_engine", broken_engine), \
                patch.object(main, "semantic_catalog", return_value=[{"song_id": "1", "title": "Rain", "genre": "lofi", "album": "", "artist": "", "lyrics": None}]), \
                patch.object(main.settings, "INTERNAL_API_KEY", "internal"):
            res = asyncio.run(main.recommend(req, http_req))
        self.assertTrue(res["success"])
        self.assertEqual(res["meta"]["search_mode"], "keyword_fallback")


if __name__ == "__main__":
    unittest.main()
