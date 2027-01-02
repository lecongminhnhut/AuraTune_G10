"""Self-hosted semantic search engine with MiniLM, ChromaDB vector search, and lexical fallback."""

import gc
import hashlib
import os
import re
import shutil
import unicodedata
from pathlib import Path
from typing import Any

try:
    from sentence_transformers import SentenceTransformer
except Exception:
    SentenceTransformer = None

try:
    import chromadb
except Exception:
    chromadb = None

WEIGHTS = {"metadata": 0.3, "lyrics": 0.4, "audio": 0.3}
HYBRID_METADATA_WEIGHTS = {"vector": 0.7, "lexical": 0.3}
HYBRID_LYRICS_WEIGHTS = {"vector": 0.85, "lexical": 0.15}
# Every text has some similarity with every other one. A song is a lyrics match when it holds most of the words, or
# when its score reaches both limits: an absolute one, and a share of the best score, because next to a clear match
# the weak ones are noise. On the PA5 seed the song of 030-002-02 scores 0.37 and the best unrelated song 0.32.
LYRICS_MIN_SCORE = 0.33
LYRICS_MIN_SHARE_OF_BEST = 0.6
LYRICS_MIN_WORD_SHARE = 0.75
METADATA_COLLECTION = "songs_metadata"
LYRICS_COLLECTION = "songs_lyrics"
DEFAULT_CHROMA_BATCH_SIZE = 500
AUDIO_FIELDS = ["tempo", "bpm", "key", "mode", "energy", "valence", "danceability", "acousticness", "instrumentalness", "speechiness", "loudness", "liveness", "time_signature", "duration"]
_LRC_TIMESTAMP_RE = re.compile(r"\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]")
_PUNCTUATION_RE = re.compile(r"[^\w\s]|_", re.UNICODE)
_DURATION_MAX_RE = re.compile(r"(?:duoi|under|less than|<)\s*(\d+(?:\.\d+)?)\s*(phut|min|minute|minutes|giay|s|sec|seconds)\b")
_DURATION_MIN_RE = re.compile(r"(?:tren|over|more than|>)\s*(\d+(?:\.\d+)?)\s*(phut|min|minute|minutes|giay|s|sec|seconds)\b")
_DECIMAL_COMMA_RE = re.compile(r"(?<=\d),(?=\d)")

_AUDIO_INTENT_RULES: list[tuple[tuple[str, ...], dict[str, float]]] = [
    (("khong loi", "instrumental", "no vocals", "nhac nen", "beat"), {"instrumentalness": 0.9}),
    (("soi dong", "nang luong", "energetic", "upbeat", "workout", "gym", "nhay", "dance", "fast", "nhanh"), {"energy": 0.85, "tempo": 128.0}),
    (("nhe nhang", "em diu", "chill", "calm", "gentle", "relax", "thu gian", "ngu", "sleep", "slow", "cham", "tap trung", "focus", "study", "lofi", "acoustic"), {"energy": 0.3, "tempo": 80.0, "acousticness": 0.7}),
    (("buon", "sad", "melancholy", "co don", "tam trang", "mua"), {"valence": 0.25}),
    (("vui", "happy", "tuoi sang", "cheerful", "joy"), {"valence": 0.8}),
]

_GENRE_AUDIO_PROFILES: dict[str, dict[str, float]] = {
    "lofi": {"energy": 0.3, "tempo": 78.0, "acousticness": 0.7, "valence": 0.4},
    "chill": {"energy": 0.35, "tempo": 82.0, "acousticness": 0.65, "valence": 0.5},
    "ambient": {"energy": 0.2, "tempo": 70.0, "acousticness": 0.8, "valence": 0.45},
    "instrumental": {"energy": 0.35, "tempo": 85.0, "acousticness": 0.8, "instrumentalness": 0.9},
    "classical": {"energy": 0.35, "tempo": 85.0, "acousticness": 0.85, "instrumentalness": 0.9},
    "soundtrack": {"energy": 0.4, "tempo": 90.0, "acousticness": 0.75, "instrumentalness": 0.85},
    "ballad": {"energy": 0.35, "tempo": 76.0, "acousticness": 0.65, "valence": 0.3},
    "indie": {"energy": 0.45, "tempo": 95.0, "acousticness": 0.55, "valence": 0.4},
    "rnb": {"energy": 0.5, "tempo": 92.0, "valence": 0.5},
    "vpop": {"energy": 0.65, "tempo": 112.0, "valence": 0.65},
    "pop": {"energy": 0.65, "tempo": 112.0, "valence": 0.65},
    "edm": {"energy": 0.85, "tempo": 128.0, "valence": 0.7},
    "dance": {"energy": 0.85, "tempo": 125.0, "valence": 0.75},
    "rock": {"energy": 0.85, "tempo": 130.0, "valence": 0.55},
    "workout": {"energy": 0.9, "tempo": 132.0, "valence": 0.7},
    "hiphop": {"energy": 0.75, "tempo": 100.0, "valence": 0.55},
}
_INSTRUMENTAL_GENRES = {"lofi", "ambient", "instrumental", "classical", "soundtrack", "chill"}


