from __future__ import annotations

import asyncio
import json
import logging
import re
import time
import unicodedata
from typing import Any, AsyncGenerator

from google import genai
from google.genai import types

from config import settings
from playlist_generator import load_supabase_catalog
from tools import CATALOG_PLAYLISTS, ToolCollector

logger = logging.getLogger(__name__)

SYSTEM_INSTRUCTION = """
Bạn là AuraTune AI Host. Trả lời ngắn gọn bằng tiếng Việt.
Chỉ gọi công cụ khi người nghe thực sự yêu cầu thay đổi trình phát, hàng chờ hoặc thư viện.
Chào hỏi, hỏi thông tin và trò chuyện không được kích hoạt công cụ.
Chỉ dùng ID bài hát có trong danh mục được cung cấp. Tìm bài bằng tên và nghệ sĩ, không tự tạo ID.
Khi người dùng muốn nghe bài này, thích bài này hoặc thêm bài này, dùng ID của bài đang phát.
Với yêu cầu bật nhạc chung chung, chọn một bài từ danh mục theo thể loại hoặc tâm trạng nếu có.
Dùng playback cho pause/resume/next/previous, set_volume để chỉnh âm lượng,
queue_add để thêm bài, clear_queue để yêu cầu xóa toàn bộ hàng chờ và like_track để thích bài.
Dùng play_playlist khi người nghe yêu cầu một playlist có trong danh mục playlist.
Các công cụ chỉ gửi yêu cầu tới trình phát. Để UI báo kết quả thực thi hoặc xin xác nhận.
"""

def get_gemini_client() -> genai.Client:
    if not settings.GEMINI_API_KEY:
        raise ValueError("GEMINI_API_KEY is not configured")
    return genai.Client(api_key=settings.GEMINI_API_KEY, http_options={"api_version": "v1beta"})


def format_sse(event_type: str, data: Any) -> str:
    payload = json.dumps(data, ensure_ascii=False)
    return f"event: {event_type}\ndata: {payload}\n\n"


async def stream_reply_deltas(reply: str, min_chunk_size: int) -> AsyncGenerator[str, None]:
    buffer = ""
    for token in re.findall(r"\S+\s*|\s+", reply):
        buffer += token
        if len(buffer) >= min_chunk_size:
            yield buffer
            buffer = ""
            # Let the client render each delta before the next SSE frame arrives.
            await asyncio.sleep(0.03)
    if buffer:
        yield buffer


def local_fallback_agent(prompt, context, collector):
    folded = unicodedata.normalize("NFD", prompt.casefold().replace("đ", "d"))
    command = re.sub(r"[^\w\s]", "", "".join(c for c in folded if not unicodedata.combining(c))).strip()
    if re.fullmatch(r"(tam dung|dung lai|pause)( nhac)?", command):
        collector.playback("pause")
        return "Mình đã gửi yêu cầu tạm dừng."
    if re.fullmatch(r"(tiep tuc|phat tiep|resume)( phat| nhac)?", command):
        collector.playback("resume")
        return "Mình đã gửi yêu cầu tiếp tục phát."
    for action, aliases in {
        "next": {"chuyen bai", "next", "qua bai", "bai tiep"},
        "previous": {"quay lai", "previous", "bai truoc"},
    }.items():
        if command in aliases:
            collector.playback(action)
            return "Mình đã gửi yêu cầu chuyển bài."
    volume = re.fullmatch(r"(?:dat )?(?:am luong|volume)(?: ve| thanh)? (\d{1,3})", command)
    if volume:
        collector.set_volume(int(volume[1]))
        return "Mình đã gửi yêu cầu chỉnh âm lượng."
    if command in {"xoa hang cho", "xoa tat ca bai trong hang cho", "clear queue"}:
        collector.clear_queue()
        return "Bạn có muốn xóa toàn bộ hàng chờ không?"
    if "dang phat" in command or "bai gi" in command:
        current_track = context.get("currentTrack") or {}
        if current_track.get("title"):
            return f"Bài đang phát là **{current_track['title']}**."
    return "Gemini tạm thời không phản hồi. Bạn có thể thử lại hoặc điều khiển nhạc trực tiếp trên trình phát."


