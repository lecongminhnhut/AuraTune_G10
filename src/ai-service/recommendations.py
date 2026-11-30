"""Rank recommendation candidates supplied by the backend's public catalog."""
from collections import Counter
from itertools import zip_longest
from typing import Literal

from pydantic import BaseModel, Field


class PreferenceSignals(BaseModel):
    played_song_ids: list[str] = Field(default_factory=list)
    liked_song_ids: list[str] = Field(default_factory=list)
    followed_artist_ids: list[str] = Field(default_factory=list)


class Song(BaseModel):
    id: str
    artist_id: str | None = None
    genre: str | None = None
    total_plays: int = 0


class Collection(BaseModel):
    id: str
    type: Literal["album", "artist", "playlist"]
    artist_id: str | None = None
    song_ids: list[str] = Field(default_factory=list)


class RecommendationCatalog(BaseModel):
    songs: list[Song] = Field(default_factory=list)
    collections: list[Collection] = Field(default_factory=list)


class MoodMatch(BaseModel):
    id: str
    type: Literal["song", "playlist"]
    score: float
    popularity: int = 0


def _mix(groups, limit):
    return [item for row in zip_longest(*groups) for item in row if item is not None][:limit]


def rank_personalized(catalog, signals, requested_types, limit):
    songs = {song.id: song for song in catalog.songs}
    played = set(signals.played_song_ids)
    liked = set(signals.liked_song_ids)
    followed = set(signals.followed_artist_ids)
    artists, genres = Counter(), Counter()

    def genre_key(song):
        return (song.genre or "").strip().casefold()

    for song_id in played | liked:
        song = songs.get(song_id)
        if song is None:
            continue
        weight = (2 if song_id in played else 0) + (4 if song_id in liked else 0)
        if song.artist_id:
            artists[song.artist_id] += weight
        if genre_key(song):
            genres[genre_key(song)] += weight

    for artist_id in followed:
        artists[artist_id] += 4

    scores = {
        song.id: (
            artists[song.artist_id] * 2 + genres[genre_key(song)]
            + (2 if song.id in played else 0) + (4 if song.id in liked else 0)
        )
        for song in songs.values()
    }
    ranked = {kind: [] for kind in requested_types}

    if "song" in ranked:
        ranked["song"] = [(song.id, scores[song.id], song.total_plays) for song in songs.values()]

    for item in catalog.collections:
        if item.type not in ranked:
            continue
        tracks = [songs[song_id] for song_id in item.song_ids if song_id in songs]
        score = sum(scores[song.id] for song in tracks) / len(tracks) if tracks else 0
        if item.type == "artist" and item.id in followed:
            score += 4
        if item.type == "album":
            score += artists[item.artist_id]
        ranked[item.type].append((item.id, score, sum(song.total_plays for song in tracks)))

    groups = []
    for kind, candidates in ranked.items():
        ordered = sorted(candidates, key=lambda item: (-item[1], -item[2], item[0]))
        groups.append([{"type": kind, "id": item_id, "score": score}
                       for item_id, score, _ in ordered if score > 0])
    return _mix(groups, limit)


def rank_mood(matches, requested_type, limit):
    kinds = ("song", "playlist") if requested_type == "all" else (requested_type,)
    groups = []
    for kind in kinds:
        ordered = sorted(
            (item for item in matches if item.type == kind and item.score > 0),
            key=lambda item: (-item.score, -item.popularity, item.id),
        )
        groups.append([item.model_dump(exclude={"popularity"}) for item in ordered])
    return _mix(groups, limit)
