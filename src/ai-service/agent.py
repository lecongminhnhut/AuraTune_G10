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

    buffer = ""
    for token in re.findall(r"\S+\s*|\s+", reply):
        buffer += token
        if len(buffer) >= 8:
            yield format_sse("text", {"type": "text", "delta": buffer})
            buffer = ""
            await asyncio.sleep(0.03)
    if buffer:
        yield format_sse("text", {"type": "text", "delta": buffer})

    yield format_sse("done", {
        "type": "done", "totalDurationMs": int((time.monotonic() - started_at) * 1000), **source,
    })