async def generate_reply(prompt, context, tracks, collector):
    tools = {tool.__name__: tool for tool in (
        collector.play_playlist, collector.play_tracks, collector.playback, collector.set_volume,
        collector.queue_add, collector.clear_queue, collector.like_track,
    )}
    current_track = context.get("currentTrack")
    current_track = {
        key: current_track[key] for key in ("id", "title", "artist")
        if isinstance(current_track.get(key), str)
    } if isinstance(current_track, dict) else None
    config = types.GenerateContentConfig(
        tools=[types.Tool(function_declarations=[
            types.FunctionDeclaration.from_callable_with_api_option(callable=tool)
            for tool in tools.values()
        ])],
        automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
        system_instruction=SYSTEM_INSTRUCTION + json.dumps({
            "catalog": [{"id": track_id, **track} for track_id, track in tracks.items()],
            "playlists": [{"id": playlist_id, "title": playlist["title"]}
                          for playlist_id, playlist in CATALOG_PLAYLISTS.items()],
            "currentTrack": current_track,
            "isPlaying": context.get("isPlaying"),
            "volume": context.get("volume"),
        }, ensure_ascii=False),
        temperature=0.2,
    )
    async with get_gemini_client().aio as client:
        response = await client.models.generate_content(
            model=settings.GEMINI_MODEL, contents=prompt, config=config,
        )
    for call in response.function_calls or []:
        tool = tools.get(call.name)
        if tool:
            try:
                tool(**(call.args or {}))
            except (TypeError, ValueError, AttributeError):
                logger.warning("AI Host rejected invalid arguments for %s", call.name)
    return response


async def stream_agent(prompt: str, context: dict | None = None) -> AsyncGenerator[str, None]:
    started_at = time.monotonic()
    context = context or {}
    yield format_sse("thinking", {"type": "thinking", "text": "Đang suy nghĩ..."})

    tracks = {}
    source = {"provider": "local_fallback", "reason": "missing_key"}
    collector = ToolCollector(tracks)
    reply = ""
    if settings.GEMINI_API_KEY:
        try:
            songs = await asyncio.to_thread(load_supabase_catalog, settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY, 2)
            tracks = {
                song["song_id"]: {key: song[key] for key in ("title", "artist", "genre")}
                for song in songs
            }
        except Exception:
            logger.warning("AI Host could not read the Supabase catalog")
        collector = ToolCollector(tracks)
        try:
            response = await asyncio.wait_for(
                generate_reply(prompt, context, tracks, collector), settings.GEMINI_CHAT_TIMEOUT_SECONDS,
            )
            reply = (response.text or "").strip()
            if not reply and not collector.recorded_calls:
                if not response.function_calls:
                    raise ValueError("Gemini returned no reply or tools")
                reply = "Mình chưa tìm được nội dung phù hợp để thực hiện yêu cầu."
            elif not reply:
                reply = "Mình đã gửi yêu cầu tới trình phát."
            source = {
                "provider": "gemini",
                "model": response.model_version or settings.GEMINI_MODEL,
            }
            if response.response_id:
                source["responseId"] = response.response_id
        except Exception as error:
            code = getattr(error, "code", None)
            reason = "timeout" if isinstance(error, asyncio.TimeoutError) else "model_not_found" if code == 404 else "provider_error"
            source = {"provider": "local_fallback", "reason": reason}
            logger.warning("AI Host Gemini request failed: %s (status=%s)", reason, code)

    if source["provider"] == "local_fallback":
        # Gemini can collect a tool proposal before a later provider call fails.
        # Only the chosen path may emit actions to the browser.
        collector = ToolCollector(tracks)
        reply = local_fallback_agent(prompt, context, collector)

    seen = set()
    for call in collector.recorded_calls:
        key = json.dumps([call["name"], call["args"]], sort_keys=True)
        if key in seen:
            continue
        seen.add(key)
        yield format_sse("tool_call", {"type": "tool_call", "id": f"call-{len(seen)}", **call})

    async for delta in stream_reply_deltas(reply, 8):
        yield format_sse("text", {"type": "text", "delta": delta})

    yield format_sse("done", {
        "type": "done", "totalDurationMs": int((time.monotonic() - started_at) * 1000), **source,
    })


