import os
import unittest
from unittest.mock import patch
from urllib.parse import urlsplit, urlunsplit
from urllib.request import Request, urlopen

from fastapi.testclient import TestClient

import main


@unittest.skipUnless(os.getenv("GROUP090_POSTGREST_URL"), "disposable PostgREST fixture required")
class LyricsPostgrestTests(unittest.TestCase):
    def test_visibility_and_pagination_over_thousand_rows(self):
        endpoint = os.environ["GROUP090_POSTGREST_URL"].rstrip("/")

        def fixture_urlopen(request, timeout):
            parts = urlsplit(request.full_url)
            url = urlunsplit((parts.scheme, parts.netloc,
                              parts.path.removeprefix("/rest/v1"), parts.query, parts.fragment))
            headers = {key: value for key, value in request.header_items()
                       if key.lower() != "authorization"}
            return urlopen(Request(url, headers=headers), timeout=timeout)

        with patch.object(main.settings, "SUPABASE_URL", endpoint), \
                patch.object(main.settings, "SUPABASE_SERVICE_ROLE_KEY", "fixture-key"), \
                patch.object(main.settings, "INTERNAL_API_KEY", "fixture-internal"), \
                patch.object(main, "urlopen", side_effect=fixture_urlopen):
            client = TestClient(main.app)
            pages = [client.post("/ai/search/lyrics", json={
                "query": "đúng lời", "limit": 1, "offset": offset,
            }, headers={"X-Internal-Api-Key": "fixture-internal"}) for offset in range(2)]
            enabled = client.post("/ai/search/lyrics", json={
                "query": "đúng lời", "limit": 1, "offset": 0,
                "managed_media_ready": True,
            }, headers={"X-Internal-Api-Key": "fixture-internal"})

        self.assertEqual([response.status_code for response in pages], [200, 200])
        self.assertEqual([page.json()["data"][0]["id"] for page in pages],
                         ["1001", "1002"])
        self.assertEqual([page.json()["pagination"]["next_offset"] for page in pages],
                         [1, None])
        self.assertEqual(enabled.status_code, 200)
        self.assertEqual(enabled.json()["data"][0]["id"], "2000")


if __name__ == "__main__":
    unittest.main()
