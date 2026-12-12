"""
AuraTune AI Brain Service - FastAPI Application.
Provides streaming SSE chat with Gemini-driven Music Orchestration.
"""

from urllib.error import HTTPError
from fastapi import FastAPI, Request, Header, HTTPException
from fastapi.responses import StreamingResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any, List
import json
import re
import unicodedata
from urllib.parse import quote
from urllib.request import Request as UrlRequest, urlopen

from config import settings
from agent import stream_agent, stream_workflow, get_gemini_client
from playlist_generator import PlaylistGenerationUnavailable, gemini_caller, generate_playlist as generate_ai_playlist, load_supabase_catalog
from tools import CATALOG_TRACKS, CATALOG_PLAYLISTS
from semantic_engine import SemanticEngine
from recommendations import (MoodMatch, PreferenceSignals, RecommendationCatalog, rank_mood, rank_personalized)

app = FastAPI(
    title="AuraTune AI Brain Service",
    description="Intelligent Conversational Music Agent powered by Google Gemini",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class AgentChatRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=1000, description="Nội dung yêu cầu từ người dùng")
    context: Optional[Dict[str, Any]] = Field(default_factory=dict, description="Ngữ cảnh trình phát nhạc")
    protocolVersion: Optional[int] = None
    workflowId: Optional[str] = Field(default=None, min_length=1, max_length=128)

class RecommendRequest(BaseModel):
    purpose: Optional[str] = None
    query: Optional[str] = None
    offset: int = Field(default=0, ge=0)
    user_id: Optional[str] = None
    signals: PreferenceSignals = Field(default_factory=PreferenceSignals)
    catalog: RecommendationCatalog = Field(default_factory=RecommendationCatalog)
    requested_types: List[str] = Field(default=["song", "album", "artist", "playlist"])
    limit: int = Field(default=30, ge=1, le=50)

semantic_engine = SemanticEngine()

def semantic_catalog() -> list[dict[str, Any]]:
    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        return []
    base = settings.SUPABASE_URL.rstrip("/")
    endpoint = base if base.endswith("/rest/v1") else f"{base}/rest/v1"
    select = "song_id,title,genre,lyrics,albums(title,artists(name))"
    request = UrlRequest(f"{endpoint}/songs?select={quote(select)}", headers={"apikey": settings.SUPABASE_SERVICE_ROLE_KEY, "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}"})
    with urlopen(request, timeout=3.0) as response:
        rows = json.loads(response.read().decode("utf-8"))
    def relation(value: Any) -> dict[str, Any]:
        if isinstance(value, list):
            return value[0] if value and isinstance(value[0], dict) else {}
        return value if isinstance(value, dict) else {}

    return [
        {
            "song_id": row.get("song_id"),
            "title": row.get("title"),
            "genre": row.get("genre"),
            "lyrics": row.get("lyrics"),
            "album": relation(row.get("albums")).get("title", ""),
            "artist": relation(relation(row.get("albums")).get("artists")).get("name", ""),
        }
        for row in rows
    ]

class LyricsSearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=200)
    limit: int = Field(default=20, ge=1, le=50)
    offset: int = Field(default=0, ge=0)
    managed_media_ready: bool = False

def _normalize_lyrics(value: str) -> str:
    value = re.sub(r"\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]", "", value or "")
    value = unicodedata.normalize("NFD", value)
    value = "".join(char for char in value if unicodedata.category(char) != "Mn")
    value = re.sub(r"[^\w\s]", " ", value.lower(), flags=re.UNICODE)
    return re.sub(r"\s+", " ", value).strip()

