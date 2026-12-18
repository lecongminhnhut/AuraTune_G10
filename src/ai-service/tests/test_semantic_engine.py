from unittest.mock import patch

from fastapi.testclient import TestClient

import main
from semantic_engine import SemanticEngine


class FixtureEncoder:
    def __init__(self):
        self.calls = []

    def encode(self, texts, *, normalize_embeddings, show_progress_bar):
        assert normalize_embeddings and not show_progress_bar
        self.calls.append(texts)
        return [(1.0, 0.0) if text in {"khúc piano êm ả", "yên tĩnh để đọc sách"} else (0.0, 1.0) for text in texts]


def test_semantic_endpoint_uses_embedding_scores_and_live_catalog_changes():
    encoder = FixtureEncoder()
    engine = SemanticEngine("fixture", model=encoder)
    catalog = [{"song_id": "22", "title": "khúc piano êm ả"}, {"song_id": "45", "title": "festival fixture"}]
    with patch.object(main, "semantic_engine", engine), patch.object(main, "semantic_catalog", lambda: catalog), \
            patch.object(main.settings, "INTERNAL_API_KEY", "fixture-secret"):
        client = TestClient(main.app)

        def search():
            result = client.post("/ai/recommend", json={"purpose": "semantic_search", "query": "yên tĩnh để đọc sách", "limit": 1},
                                 headers={"X-Internal-Api-Key": "fixture-secret"})
            assert result.status_code == 200
            return result.json()

        found = search()
        assert found["meta"]["search_mode"] == "semantic"
        assert [item["id"] for item in found["data"]] == ["22"]
        assert found["pagination"]["has_more"] is False
        search()
        assert encoder.calls.count(["khúc piano êm ả", "festival fixture"]) == 1
        catalog.pop(0)
        assert search()["data"] == []
