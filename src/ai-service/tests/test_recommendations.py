from fastapi.testclient import TestClient

from main import app, settings


def test_personalized_ranks_supplied_catalog_for_each_listening_profile():
    catalog = {
        "songs": [
            {"id": "11", "artist_id": "21", "genre": "Soundtrack"},
            {"id": "12", "artist_id": "22", "genre": "Soul-RnB", "total_plays": 100},
        ],
        "collections": [
            {"id": "31", "type": "album", "artist_id": "21", "song_ids": ["11"]},
            {"id": "21", "type": "artist", "song_ids": ["11"]},
            {"id": "41", "type": "playlist", "song_ids": ["11"]},
        ],
    }
    with TestClient(app) as client:
        first = client.post("/ai/recommend", headers={"X-Internal-Secret": settings.AI_INTERNAL_SECRET}, json={
            "catalog": catalog,
            "signals": {"played_song_ids": ["11"], "liked_song_ids": ["11"], "followed_artist_ids": ["21"]},
            "limit": 50,
        })
        second = client.post("/ai/recommend", headers={"X-Internal-Secret": settings.AI_INTERNAL_SECRET}, json={
            "catalog": catalog,
            "signals": {"liked_song_ids": ["12", "999"]},
            "limit": 50,
        })
    assert first.status_code == second.status_code == 200
    assert [(item["type"], item["id"]) for item in first.json()["candidates"]] == [
        ("song", "11"), ("album", "31"), ("artist", "21"), ("playlist", "41")
    ]
    assert [item["id"] for item in second.json()["candidates"]] == ["12"]


def test_mood_ranks_supplied_matches_and_honors_the_type_filter():
    request = {
        "tag": "focus",
        "type": "playlist",
        "limit": 1,
        "matches": [
            {"id": "11", "type": "song", "score": 2},
            {"id": "41", "type": "playlist", "score": 1},
            {"id": "42", "type": "playlist", "score": 1, "popularity": 3},
        ],
    }
    with TestClient(app) as client:
        response = client.post("/ai/recommend/mood", headers={"X-Internal-Secret": settings.AI_INTERNAL_SECRET}, json=request)
        empty = client.post("/ai/recommend/mood", headers={"X-Internal-Secret": settings.AI_INTERNAL_SECRET}, json={"tag": "workout"})
    assert response.status_code == empty.status_code == 200
    assert response.json()["candidates"] == [{"id": "42", "type": "playlist", "score": 1}]
    assert empty.json()["candidates"] == []