def _to_seconds(value: str, unit: str) -> float:
    amount = float(value)
    return amount * 60.0 if unit.startswith(("phut", "min")) else amount


def _normalize_duration_text(value: Any) -> str:
    """Strip diacritics and collapse whitespace while preserving decimal points and < / >."""
    cleaned = _LRC_TIMESTAMP_RE.sub(" ", str(value or ""))
    text = unicodedata.normalize("NFD", cleaned)
    stripped = "".join(c for c in text if unicodedata.category(c) != "Mn").lower().replace("đ", "d")
    normalized_decimals = _DECIMAL_COMMA_RE.sub(".", stripped)
    return re.sub(r"\s+", " ", normalized_decimals).strip()


def extract_audio_intent(query: str) -> dict[str, float] | None:
    """Extract target audio-characteristic intent from a natural-language query."""
    duration_text = _normalize_duration_text(query)
    q_norm = normalize(query)
    if not q_norm and not duration_text:
        return None
    padded = f" {q_norm} "
    accum: dict[str, list[float]] = {}

    max_match = _DURATION_MAX_RE.search(duration_text)
    if max_match:
        accum.setdefault("duration_max", []).append(_to_seconds(max_match.group(1), max_match.group(2)))
    elif " ngan " in padded or " short " in padded:
        accum.setdefault("duration_max", []).append(180.0)

    min_match = _DURATION_MIN_RE.search(duration_text)
    if min_match:
        accum.setdefault("duration_min", []).append(_to_seconds(min_match.group(1), min_match.group(2)))
    elif " dai " in padded or " long " in padded:
        accum.setdefault("duration_min", []).append(270.0)

    for keywords, targets in _AUDIO_INTENT_RULES:
        if any(f" {kw} " in padded for kw in keywords):
            for key, val in targets.items():
                accum.setdefault(key, []).append(val)

    if not accum:
        return None
    return {key: sum(vals) / len(vals) for key, vals in accum.items()}


def _to_float(value: Any) -> float | None:
    if value is None or isinstance(value, bool):
        return None
    try:
        num = float(value)
        return num if num == num else None
    except (TypeError, ValueError):
        return None


def _extract_song_audio(row: dict[str, Any]) -> dict[str, float]:
    """Read explicit audio fields from a catalog row, filling missing traits with genre/lyrics proxies."""
    audio: dict[str, float] = {}
    for field in AUDIO_FIELDS:
        val = _to_float(row.get(field))
        if val is not None:
            audio[field] = val
    if "tempo" not in audio and "bpm" in audio:
        audio["tempo"] = audio["bpm"]

    genre_key = re.sub(r"[^a-z0-9]", "", normalize(row.get("genre") or ""))
    for key, val in _GENRE_AUDIO_PROFILES.get(genre_key, {}).items():
        audio.setdefault(key, val)

    if "instrumentalness" not in audio:
        if str(row.get("lyrics") or "").strip():
            audio["instrumentalness"] = 0.05
        elif genre_key in _INSTRUMENTAL_GENRES:
            audio["instrumentalness"] = 0.85

    return audio


def audio_similarity(audio_intent: dict[str, float] | None, row: dict[str, Any]) -> float | None:
    """Compute similarity in [0.0, 1.0] between query audio intent and song audio attributes."""
    if not audio_intent:
        return None
    song_audio = _extract_song_audio(row)
    if not song_audio:
        return None

    scores: list[float] = []
    for key, target in audio_intent.items():
        if key == "duration_max" and "duration" in song_audio:
            dur = song_audio["duration"]
            scores.append(1.0 if dur <= target else max(0.0, 1.0 - (dur - target) / max(60.0, target * 0.5)))
        elif key == "duration_min" and "duration" in song_audio:
            dur = song_audio["duration"]
            scores.append(1.0 if dur >= target else max(0.0, 1.0 - (target - dur) / max(60.0, target * 0.5)))
        elif key == "tempo" and "tempo" in song_audio:
            scores.append(max(0.0, 1.0 - abs(song_audio["tempo"] - target) / 60.0))
        elif key in song_audio:
            scores.append(max(0.0, min(1.0, 1.0 - abs(song_audio[key] - target))))

    return sum(scores) / len(scores) if scores else None