WORKFLOW_INSTRUCTION = """
You are the AuraTune listener planner. Return a JSON object with either
{"steps":[...], "constraints":{...}} or {"reply":"short Vietnamese text"}.
An operation is a proposal. Never say it has already run. Never invent IDs or
decide permission, confirmation, access or success. If the intent is ambiguous,
return a reply asking the listener to specify it.

Each step has string stepId, op, array dependsOn and object args. Use ordered
steps, depending on the previous step and any step explicitly referenced in args.
Exact words from the listener identify names, quotes, search terms and filters.
For a search use catalog.search with mode ("metadata", "semantic", "lyrics" or
"mood"), query (verbatim term after the search verb and entity label), limit (5
unless looking up a single track, then 1), and entityType ("tracks", "artists",
"albums", "playlists"). For "không lời" use semantic, instrumental:true and
constraints.instrumental:true. Queue addition uses queue.add with tracks pointing
to {stepId,output:"tracks"}. To play the nth result use player.play with track
{stepId,output:"track_at",index:n}, queuePolicy:"preserve_upcoming".
For a single song named as "<title> của <artist>", use catalog.search args
{mode:"metadata",query:"<title>",artist:"<artist>",limit:1,entityType:"tracks"}.
Both playback and queue addition use that same search. For queue addition,
tracks is {stepId:"s1",output:"tracks"}, where s1 is the search step ID.
"Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu" yields search
for "nhạc không lời để học", queue those tracks, then play index 1 with both
search and queue dependencies. "Thêm bài A vào hàng chờ rồi đặt âm lượng 60%"
searches "A" with limit 1, queues that result and sets player.volume percent:60.
Always keep playback untouched for a read, recommendation or "giữ bài đang
phát"/"đừng đổi bài đang phát". In the last two cases include
constraints.keepCurrentPlayback:true.

For broad playback ("Bật nhạc đi", "Phát vài bài đi", "Chọn nhạc rồi phát giúp
mình", or equivalent), use catalog.discover args {view:"personalized"}, then
player.play using index 1. The owner handles trending fallback. Other discovery
views include "charts", "new_releases", "mood", "genre" and "recent".
player.read has {}; player.setPlayback has {state:"paused"|"playing"};
player.skip has {direction:"next"|"previous"}; player.volume has {percent:0..100};
queue.read, queue.clear, library.list, playlist.list and history.list have {}.
"Bài đang phát là gì?" can use player.read. "Bài này" is "ref:track:current",
and "bài thứ hai" without a search in this turn is "ref:track:ordinal:2".

Playlist names use "ref:playlist:name:" plus the exact name, supplied links use
"ref:playlist:link:" plus the original link, and "vừa tạo" uses "ref:playlist:last".
playlist.add takes {playlist,tracks}; playlist.visibility takes
{playlistId,status:"Public"|"Private"}; playlist.delete takes {playlistId}.
playlist.create takes {title,visibility:"Private"}; playlist.edit takes
{playlistId,title} or {playlistId,description}; playlist.remove and
playlist.reorder take {playlistId,tracks}. Use "ref:track:name:" plus the
explicit title in a named add/remove or like and "ref:member:ordinal:" plus
the requested 1-based position for ordering a playlist. library.like takes
{songId,liked}, library.bookmark takes {playlistId}, library.saveAlbum takes
{albumId,saved}, and library.followArtist takes {artistId,followed}. Use
"ref:artist:current" for "nghệ sĩ này". history.replay takes {entryId}
using "ref:history:ordinal:" plus the requested 1-based position.
For playlist details or play use
catalog.collection {kind:"playlist",id:playlistRef,action:"details"|"play"}.
For album or artist use kind "album" or "artist" and id "ref:catalog:name:"
plus the name. navigation.open uses {destination,entityId} with the named
listener page and its reference if applicable. Never propose Studio, Admin,
arbitrary URLs, scripts or unrequested effects. Keep constraints {} when no
explicit constraint applies.
"""


