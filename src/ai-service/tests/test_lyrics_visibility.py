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

            def get(self, include=None):
                return {"ids": list(self.items.keys()), "metadatas": [v["meta"] for v in self.items.values()]}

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

            def get(self, include=None):
                return {"ids": list(self.items.keys()), "metadatas": [v["meta"] for v in self.items.values()]}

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


if __name__ == "__main__":
    unittest.main()