def _content_hash(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _strip_lrc(value: Any) -> str:
    return _LRC_TIMESTAMP_RE.sub(" ", str(value or "")).strip()


def _chunk_lyrics(lyrics: Any, max_words: int = 45, overlap_words: int = 10) -> list[str]:
    """Split lyrics into stanza/line-aware chunks within MiniLM's token window."""
    cleaned = _strip_lrc(lyrics)
    if not cleaned:
        return []
    lines = [re.sub(r"\s+", " ", line).strip() for line in cleaned.splitlines()]
    lines = [line for line in lines if line]
    if not lines:
        return []

    chunks: list[str] = []
    current_words: list[str] = []
    step = max(1, max_words - overlap_words)

    for line in lines:
        words = line.split()
        if len(words) > max_words:
            if current_words:
                chunks.append(" ".join(current_words))
                current_words = []
            for start in range(0, len(words), step):
                window = words[start:start + max_words]
                if window:
                    chunks.append(" ".join(window))
                if start + max_words >= len(words):
                    break
            continue

        if current_words and len(current_words) + len(words) > max_words:
            chunks.append(" ".join(current_words))
            current_words = current_words[-overlap_words:] if overlap_words > 0 else []
        current_words.extend(words)

    if current_words:
        chunks.append(" ".join(current_words))
    return chunks


def _format_metadata_document(row: dict[str, Any]) -> str:
    parts = [str(row.get(key) or "").strip() for key in ("title", "artist", "album", "genre")]
    return " | ".join(part for part in parts if part)


def normalize(value: Any) -> str:
    """Strip LRC timestamps, diacritics, đ->d, punctuation, and extra whitespace."""
    cleaned = _LRC_TIMESTAMP_RE.sub(" ", str(value or ""))
    text = unicodedata.normalize("NFD", cleaned)
    stripped = "".join(c for c in text if unicodedata.category(c) != "Mn").lower().replace("đ", "d")
    no_punct = _PUNCTUATION_RE.sub(" ", stripped)
    return re.sub(r"\s+", " ", no_punct).strip()


def token_similarity(query: str, value: str) -> float:
    """Score short metadata strings using query coverage blended with Jaccard overlap."""
    q_norm, v_norm = normalize(query), normalize(value)
    left, right = set(q_norm.split()), set(v_norm.split())
    if not left or not right:
        return 0.0
    inter = len(left & right)
    if inter == 0:
        return 0.0
    coverage = inter / len(left)
    jaccard = inter / len(left | right)
    return 0.7 * coverage + 0.3 * jaccard


def lyrics_similarity(query: str, value: str) -> float:
    """Score long lyrics by query-token coverage plus exact contiguous phrase bonus."""
    q_norm, v_norm = normalize(query), normalize(value)
    left, right = set(q_norm.split()), set(v_norm.split())
    if not left or not right:
        return 0.0
    inter = len(left & right)
    if inter == 0:
        return 0.0
    coverage = inter / len(left)
    phrase_bonus = 1.0 if (len(left) == 1 or q_norm in v_norm) else 0.0
    return 0.85 * coverage + 0.15 * phrase_bonus


def _natural_id_key(value: Any) -> list[tuple[int, int | str]]:
    """Produce a natural sort key matching JS localeCompare(..., { numeric: true })."""
    return [
        (0, int(part)) if part.isdigit() else (1, part)
        for part in re.split(r"(\d+)", str(value))
        if part
    ]


def _play_count_key(row: dict[str, Any]) -> tuple[bool, float]:
    """Order by total_plays DESC with missing/invalid play counts placed last."""
    raw = row.get("total_plays")
    if raw is None or isinstance(raw, bool):
        return (True, 0.0)
    try:
        plays = float(raw)
    except (TypeError, ValueError):
        return (True, 0.0)
    return (False, -plays)


def combine_dimensions(dimensions: dict[str, float | None]) -> float:
    available = [(key, value) for key, value in dimensions.items() if value is not None]
    if not available:
        return 0.0
    total = sum(WEIGHTS[key] for key, _ in available)
    return sum(value * WEIGHTS[key] / total for key, value in available)

class SemanticEngine:
    def __init__(
        self,
        chroma_path: str | Path | None = None,
        model: Any = None,
        client: Any = None,
    ) -> None:
        env_chroma_path = (os.getenv("CHROMA_PATH") or "").strip()
        if chroma_path:
            self.chroma_path = Path(chroma_path)
        elif env_chroma_path:
            self.chroma_path = Path(env_chroma_path)
        else:
            self.chroma_path = Path(__file__).resolve().parent / ".chroma"
        if model is not None:
            self.model = model
        else:
            try:
                self.model = SentenceTransformer("paraphrase-multilingual-MiniLM-L12-v2") if SentenceTransformer else None
            except Exception:
                self.model = None

        self._custom_client = client is not None
        if client is not None:
            self.client = client
        else:
            try:
                self.client = chromadb.PersistentClient(path=str(self.chroma_path)) if chromadb else None
            except Exception:
                self.client = None

        self.metadata_collection = None
        self.lyrics_collection = None
        self._init_collections()

        self._synced_meta_hashes: dict[str, str] = {}
        self._synced_lyrics_hashes: dict[str, str] = {}
        self._hashes_loaded = False
        self.last_search_mode = "semantic" if self.vector_enabled else "keyword_fallback"
        self.last_lyrics_search_mode = "semantic" if self.vector_enabled else "keyword_fallback"

    def _init_collections(self) -> None:
        if self.client is None:
            self.metadata_collection = None
            self.lyrics_collection = None
            return
        try:
            self.metadata_collection = self.client.get_or_create_collection(
                name=METADATA_COLLECTION,
                metadata={"hnsw:space": "cosine"},
            )
            self.lyrics_collection = self.client.get_or_create_collection(
                name=LYRICS_COLLECTION,
                metadata={"hnsw:space": "cosine"},
            )
        except Exception:
            self.metadata_collection = None
            self.lyrics_collection = None

    def _recover_lyrics_index(self) -> bool:
        """Reset only the lyrics collection so metadata embeddings remain intact."""
        if self.model is None:
            return False
        self._synced_lyrics_hashes.clear()
        if self.client is not None:
            try:
                self.client.delete_collection(name=LYRICS_COLLECTION)
            except Exception:
                pass
            try:
                self.lyrics_collection = self.client.get_or_create_collection(
                    name=LYRICS_COLLECTION,
                    metadata={"hnsw:space": "cosine"},
                )
                self.lyrics_collection.count()
                return True
            except Exception as error:
                print(f"Lyrics ChromaDB recovery failed: {error!r}")
                return False
        return False

    def _recover_corrupted_index(self) -> bool:
        """Reset corrupted ChromaDB collections/storage so the next sync can rebuild the index."""
        if self.model is None:
            return False
        self._synced_meta_hashes.clear()
        self._synced_lyrics_hashes.clear()
        self._hashes_loaded = False

        if self.client is not None:
            for name in (METADATA_COLLECTION, LYRICS_COLLECTION):
                try:
                    self.client.delete_collection(name=name)
                except Exception:
                    pass
            self._init_collections()
            if self.vector_enabled:
                try:
                    # Verify collections are readable after delete/recreate.
                    self.metadata_collection.count()
                    self.lyrics_collection.count()
                    return True
                except Exception:
                    pass

        if self._custom_client or chromadb is None:
            return False

        # Release SQLite/HNSW handles before wiping persisted directory on Windows.
        self.metadata_collection = None
        self.lyrics_collection = None
        self.client = None
        gc.collect()
        try:
            if self.chroma_path.exists():
                shutil.rmtree(self.chroma_path, ignore_errors=True)
            self.client = chromadb.PersistentClient(path=str(self.chroma_path))
            self._init_collections()
            return self.vector_enabled
        except Exception as error:
            print(f"ChromaDB recovery failed: {error!r}")
            self.client = None
            self.metadata_collection = None
            self.lyrics_collection = None
            return False

    def _batch_size(self) -> int:
        if self.client is None:
            return DEFAULT_CHROMA_BATCH_SIZE
        raw = None
        getter = getattr(self.client, "get_max_batch_size", None)
        if callable(getter):
            try:
                raw = getter()
            except Exception:
                raw = None
        if raw is None:
            raw = getattr(self.client, "max_batch_size", None)
        if isinstance(raw, int) and raw > 0:
            return raw
        return DEFAULT_CHROMA_BATCH_SIZE

    @property
    def vector_enabled(self) -> bool:
        return (
            self.model is not None
            and self.metadata_collection is not None
            and self.lyrics_collection is not None
        )

    def _ensure_hashes_loaded(self) -> None:
        if self._hashes_loaded or not self.vector_enabled:
            return
        try:
            meta_existing = self.metadata_collection.get(include=["metadatas"])
            for doc_id, meta in zip(meta_existing.get("ids") or [], meta_existing.get("metadatas") or []):
                if meta and meta.get("content_hash"):
                    self._synced_meta_hashes[str(doc_id)] = str(meta["content_hash"])

            lyrics_existing = self.lyrics_collection.get(include=["metadatas"])
            grouped_chunks: dict[str, list[tuple[str, Any]]] = {}
            for meta in lyrics_existing.get("metadatas") or []:
                if meta and meta.get("song_id") and meta.get("content_hash"):
                    sid = str(meta["song_id"])
                    grouped_chunks.setdefault(sid, []).append((str(meta["content_hash"]), meta.get("chunk_count")))
            for sid, entries in grouped_chunks.items():
                hashes = {h for h, _ in entries}
                expected_counts = {c for _, c in entries if isinstance(c, int) and not isinstance(c, bool) and c > 0}
                if len(hashes) == 1 and len(expected_counts) == 1 and len(entries) == next(iter(expected_counts)):
                    self._synced_lyrics_hashes[sid] = next(iter(hashes))
            self._hashes_loaded = True
        except Exception:
            self._synced_meta_hashes.clear()
            self._synced_lyrics_hashes.clear()

    def _encode_texts(self, texts: list[str]) -> list[list[float]]:
        if not texts or self.model is None:
            return []
        embeddings = self.model.encode(texts, normalize_embeddings=True, show_progress_bar=False)
        return [emb.tolist() if hasattr(emb, "tolist") else list(emb) for emb in embeddings]

    def _sync_lyrics_collection(self, catalog: list[dict[str, Any]], batch_size: int | None = None, delete_missing: bool = True) -> int:
        """Incrementally sync only the chunked lyrics collection without modifying metadata embeddings.

        The lyrics route knows fewer songs than the semantic route. It passes delete_missing=False, so that the two
        routes do not delete each other's songs. search_lyrics only scores the songs it was given.
        """
        if not self.vector_enabled:
            return 0
        self._ensure_hashes_loaded()
        batch_size = batch_size or self._batch_size()
        current_ids: set[str] = set()
        lyrics_to_upsert: list[tuple[str, str, list[str]]] = []
        lyrics_to_delete: list[str] = []

        for row in catalog:
            song_id = str(row["song_id"])
            current_ids.add(song_id)
            raw_lyrics = str(row.get("lyrics") or "").strip()
            if raw_lyrics:
                lyrics_hash = _content_hash(raw_lyrics)
                if self._synced_lyrics_hashes.get(song_id) != lyrics_hash:
                    chunks = _chunk_lyrics(raw_lyrics)
                    if chunks:
                        lyrics_to_upsert.append((song_id, lyrics_hash, chunks))
                    elif song_id in self._synced_lyrics_hashes:
                        lyrics_to_delete.append(song_id)
            elif song_id in self._synced_lyrics_hashes:
                lyrics_to_delete.append(song_id)

        stale_lyrics_ids = [sid for sid in self._synced_lyrics_hashes if sid not in current_ids] if delete_missing else []
        for sid in set(stale_lyrics_ids + lyrics_to_delete):
            self.lyrics_collection.delete(where={"song_id": sid})
            self._synced_lyrics_hashes.pop(sid, None)

        indexed_chunks = 0
        if lyrics_to_upsert:
            pending_chunks: list[tuple[str, str, dict[str, Any]]] = []
            pending_songs: list[tuple[str, str]] = []

            def flush_lyrics_batch() -> None:
                nonlocal indexed_chunks
                if not pending_chunks:
                    return
                chunk_embeddings = self._encode_texts([doc for _, doc, _ in pending_chunks])
                self.lyrics_collection.upsert(
                    ids=[cid for cid, _, _ in pending_chunks],
                    documents=[doc for _, doc, _ in pending_chunks],
                    embeddings=chunk_embeddings,
                    metadatas=[meta for _, _, meta in pending_chunks],
                )
                indexed_chunks += len(pending_chunks)
                pending_chunks.clear()

            for sid, lhash, chunks in lyrics_to_upsert:
                self.lyrics_collection.delete(where={"song_id": sid})
                total_chunks = len(chunks)
                song_chunks = [
                    (f"{sid}::chunk::{idx}", chunk, {"song_id": sid, "content_hash": lhash, "chunk_index": idx, "chunk_count": total_chunks})
                    for idx, chunk in enumerate(chunks)
                ]
                for idx_start in range(0, len(song_chunks), batch_size):
                    slice_chunks = song_chunks[idx_start:idx_start + batch_size]
                    if pending_chunks and len(pending_chunks) + len(slice_chunks) > batch_size:
                        flush_lyrics_batch()
                        for done_sid, done_hash in pending_songs:
                            self._synced_lyrics_hashes[done_sid] = done_hash
                        pending_songs.clear()
                    pending_chunks.extend(slice_chunks)
                pending_songs.append((sid, lhash))

            if pending_chunks:
                flush_lyrics_batch()
                for done_sid, done_hash in pending_songs:
                    self._synced_lyrics_hashes[done_sid] = done_hash
                pending_songs.clear()

        return indexed_chunks

    @staticmethod
    def _cosine_similarity(query_vec: Any, doc_vec: Any) -> float:
        q_norm = sum(float(a) * float(a) for a in query_vec) ** 0.5
        d_norm = sum(float(b) * float(b) for b in doc_vec) ** 0.5
        if q_norm <= 0.0 or d_norm <= 0.0:
            return 0.0
        dot = sum(float(a) * float(b) for a, b in zip(query_vec, doc_vec))
        return max(0.0, min(1.0, dot / (q_norm * d_norm)))

    def _query_lyrics_scores(
        self,
        query: str,
        catalog_size: int,
        allowed_song_ids: set[str] | list[str] | None = None,
    ) -> dict[str, float]:
        if allowed_song_ids is not None:
            ids = list(dict.fromkeys(str(sid) for sid in allowed_song_ids))
            if not ids:
                return {}
            allowed_set: set[str] | None = set(ids)
        else:
            ids = None
            allowed_set = None

        lyrics_scores: dict[str, float] = {}
        lyrics_count = self.lyrics_collection.count()
        if lyrics_count <= 0:
            return lyrics_scores

        query_embedding = self._encode_texts([query])[0]
        if ids is None:
            lyrics_res = self.lyrics_collection.query(
                query_embeddings=[query_embedding],
                n_results=min(lyrics_count, max(100, catalog_size * 4)),
                include=["distances", "metadatas"],
            )
            for meta, dist in zip((lyrics_res.get("metadatas") or [[]])[0], (lyrics_res.get("distances") or [[]])[0]):
                if meta and meta.get("song_id") is not None and dist is not None:
                    sid = str(meta["song_id"])
                    sim = max(0.0, min(1.0, 1.0 - float(dist)))
                    if sim > lyrics_scores.get(sid, 0.0):
                        lyrics_scores[sid] = sim
            return lyrics_scores

        # Filter by catalog song_id before scoring via get(); ChromaDB's HNSW query(where=...)
        # can return [] when many closer out-of-catalog chunks occupy the candidate pool.
        batch_size = max(1, min(self._batch_size(), 500))
        for start in range(0, len(ids), batch_size):
            chunk_ids = ids[start:start + batch_size]
            where = {"song_id": chunk_ids[0]} if len(chunk_ids) == 1 else {"song_id": {"$in": chunk_ids}}
            lyrics_res = self.lyrics_collection.get(where=where, include=["embeddings", "metadatas"])
            metadatas = lyrics_res.get("metadatas")
            embeddings = lyrics_res.get("embeddings")
            if metadatas is None or embeddings is None:
                continue
            for meta, emb in zip(metadatas, embeddings):
                if meta and meta.get("song_id") is not None and emb is not None:
                    sid = str(meta["song_id"])
                    if allowed_set is not None and sid not in allowed_set:
                        continue
                    sim = self._cosine_similarity(query_embedding, emb)
                    if sim > lyrics_scores.get(sid, 0.0):
                        lyrics_scores[sid] = sim
        return lyrics_scores

    def sync_catalog(self, catalog: list[dict[str, Any]]) -> dict[str, int]:
        """Incrementally sync catalog metadata and chunked lyrics into ChromaDB."""
        stats = {"indexed_metadata": 0, "indexed_lyrics_chunks": 0, "deleted": 0}
        if not self.vector_enabled:
            return stats

        self._ensure_hashes_loaded()
        current_ids: set[str] = set()
        meta_to_upsert: list[tuple[str, str, str]] = []

        for row in catalog:
            song_id = str(row["song_id"])
            current_ids.add(song_id)

            meta_doc = _format_metadata_document(row)
            meta_hash = _content_hash(meta_doc)
            if self._synced_meta_hashes.get(song_id) != meta_hash:
                meta_to_upsert.append((song_id, meta_doc or song_id, meta_hash))

        batch_size = self._batch_size()

        stale_meta_ids = [sid for sid in self._synced_meta_hashes if sid not in current_ids]
        for start in range(0, len(stale_meta_ids), batch_size):
            batch_ids = stale_meta_ids[start:start + batch_size]
            self.metadata_collection.delete(ids=batch_ids)
            for sid in batch_ids:
                self._synced_meta_hashes.pop(sid, None)
            stats["deleted"] += len(batch_ids)

        for start in range(0, len(meta_to_upsert), batch_size):
            batch = meta_to_upsert[start:start + batch_size]
            embeddings = self._encode_texts([doc for _, doc, _ in batch])
            self.metadata_collection.upsert(
                ids=[sid for sid, _, _ in batch],
                documents=[doc for _, doc, _ in batch],
                embeddings=embeddings,
                metadatas=[{"song_id": sid, "content_hash": h} for sid, _, h in batch],
            )
            for sid, _, h in batch:
                self._synced_meta_hashes[sid] = h
            stats["indexed_metadata"] += len(batch)

        stats["indexed_lyrics_chunks"] = self._sync_lyrics_collection(catalog, batch_size=batch_size)
        return stats

    def _query_vector_scores(self, query: str, catalog_size: int) -> tuple[dict[str, float], dict[str, float]]:
        query_embedding = self._encode_texts([query])[0]
        meta_scores: dict[str, float] = {}
        lyrics_scores: dict[str, float] = {}

        meta_count = self.metadata_collection.count()
        if meta_count > 0:
            meta_res = self.metadata_collection.query(
                query_embeddings=[query_embedding],
                n_results=min(meta_count, max(50, catalog_size)),
                include=["distances", "metadatas"],
            )
            for meta, dist in zip((meta_res.get("metadatas") or [[]])[0], (meta_res.get("distances") or [[]])[0]):
                if meta and meta.get("song_id") is not None and dist is not None:
                    sim = max(0.0, min(1.0, 1.0 - float(dist)))
                    sid = str(meta["song_id"])
                    if sim > meta_scores.get(sid, 0.0):
                        meta_scores[sid] = sim

        lyrics_count = self.lyrics_collection.count()
        if lyrics_count > 0:
            lyrics_res = self.lyrics_collection.query(
                query_embeddings=[query_embedding],
                n_results=min(lyrics_count, max(100, catalog_size * 4)),
                include=["distances", "metadatas"],
            )
            for meta, dist in zip((lyrics_res.get("metadatas") or [[]])[0], (lyrics_res.get("distances") or [[]])[0]):
                if meta and meta.get("song_id") is not None and dist is not None:
                    sim = max(0.0, min(1.0, 1.0 - float(dist)))
                    sid = str(meta["song_id"])
                    if sim > lyrics_scores.get(sid, 0.0):
                        lyrics_scores[sid] = sim

        return meta_scores, lyrics_scores

    def search(
        self,
        query: str,
        catalog: list[dict[str, Any]],
        limit: int | None = None,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        """Score and rank catalog tracks via ChromaDB hybrid search or lexical fallback."""
        if not normalize(query) or not catalog:
            return []

        meta_vec_scores: dict[str, float] = {}
        lyrics_vec_scores: dict[str, float] = {}
        use_vector = self.vector_enabled
        if use_vector:
            try:
                self.sync_catalog(catalog)
                meta_vec_scores, lyrics_vec_scores = self._query_vector_scores(query, len(catalog))
            except Exception as error:
                print(f"Semantic vector search error, attempting index recovery: {error!r}")
                if self._recover_corrupted_index():
                    try:
                        self.sync_catalog(catalog)
                        meta_vec_scores, lyrics_vec_scores = self._query_vector_scores(query, len(catalog))
                    except Exception as retry_error:
                        print(f"Semantic vector search recovery failed, falling back to keyword search: {retry_error!r}")
                        use_vector = False
                else:
                    use_vector = False
        self.last_search_mode = "semantic" if use_vector else "keyword_fallback"

        audio_intent = extract_audio_intent(query)
        scored: list[tuple[tuple[Any, ...], dict[str, Any]]] = []
        for row in catalog:
            song_id = str(row["song_id"])
            metadata = " ".join(str(row.get(key) or "") for key in ("title", "genre", "album", "artist"))
            lyrics = row.get("lyrics")
            has_lyrics = bool(str(lyrics or "").strip())

            meta_lex = token_similarity(query, metadata)
            if use_vector:
                meta_score = (
                    HYBRID_METADATA_WEIGHTS["vector"] * meta_vec_scores.get(song_id, 0.0)
                    + HYBRID_METADATA_WEIGHTS["lexical"] * meta_lex
                )
                lyrics_score = (
                    HYBRID_LYRICS_WEIGHTS["vector"] * lyrics_vec_scores.get(song_id, 0.0)
                    + HYBRID_LYRICS_WEIGHTS["lexical"] * lyrics_similarity(query, lyrics)
                ) if has_lyrics else None
            else:
                meta_score = meta_lex
                lyrics_score = lyrics_similarity(query, lyrics) if has_lyrics else None

            audio_score = audio_similarity(audio_intent, row)
            score = combine_dimensions({"metadata": meta_score, "lyrics": lyrics_score, "audio": audio_score})
            if score > 0:
                sort_key = (-score, *_play_count_key(row), _natural_id_key(song_id))
                scored.append((sort_key, {"id": song_id, "score": score, "ai_reason": None}))

        scored.sort(key=lambda entry: entry[0])
        results = [item for _, item in scored]
        start = max(0, offset)
        if limit is None:
            return results[start:]
        return results[start:start + limit]

    def search_lyrics(
        self,
        query: str,
        catalog: list[dict[str, Any]],
        limit: int | None = None,
        offset: int = 0,
        *,
        return_mode: bool = False,
    ) -> list[dict[str, Any]] | tuple[list[dict[str, Any]], str]:
        """Rank lyric-bearing catalog rows using songs_lyrics embeddings, with lexical fallback."""
        q_norm = normalize(query)
        lyric_rows = [row for row in catalog if str(row.get("lyrics") or "").strip()]
        if not q_norm or not lyric_rows:
            search_mode = "semantic" if self.vector_enabled else "keyword_fallback"
            self.last_lyrics_search_mode = search_mode
            return ([], search_mode) if return_mode else []

        lyrics_vec_scores: dict[str, float] = {}
        use_vector = self.vector_enabled
        allowed_song_ids = [str(row["song_id"]) for row in lyric_rows]
        if use_vector:
            try:
                self._sync_lyrics_collection(lyric_rows, delete_missing=False)
                lyrics_vec_scores = self._query_lyrics_scores(query, len(lyric_rows), allowed_song_ids)
            except Exception as error:
                print(f"Lyrics vector search error, attempting index recovery: {error!r}")
                if self._recover_lyrics_index():
                    try:
                        self._sync_lyrics_collection(lyric_rows, delete_missing=False)
                        lyrics_vec_scores = self._query_lyrics_scores(query, len(lyric_rows), allowed_song_ids)
                    except Exception as retry_error:
                        print(f"Lyrics vector search recovery failed, falling back to keyword search: {retry_error!r}")
                        use_vector = False
                else:
                    use_vector = False
        search_mode = "semantic" if use_vector else "keyword_fallback"
        self.last_lyrics_search_mode = search_mode

        scored: list[tuple[tuple[Any, ...], dict[str, Any]]] = []
        q_words = set(q_norm.split())
        for row in lyric_rows:
            song_id = str(row["song_id"])
            lyrics = row.get("lyrics") or ""
            lyric_norm = normalize(lyrics)
            matched = len(q_words.intersection(lyric_norm.split()))
            # The remembered words themselves come first, also without accents and in long lyrics (032 SC-001).
            exact = q_norm in lyric_norm
            if use_vector:
                score = (
                    HYBRID_LYRICS_WEIGHTS["vector"] * lyrics_vec_scores.get(song_id, 0.0)
                    + HYBRID_LYRICS_WEIGHTS["lexical"] * lyrics_similarity(query, lyrics)
                )
                sort_key = (not exact, -score, *_play_count_key(row), _natural_id_key(song_id))
                scored.append((sort_key, {"id": song_id, "score": score, "words": matched / len(q_words)}))
            elif matched:
                sort_key = (not exact, -matched, *_play_count_key(row), _natural_id_key(song_id))
                scored.append((sort_key, {"id": song_id}))
        if use_vector:
            floor = max(LYRICS_MIN_SCORE, LYRICS_MIN_SHARE_OF_BEST * max((item["score"] for _, item in scored), default=0.0))
            scored = [
                (key, {"id": item["id"], "score": item["score"]}) for key, item in scored
                if item["score"] >= floor or item["words"] >= LYRICS_MIN_WORD_SHARE
            ]  # an empty list is an answer too (032-FR-005)

        scored.sort(key=lambda entry: entry[0])
        results = [item for _, item in scored]
        start = max(0, offset)
        page = results[start:] if limit is None else results[start:start + limit]
        return (page, search_mode) if return_mode else page