async def generate_workflow_proposal(prompt: str):
    config = types.GenerateContentConfig(
        system_instruction=WORKFLOW_INSTRUCTION, temperature=0.0,
        response_mime_type="application/json", max_output_tokens=4096,
        thinking_config=types.ThinkingConfig(thinking_budget=0)
        if settings.GEMINI_MODEL == "gemini-2.5-flash" else None,
    )
    async with get_gemini_client().aio as client:
        return await client.models.generate_content(
            model=settings.GEMINI_MODEL, contents=prompt, config=config,
        )


def workflow_fallback(prompt: str) -> dict | None:
    folded = unicodedata.normalize("NFD", prompt.casefold().replace("đ", "d"))
    command = "".join(c for c in folded if not unicodedata.combining(c)).strip().rstrip(".?!")
    if re.fullmatch(r"(tam dung|dung lai|pause)( nhac)?", command):
        return {"op": "player.setPlayback", "args": {"state": "paused"}}
    if re.fullmatch(r"(tiep tuc|phat tiep|resume)( phat| nhac)?", command):
        return {"op": "player.setPlayback", "args": {"state": "playing"}}
    return None


async def stream_workflow(prompt: str, workflow_id: str) -> AsyncGenerator[str, None]:
    started = time.monotonic()
    sequence = 0

    def event(kind: str, **fields) -> str:
        nonlocal sequence
        sequence += 1
        return format_sse(kind, {
            "protocolVersion": 2, "workflowId": workflow_id, "sequence": sequence, "type": kind, **fields,
        })

    yield event("thinking", text="Đang lập kế hoạch...")
    source = {"provider": "local_fallback", "reason": "missing_key"}
    plan = None
    reply = ""
    outcome = "needs_clarification"
    if settings.GEMINI_API_KEY:
        try:
            response = await asyncio.wait_for(generate_workflow_proposal(prompt), settings.GEMINI_CHAT_TIMEOUT_SECONDS)
            proposal = json.loads(response.text or "{}")
            source = {"provider": "gemini", "model": response.model_version or settings.GEMINI_MODEL}
            if response.response_id:
                source["responseId"] = response.response_id
            if isinstance(proposal, dict) and isinstance(proposal.get("steps"), list) and proposal["steps"]:
                plan = {"steps": proposal["steps"], "constraints": proposal.get("constraints", {})}
            elif isinstance(proposal, dict) and isinstance(proposal.get("reply"), str) and proposal["reply"].strip():
                outcome = "reply"
                reply = proposal["reply"].strip()[:2000]
        except Exception as error:
            code = getattr(error, "code", None)
            reason = "timeout" if isinstance(error, TimeoutError) else "model_not_found" if code == 404 else "provider_error"
            source = {"provider": "local_fallback", "reason": reason}
            logger.warning("AI Host workflow provider failed: %s", reason)
    if source["provider"] == "local_fallback":
        step = workflow_fallback(prompt)
        if step:
            plan = {"steps": [{"stepId": "s1", "dependsOn": [], **step}], "constraints": {}}
        else:
            outcome = "unavailable"
            reply = "Gemini tạm thời không phản hồi."

    fields = {}
    if plan:
        outcome = "ready"
        fields["planId"] = workflow_id
        yield event("plan", plan={**plan, "workflowId": workflow_id, "planId": workflow_id})
    elif outcome == "reply":
        async for delta in stream_reply_deltas(reply, 24):
            yield event("text", delta=delta)
    elif reply:
        yield event("text", delta=reply)
    yield event("done", outcome=outcome, source=source,
                totalDurationMs=int((time.monotonic() - started) * 1000), **fields)
