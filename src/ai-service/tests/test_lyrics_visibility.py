import asyncio
import json
import unittest
from types import SimpleNamespace
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

import main


class FakeResponse:
    def __init__(self, rows):
        self.rows = rows

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def read(self):
        return json.dumps(self.rows).encode("utf-8")


class LyricsVisibilityTests(unittest.TestCase):
    def search(self, songs, artists, *, limit=1, offset=0, managed_media_ready=False):
        requests = []

        def urlopen(request, timeout):
            parsed = urlparse(request.full_url)
            params = parse_qs(parsed.query)
            start = int(params.get("offset", [0])[0])
            count = int(params.get("limit", [500])[0])
            requests.append((parsed.path, start, count))
            source = songs if parsed.path.endswith("/songs") else artists
            return FakeResponse(source[start:start + count])

        with patch.object(main.settings, "SUPABASE_URL", "http://localhost:3000"), \
                patch.object(main.settings, "SUPABASE_SERVICE_ROLE_KEY", "test-key"), \
                patch.object(main.settings, "INTERNAL_API_KEY", "internal"), \
                patch.object(main.semantic_engine, "model", None), \
                patch.object(main, "urlopen", side_effect=urlopen):
            result = asyncio.run(main.search_lyrics(
                main.LyricsSearchRequest(query="đúng lời", limit=limit, offset=offset,
                                         managed_media_ready=managed_media_ready),
                SimpleNamespace(headers={"X-Internal-Api-Key": "internal"}),
            ))
        return result, requests

    def test_hidden_song_does_not_occupy_first_page(self):
        songs = [
            {"song_id": "1", "lyrics": "đúng lời", "is_active": False},
            {"song_id": "2", "lyrics": "đúng lời", "is_active": True},
            {"song_id": "3", "lyrics": "đúng lời", "is_active": True},
        ]
        first, _ = self.search(songs, [])
        self.assertEqual([item["id"] for item in first["data"]], ["2"])
        self.assertEqual(first["pagination"]["next_offset"], 1)
        second, _ = self.search(songs, [], offset=1)
        self.assertEqual([item["id"] for item in second["data"]], ["3"])

    def test_reads_beyond_postgrest_limit_before_ranking(self):
        songs = [{"song_id": str(index), "lyrics": "không khớp"} for index in range(1, 1002)]
        songs[0]["lyrics"] = "đúng lời"
        songs[0]["is_active"] = False
        songs[-1]["lyrics"] = "đúng lời"
        result, requests = self.search(songs, [])
        self.assertEqual([item["id"] for item in result["data"]], ["1001"])
        self.assertIn(("/rest/v1/songs", 1000, 500), requests)

    def test_managed_song_requires_public_artist(self):
        songs = [
            {"song_id": "1", "lyrics": "đúng lời", "management_artist_id": "10", "artist_preference": "active"},
            {"song_id": "2", "lyrics": "đúng lời", "management_artist_id": "11", "artist_preference": "active"},
        ]
        result, _ = self.search(songs, [{"id": "11"}], managed_media_ready=True)
        self.assertEqual([item["id"] for item in result["data"]], ["2"])
        self.assertEqual(result["meta"]["search_mode"], "keyword_fallback")
        disabled, _ = self.search(songs, [{"id": "11"}])
        self.assertEqual(disabled["data"], [])

    def test_semantic_lyrics_uses_songs_lyrics_without_touching_metadata(self):
        class FakeCollection:
            def __init__(self, initial=None):
                self.items = dict(initial or {})
                self.deleted_ids = []

            def get(self, where=None, include=None):
                entries = list(self.items.items())
                if where and "song_id" in where:
                    cond = where["song_id"]
                    wanted = set(cond["$in"]) if isinstance(cond, dict) and "$in" in cond else {str(cond)}
                    entries = [(k, v) for k, v in entries if str(v["meta"].get("song_id")) in wanted]
                return {
                    "ids": [k for k, _ in entries],
                    "metadatas": [v["meta"] for _, v in entries],
                    "embeddings": [v["emb"] for _, v in entries],
                }

            def upsert(self, ids, documents, embeddings, metadatas):
                for cid, doc, emb, meta in zip(ids, documents, embeddings, metadatas):
                    self.items[cid] = {"doc": doc, "emb": emb, "meta": meta}

            def delete(self, ids=None, where=None):
                if ids is not None:
                    for cid in ids:
                        self.items.pop(cid, None)
                        self.deleted_ids.append(cid)
                elif where and "song_id" in where:
                    target = where["song_id"]
                    for cid in [k for k, v in self.items.items() if v["meta"].get("song_id") == target]:
                        self.items.pop(cid, None)

            def count(self):
                return len(self.items)

            def query(self, query_embeddings, n_results, include=None):
                q = query_embeddings[0]
                scored = []
                for v in self.items.values():
                    dot = sum(a * b for a, b in zip(q, v["emb"]))
                    scored.append((1.0 - dot, v["meta"]))
                scored.sort(key=lambda item: item[0])
                top = scored[:n_results]
                return {"distances": [[d for d, _ in top]], "metadatas": [[m for _, m in top]]}

        class FakeModel:
            def encode(self, texts, normalize_embeddings=True, show_progress_bar=False):
                vectors = []
                for text in texts:
                    lowered = text.lower()
                    if any(term in lowered for term in ("ô kính", "khung cửa", "giọt mưa")):
                        vectors.append([1.0, 0.0])
                    else:
                        vectors.append([0.0, 1.0])
                return vectors

        from semantic_engine import SemanticEngine
        engine = SemanticEngine.__new__(SemanticEngine)
        engine.model = FakeModel()
        engine.client = None
        engine.metadata_collection = FakeCollection({"no-lyrics": {"doc": "ambient", "emb": [0.0, 1.0], "meta": {"song_id": "no-lyrics", "content_hash": "h0"}}})
        engine.lyrics_collection = FakeCollection()
        engine._synced_meta_hashes = {"no-lyrics": "h0"}
        engine._synced_lyrics_hashes = {}
        engine._hashes_loaded = True
        engine.last_search_mode = "semantic"
        engine.last_lyrics_search_mode = "semantic"

        songs = [
            {"song_id": "9300015", "lyrics": "Giọt mưa khẽ rơi trên khung cửa cũ", "total_plays": 920},
            {"song_id": "9300027", "lyrics": "Hands up celebrating under neon skies", "total_plays": 1980},
        ]

        def urlopen(request, timeout):
            return FakeResponse(songs if urlparse(request.full_url).path.endswith("/songs") else [])

        with patch.object(main.settings, "SUPABASE_URL", "http://localhost:3000"), \
                patch.object(main.settings, "SUPABASE_SERVICE_ROLE_KEY", "test-key"), \
                patch.object(main.settings, "INTERNAL_API_KEY", "internal"), \
                patch.object(main, "semantic_engine", engine), \
                patch.object(main, "urlopen", side_effect=urlopen):
            result = asyncio.run(main.search_lyrics(
                main.LyricsSearchRequest(query="nước từ trời gõ nhẹ lên ô kính xưa", limit=20, offset=0),
                SimpleNamespace(headers={"X-Internal-Api-Key": "internal"}),
            ))

        self.assertEqual(result["meta"]["search_mode"], "semantic")
        self.assertEqual(result["data"][0]["id"], "9300015")
        self.assertIn("no-lyrics", engine.metadata_collection.items)
        self.assertEqual(engine.metadata_collection.deleted_ids, [])

    def test_lyrics_index_recovery_preserves_metadata_collection(self):
        class FakeCollection:
            def __init__(self, initial=None, fail_first_query=False):
                self.items = dict(initial or {})
                self.fail_first_query = fail_first_query

            def get(self, where=None, include=None):
                if where is not None and self.fail_first_query:
                    self.fail_first_query = False
                    raise RuntimeError("corrupted lyrics index")
                entries = list(self.items.items())
                if where and "song_id" in where:
                    cond = where["song_id"]
                    wanted = set(cond["$in"]) if isinstance(cond, dict) and "$in" in cond else {str(cond)}
                    entries = [(k, v) for k, v in entries if str(v["meta"].get("song_id")) in wanted]
                return {
                    "ids": [k for k, _ in entries],
                    "metadatas": [v["meta"] for _, v in entries],
                    "embeddings": [v["emb"] for _, v in entries],
                }

            def upsert(self, ids, documents, embeddings, metadatas):
                for cid, doc, emb, meta in zip(ids, documents, embeddings, metadatas):
                    self.items[cid] = {"doc": doc, "emb": emb, "meta": meta}

            def delete(self, ids=None, where=None):
                if ids is not None:
                    for cid in ids:
                        self.items.pop(cid, None)
                elif where and "song_id" in where:
                    target = where["song_id"]
                    for cid in [k for k, v in self.items.items() if v["meta"].get("song_id") == target]:
                        self.items.pop(cid, None)

            def count(self):
                return len(self.items)

            def query(self, query_embeddings, n_results, include=None):
                if self.fail_first_query:
                    self.fail_first_query = False
                    raise RuntimeError("corrupted lyrics index")
                q = query_embeddings[0]
                scored = [(1.0 - sum(a * b for a, b in zip(q, v["emb"])), v["meta"]) for v in self.items.values()]
                scored.sort(key=lambda item: item[0])
                top = scored[:n_results]
                return {"distances": [[d for d, _ in top]], "metadatas": [[m for _, m in top]]}

        class FakeClient:
            def __init__(self, meta_col, lyrics_col):
                self.collections = {"songs_metadata": meta_col, "songs_lyrics": lyrics_col}
                self.deleted = []

            def delete_collection(self, name):
                self.deleted.append(name)
                self.collections.pop(name, None)

            def get_or_create_collection(self, name, metadata=None):
                if name not in self.collections:
                    self.collections[name] = FakeCollection()
                return self.collections[name]

        class FakeModel:
            def encode(self, texts, normalize_embeddings=True, show_progress_bar=False):
                return [[1.0, 0.0] for _ in texts]

        from semantic_engine import SemanticEngine
        meta_col = FakeCollection({"no-lyrics": {"doc": "ambient", "emb": [0.0, 1.0], "meta": {"song_id": "no-lyrics", "content_hash": "h0"}}})
        lyrics_col = FakeCollection(fail_first_query=True)
        engine = SemanticEngine.__new__(SemanticEngine)
        engine.model = FakeModel()
        engine.client = FakeClient(meta_col, lyrics_col)
        engine.metadata_collection = meta_col
        engine.lyrics_collection = lyrics_col
        engine._synced_meta_hashes = {"no-lyrics": "h0"}
        engine._synced_lyrics_hashes = {}
        engine._hashes_loaded = True
        engine.last_search_mode = "semantic"
        engine.last_lyrics_search_mode = "semantic"

        results = engine.search_lyrics(
            "nước từ trời gõ nhẹ lên ô kính xưa",
            [{"song_id": "9300015", "lyrics": "Giọt mưa khẽ rơi trên khung cửa cũ", "total_plays": 920}],
        )
        self.assertEqual(engine.last_lyrics_search_mode, "semantic")
        self.assertEqual([item["id"] for item in results], ["9300015"])
        self.assertEqual(engine.client.deleted, ["songs_lyrics"])
        self.assertIn("no-lyrics", engine.metadata_collection.items)
        self.assertEqual(engine._synced_meta_hashes, {"no-lyrics": "h0"})

    def test_semantic_lyrics_returns_nothing_for_an_unrelated_query(self):
        from semantic_engine import SemanticEngine

        class Collection:
            """Cosine distances of three songs, in the order of a real query against the PA5 seed."""
            def __init__(self, distances):
                self.distances = distances

            def count(self):
                return len(self.distances)

            def get(self, where=None, include=None):
                import math
                ids = list(self.distances.keys())
                if where and "song_id" in where:
                    cond = where["song_id"]
                    wanted = set(cond["$in"]) if isinstance(cond, dict) and "$in" in cond else {str(cond)}
                    ids = [sid for sid in ids if sid in wanted]
                embeddings = []
                for sid in ids:
                    cos = max(-1.0, min(1.0, 1.0 - self.distances[sid]))
                    embeddings.append([cos, math.sqrt(max(0.0, 1.0 - cos * cos))])
                return {
                    "ids": ids,
                    "metadatas": [{"song_id": sid} for sid in ids],
                    "embeddings": embeddings,
                }

        songs = [
            {"song_id": "9300015", "lyrics": "Giọt mưa khẽ rơi trên khung cửa cũ", "total_plays": 920},
            {"song_id": "9300018", "lyrics": "Chiều sương buông lơi bên bến vắng", "total_plays": 700},
            {"song_id": "9300027", "lyrics": "Hands up celebrating under neon skies", "total_plays": 1980},
        ]

        def search(query, distances):
            engine = SemanticEngine.__new__(SemanticEngine)
            engine.model = type("Model", (), {"encode": lambda self, texts, **_: [[1.0, 0.0] for _ in texts]})()
            engine.client = engine.metadata_collection = object()
            engine.lyrics_collection = Collection(distances)
            engine._synced_meta_hashes, engine._synced_lyrics_hashes, engine._hashes_loaded = {}, {}, True
            engine._sync_lyrics_collection = lambda catalog, **_: 0
            return [item["id"] for item in engine.search_lyrics(query, songs)], engine.last_lyrics_search_mode

        # 030-002-06 and 032-FR-005: every song has some similarity, none is a match.
        self.assertEqual(search("zxcvb qwert asdfg", {"9300015": 0.84, "9300018": 0.80, "9300027": 0.89}), ([], "semantic"))
        # 030-002-02: a paraphrase without a shared word still finds its song.
        self.assertEqual(search("nước từ trời gõ nhẹ lên ô kính xưa", {"9300015": 0.57, "9300018": 0.70, "9300027": 0.90})[0], ["9300015"])
        # Remembered words come first even when the vector prefers another song, also without accents (032 SC-001).
        self.assertEqual(search("chieu suong buong loi", {"9300015": 0.30, "9300018": 0.95, "9300027": 0.99})[0], ["9300018", "9300015"])
        # Next to a clear match, weak ones are noise (030-002-07).
        self.assertEqual(search("under neon skies", {"9300015": 0.55, "9300018": 0.58, "9300027": 0.05})[0], ["9300027"])

    def test_lyrics_and_semantic_search_keep_each_others_songs_in_the_index(self):
        from semantic_engine import SemanticEngine

        deleted = []
        engine = SemanticEngine.__new__(SemanticEngine)
        engine.model = type("Model", (), {"encode": lambda self, texts, **_: [[1.0] for _ in texts]})()
        engine.client = engine.metadata_collection = object()
        engine.lyrics_collection = type("Collection", (), {
            "delete": lambda self, where: deleted.append(where["song_id"]), "upsert": lambda self, **_: None,
            "count": lambda self: 0,
            "get": lambda self, where=None, include=None: {"ids": [], "metadatas": [], "embeddings": []},
        })()
        engine._synced_meta_hashes, engine._synced_lyrics_hashes, engine._hashes_loaded = {}, {"9300052": "h"}, True
        engine.search_lyrics("mưa đêm trên phố", [{"song_id": "9300015", "lyrics": "Giọt mưa khẽ rơi", "total_plays": 1}])
        self.assertNotIn("9300052", deleted)
        engine._sync_lyrics_collection([{"song_id": "9300015", "lyrics": "Giọt mưa khẽ rơi"}])
        self.assertIn("9300052", deleted)

    def test_concurrent_lyrics_searches_keep_independent_search_modes(self):
        import threading

        entered_fallback = threading.Event()
        semantic_finished = threading.Event()

        class ConcurrentEngine:
            def __init__(self):
                self.last_lyrics_search_mode = "semantic"

            def search_lyrics(self, query, catalog, *, return_mode=False):
                if query == "fallback query":
                    self.last_lyrics_search_mode = "keyword_fallback"
                    entered_fallback.set()
                    semantic_finished.wait(timeout=2.0)
                    result = [{"id": "9300015"}]
                    mode = "keyword_fallback"
                else:
                    entered_fallback.wait(timeout=2.0)
                    self.last_lyrics_search_mode = "semantic"
                    result = [{"id": "9300015"}]
                    mode = "semantic"
                    semantic_finished.set()
                return (result, mode) if return_mode else result

        songs = [{"song_id": "9300015", "lyrics": "Giọt mưa khẽ rơi trên khung cửa cũ", "total_plays": 920}]

        def urlopen(request, timeout):
            return FakeResponse(songs if urlparse(request.full_url).path.endswith("/songs") else [])

        async def run_both():
            headers = SimpleNamespace(headers={"X-Internal-Api-Key": "internal"})
            return await asyncio.gather(
                main.search_lyrics(main.LyricsSearchRequest(query="fallback query", limit=20, offset=0), headers),
                main.search_lyrics(main.LyricsSearchRequest(query="semantic query", limit=20, offset=0), headers),
            )

        with patch.object(main.settings, "SUPABASE_URL", "http://localhost:3000"), \
                patch.object(main.settings, "SUPABASE_SERVICE_ROLE_KEY", "test-key"), \
                patch.object(main.settings, "INTERNAL_API_KEY", "internal"), \
                patch.object(main, "semantic_engine", ConcurrentEngine()), \
                patch.object(main, "urlopen", side_effect=urlopen):
            fallback_res, semantic_res = asyncio.run(run_both())

        self.assertEqual(fallback_res["meta"]["search_mode"], "keyword_fallback")
        self.assertEqual(semantic_res["meta"]["search_mode"], "semantic")

    def test_lyrics_query_filters_catalog_before_top_n_with_chromadb(self):
        import uuid
        import chromadb
        from semantic_engine import SemanticEngine

        class FakeModel:
            def encode(self, texts, normalize_embeddings=True, show_progress_bar=False):
                return [[0.8, 0.6] if "giọt mưa" in text.lower() else [1.0, 0.0] for text in texts]

        client = chromadb.EphemeralClient()
        collection_name = f"songs_lyrics_{uuid.uuid4().hex}"
        col = client.get_or_create_collection(name=collection_name, metadata={"hnsw:space": "cosine"})
        try:
            out_ids = [f"out-{index:03d}::chunk::0" for index in range(100)]
            col.upsert(
                ids=out_ids,
                documents=["nước từ trời gõ nhẹ lên ô kính xưa"] * 100,
                embeddings=[[1.0, 0.0]] * 100,
                metadatas=[{"song_id": f"out-{index:03d}"} for index in range(100)],
            )

            engine = SemanticEngine.__new__(SemanticEngine)
            engine.model = FakeModel()
            engine.client = client
            engine.metadata_collection = object()
            engine.lyrics_collection = col
            engine._synced_meta_hashes = {}
            engine._synced_lyrics_hashes = {}
            engine._hashes_loaded = True
            engine.last_search_mode = "semantic"
            engine.last_lyrics_search_mode = "semantic"

            results, mode = engine.search_lyrics(
                "nước từ trời gõ nhẹ lên ô kính xưa",
                [{"song_id": "9300015", "lyrics": "Giọt mưa khẽ rơi trên khung cửa cũ", "total_plays": 920}],
                return_mode=True,
            )

            # Confirm unfiltered top-100 is completely saturated by out-of-catalog chunks.
            unfiltered = col.query(query_embeddings=[[1.0, 0.0]], n_results=100, include=["metadatas"])
            unfiltered_song_ids = {meta["song_id"] for meta in unfiltered["metadatas"][0]}
            self.assertNotIn("9300015", unfiltered_song_ids)

            self.assertEqual(mode, "semantic")
            self.assertEqual([item["id"] for item in results], ["9300015"])
            self.assertEqual(col.count(), 101)
            self.assertIn("9300015", engine._synced_lyrics_hashes)
        finally:
            client.delete_collection(collection_name)


if __name__ == "__main__":
    unittest.main()