def _lyrics_catalog(managed_media_ready: bool = False) -> list[dict[str, Any]]:
    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        raise RuntimeError("Lyrics catalog service is unavailable")
    base = settings.SUPABASE_URL.rstrip("/")
    if base.endswith("/rest/v1"):
        endpoint = base
    else:
        endpoint = f"{base}/rest/v1"
    headers = {"apikey": settings.SUPABASE_SERVICE_ROLE_KEY, "Authorization": f"Bearer {settings.SUPABASE_SERVICE_ROLE_KEY}"}

    def read_pages(table: str, select: str, extra: str = "") -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = []
        offset = 0
        while True:
            url = f"{endpoint}/{table}?select={quote(select)}&order={'song_id' if table == 'songs' else 'id'}.asc&limit=500&offset={offset}{extra}"
            request = UrlRequest(url, headers=headers)
            with urlopen(request, timeout=2.5) as response:
                page = json.loads(response.read().decode("utf-8"))
            rows.extend(page)
            if len(page) < 500:
                return rows
            offset += 500

    songs = read_pages("songs", "*", "&lyrics=not.is.null")
    public_artist_ids: set[str] = set()
    if any((row.get("manager_ref") or row.get("management_artist_id")) is not None for row in songs):
        try:
            public_artist_ids = {str(row["id"]) for row in read_pages("artist_profile_public", "id")}
        except HTTPError as error:
            try:
                code = json.loads(error.read().decode("utf-8")).get("code")
            except (ValueError, UnicodeDecodeError):
                code = None
            if code not in {"PGRST205", "42P01"}:
                raise

    def is_public(row: dict[str, Any]) -> bool:
        manager_id = row.get("manager_ref") or row.get("management_artist_id")
        return (bool(str(row.get("lyrics") or "").strip())
                and row.get("is_active") is not False
                and not row.get("deleted_at")
                and not row.get("admin_restricted")
                and str(row.get("status") or "").lower() not in {"hidden", "inactive", "deleted"}
                and (manager_id is None or
                     (managed_media_ready and row.get("artist_preference") == "active"
                      and str(manager_id) in public_artist_ids)))

    return [row for row in songs if is_public(row)]

@app.post("/ai/search/lyrics")
async def search_lyrics(req: LyricsSearchRequest, request: Request):
    if not settings.INTERNAL_API_KEY:
        return JSONResponse(status_code=503, content={"success": False, "message": "AI lyrics search service is unavailable", "data": None, "error": {"code": "AI_SERVICE_UNAVAILABLE", "details": []}})
    if request.headers.get("X-Internal-Api-Key") != settings.INTERNAL_API_KEY:
        return JSONResponse(status_code=401, content={"success": False, "message": "Internal API key is invalid", "data": None, "error": {"code": "UNAUTHORIZED", "details": []}})
    try:
        query = _normalize_lyrics(req.query)
        words = set(query.split())
        candidates = []
        for row in _lyrics_catalog(req.managed_media_ready):
            lyric = _normalize_lyrics(row.get("lyrics", ""))
            matched = len(words.intersection(lyric.split()))
            if matched:
                candidates.append((int(query in lyric), matched, row))
        candidates.sort(key=lambda item: (-item[0], -item[1], -(item[2].get("total_plays") or -1), str(item[2].get("song_id"))))
        page = candidates[req.offset:req.offset + req.limit]
        data = [{"id": str(row["song_id"]), "matched_lyric": re.sub(r"\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]", "", row.get("lyrics", "")).strip()} for _, _, row in page]
        next_offset = req.offset + len(data) if req.offset + len(data) < len(candidates) else None
        return {"success": True, "message": "Lyrics search results retrieved", "data": data, "pagination": {"limit": req.limit, "offset": req.offset, "next_offset": next_offset, "has_more": next_offset is not None}, "meta": {"search_mode": "ai"}, "error": None}
    except Exception as error:
        print(f"Lyrics search provider error: {error}")
        return JSONResponse(status_code=503, content={"success": False, "message": "AI lyrics search service is unavailable", "data": None, "error": {"code": "AI_SERVICE_UNAVAILABLE", "details": []}})
class PlaylistGenerateRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=200)

def _playlist_unavailable(code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=503, content={"success": False, "message": message, "data": None, "error": {"code": code, "details": []}})

