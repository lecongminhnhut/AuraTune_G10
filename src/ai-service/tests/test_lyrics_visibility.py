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
        disabled, _ = self.search(songs, [{"id": "11"}])
        self.assertEqual(disabled["data"], [])


if __name__ == "__main__":
    unittest.main()
