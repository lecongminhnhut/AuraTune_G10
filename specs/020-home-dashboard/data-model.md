# Data Model: Home Dashboard (Group 020)

No table is added or changed. The endpoints read `songs`, `albums`, `artists` and `listening_history`.

All responses use the standard format from `docs/analysis-and-design/api-contract.md`: `{ success, message, data, error }`. A failed read is `503` with `error.code = "SERVICE_UNAVAILABLE"`. A bad `period` or `limit` is `400` with `error.code = "VALIDATION_ERROR"`.

## Chart Entry (024)

`GET /api/v1/charts/songs?period=day|week|month&genre=&limit=` (defaults: `week`, no genre, 20; `limit` 1–50)

`GET /api/v1/songs/popular?limit=` (the week chart; default 5)

```json
{
  "period": "week",
  "since": "2026-11-25T08:00:00.000Z",
  "genre": null,
  "total": 17,
  "items": [
    {
      "rank": 1,
      "song_id": "1",
      "title": "Everything You Ever Dreamed.",
      "artist": "HoliznaCC0",
      "artist_id": "2",
      "album": "Lo-fi And Chill",
      "album_id": "1",
      "genre": null,
      "duration": 220,
      "cover_url": null,
      "release_date": "",
      "audio_url": "https://…",
      "is_active": true,
      "play_count": 2
    }
  ]
}
```

- A song has the same fields as `GET /api/v1/songs`, plus `rank` and `play_count`.
- `play_count` is the number of plays since `since`.
- `total` is the number of available tracks that match the genre, before `limit`.

## New Album Card (025)

`GET /api/v1/albums/new?limit=` (default 5)

```json
{
  "total": 3,
  "items": [
    {
      "id": "3",
      "title": "The Man I'm Not",
      "artist": { "id": "4", "name": "Soft and Furious" },
      "cover_url": null,
      "release_date": null,
      "track_ids": ["14", "15", "16", "17"]
    }
  ]
}
```

- `track_ids` are the album's available tracks in album order. An empty list means nothing can be played.

## Featured Artist (021-FR-013)

`GET /api/v1/artists/featured?limit=` (default 5)

```json
{
  "total": 3,
  "items": [
    { "id": "2", "name": "HoliznaCC0", "image_url": null, "play_count": 6, "song_count": 8 }
  ]
}
```

- `play_count` is the plays of all the artist's available tracks over the whole history.
- Only public profiles from `artist_profile_public` are listed, with `name` and `image_url` from that view. Without the view the list is empty.

## Home Section (frontend)

`useSectionData(load, key)` returns:

| Field | Values |
| --- | --- |
| `status` | `loading`, `ready`, `error` |
| `data` | The endpoint's `data`, or `null` |
| `error` | Message, or `null` |
| `retry()` | Runs the request again |

| Section | Source | Limit | Empty state |
| --- | --- | --- | --- |
| Quick access | Listener history (`library.history`) | 4 tracks | Suggested playlist shortcuts |
| Recommended | Group 100 `RecommendationFeed`; guests: public playlists | 5 | Group 100 popular fallback |
| Album mới phát hành | `GET /albums/new` | 5 | "Chưa có album mới." |
| Đang được yêu thích | `GET /songs/popular` | 5 | "Chưa có bài hát nào để xếp hạng." |
| Nghệ sĩ nổi bật | `GET /artists/featured` | 5 | "Chưa có nghệ sĩ nổi bật." |
| Tuyển tập dành cho bạn | `GET /playlists` | 5 | "Chưa có tuyển tập công khai. …" |
| Thể loại | `config/genres.js` | All | – |

The page error ("Không tải được nội dung trang chủ…") is shown when the catalog and the four API sections have all failed.