# Feature 064: Gemini picks 10-20 songs from the Supabase catalog (playlist_generator.py).
# Without a key, or when Gemini or the catalog fails, the answer is 503 so the app shows its
# fallback (manual playlist creation) instead of a made-up list.
@app.post("/ai/playlist/generate")
async def generate_playlist(req: PlaylistGenerateRequest, x_internal_secret: Optional[str] = Header(default=None)):
    if x_internal_secret != settings.AI_INTERNAL_SECRET:
        raise HTTPException(status_code=401, detail="Unauthorized")
    if not settings.GEMINI_API_KEY:
        return _playlist_unavailable("AI_NOT_CONFIGURED", "AI playlist generation is not configured")
    try:
        return await generate_ai_playlist(
            req.prompt,
            load_catalog=lambda: load_supabase_catalog(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY),
            ask_model=gemini_caller(get_gemini_client(), settings.GEMINI_PLAYLIST_MODEL),
        )
    except PlaylistGenerationUnavailable as error:
        print(f"[AI Playlist] unavailable: {error} ({error.__cause__!r})")
        return _playlist_unavailable("AI_SERVICE_UNAVAILABLE", "AI playlist generation is temporarily unavailable")

@app.get("/")
@app.get("/health")
@app.get("/ai/health")
async def health_check():
    return {
        "success": True,
        "message": "AuraTune AI Brain Service is online",
        "data": {
            "status": "online",
            "model": settings.GEMINI_MODEL,
            "hasGeminiKey": bool(settings.GEMINI_API_KEY),
            "catalogTracksCount": len(CATALOG_TRACKS),
            "catalogPlaylistsCount": len(CATALOG_PLAYLISTS),
        },
        "error": None
    }

@app.post("/ai/agent/stream")
async def agent_stream(req: AgentChatRequest):
    if req.protocolVersion is not None and (
        req.protocolVersion != 2 or not req.workflowId or not req.prompt.strip() or len(req.prompt) > 500
    ):
        raise HTTPException(status_code=422, detail="Invalid workflow request")
    stream = stream_workflow(req.prompt, req.workflowId) if req.protocolVersion == 2 else stream_agent(req.prompt, req.context)
    return StreamingResponse(
        stream,
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        }
    )

@app.post("/ai/recommend")
async def recommend(req: RecommendRequest, request: Request):
    if req.purpose == "semantic_search":
        if not settings.INTERNAL_API_KEY or request.headers.get("X-Internal-Api-Key") != settings.INTERNAL_API_KEY:
            return JSONResponse(status_code=401, content={"success": False, "message": "Internal API key is invalid", "data": None, "error": {"code": "UNAUTHORIZED", "details": []}})
        try:
            data = semantic_engine.search(req.query or "", semantic_catalog(), req.limit, req.offset)
            return {"success": True, "message": "Semantic search results retrieved", "data": data, "pagination": {"limit": req.limit, "offset": req.offset, "next_offset": req.offset + len(data) if len(data) == req.limit else None, "has_more": len(data) == req.limit}, "meta": {"search_mode": "semantic"}, "error": None}
        except HTTPError as error:
            print("Supabase 400 detail:", error.read().decode("utf-8"))
            return JSONResponse(status_code=503, content={"success": False, "message": "Semantic service is unavailable", "data": None, "error": {"code": "AI_SERVICE_UNAVAILABLE", "details": []}})
        except Exception as error:
            print(f"Semantic provider unavailable: {error!r}")
            return JSONResponse(status_code=503, content={"success": False, "message": "Semantic service is unavailable", "data": None, "error": {"code": "AI_SERVICE_UNAVAILABLE", "details": []}})
    if request.headers.get("X-Internal-Secret") != settings.AI_INTERNAL_SECRET:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return {
        "status": "success",
        "model_version": "catalog-affinity-v1",
        "candidates": rank_personalized(req.catalog, req.signals, req.requested_types, req.limit),
    }


class MoodRecommendRequest(BaseModel):
    tag: str
    type: str = "all"
    limit: int = Field(default=20, ge=1, le=50)
    matches: list[MoodMatch] = Field(default_factory=list)


@app.post("/ai/recommend/mood")
async def recommend_mood(req: MoodRecommendRequest, request: Request):
    if request.headers.get("X-Internal-Secret") != settings.AI_INTERNAL_SECRET:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return {
        "status": "success",
        "tag": req.tag.strip().lower(),
        "model_version": "catalog-mood-v1",
        "candidates": rank_mood(req.matches, req.type, req.limit),
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host=settings.AI_SERVICE_HOST, port=settings.AI_SERVICE_PORT, reload=True)
