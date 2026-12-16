"""Rank the current catalog using a local multilingual embedding model."""

from math import fsum
from threading import Lock
from typing import Any


WEIGHTS = {"metadata": 0.3, "lyrics": 0.4, "audio": 0.3}
AUDIO_FIELDS = ("tempo", "bpm", "key", "mode", "energy", "valence", "danceability", "acousticness", "instrumentalness", "speechiness", "loudness", "liveness", "time_signature")


class SemanticEngine:
    def __init__(self, model_name: str, *, model=None) -> None:
        self.model_name = model_name
        self.model = model
        self._lock = Lock()
        self._texts: tuple[str, ...] | None = None
        self._vectors: dict[str, Any] = {}

    def _encode(self, texts: list[str]):
        if self.model is None:
            from sentence_transformers import SentenceTransformer

            self.model = SentenceTransformer(self.model_name)
        return self.model.encode(texts, normalize_embeddings=True, show_progress_bar=False)

    def search(self, query: str, catalog: list[dict[str, Any]], limit: int, offset: int) -> list[dict[str, Any]]:
        documents = []
        for row in catalog:
            metadata = " ".join(str(row[key]) for key in ("title", "artist", "album", "genre") if row.get(key))
            audio = " ".join(f"{key} {row[key]}" for key in AUDIO_FIELDS if row.get(key) is not None)
            dimensions = {"metadata": metadata, "lyrics": row.get("lyrics"), "audio": audio}
            documents.append((str(row["song_id"]), {key: text for key, text in dimensions.items() if text}))
        texts = tuple(dict.fromkeys(text for _, dimensions in documents for text in dimensions.values()))
        if not texts:
            return []

        with self._lock:
            if self._texts != texts:
                self._vectors = dict(zip(texts, self._encode(list(texts)), strict=True))
                self._texts = texts
            vectors = self._vectors
            query_vector = self._encode([query])[0]

        results = []
        for song_id, dimensions in documents:
            if not dimensions:
                continue
            score = fsum(
                WEIGHTS[key] * fsum(a * b for a, b in zip(query_vector, vectors[text], strict=True))
                for key, text in dimensions.items()
            ) / sum(WEIGHTS[key] for key in dimensions)
            if score > 0:
                results.append({"id": song_id, "score": score, "ai_reason": None})
        results.sort(key=lambda item: (-item["score"], int(item["id"])))
        return results[offset:offset + limit]
