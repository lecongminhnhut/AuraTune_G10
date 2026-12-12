import asyncio
import json
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

import agent


def read_turn(prompt):
    async def collect():
        return [json.loads(frame.splitlines()[1][6:]) async for frame in agent.stream_agent(prompt)]

    return asyncio.run(collect())


@pytest.fixture(autouse=True)
def local_catalog(monkeypatch):
    monkeypatch.setattr(agent.settings, "GEMINI_API_KEY", "mock")
    monkeypatch.setattr(agent, "load_supabase_catalog", lambda *_: [
        {"song_id": "2", "title": "Glad To Be Stuck Inside", "artist": "HoliznaCC0", "genre": "lofi"}
    ])


def test_emits_only_one_valid_tool_and_reports_gemini_source(monkeypatch):
    async def generate(_prompt, _context, _tracks, collector):
        collector.queue_add(["2", "2", "unknown"])
        collector.queue_add(["2"])
        collector.like_track("unknown")
        return SimpleNamespace(text="Mình đã gửi yêu cầu thêm bài vào hàng chờ.",
                               model_version="fixture-model", response_id="fixture-response")

    monkeypatch.setattr(agent, "generate_reply", generate)
    events = read_turn("Thêm bài vào hàng chờ")
    assert [(event["name"], event["args"]) for event in events if event["type"] == "tool_call"] == [
        ("queue_add", {"trackIds": ["2"]})
    ]
    assert sum(event["type"] == "text" for event in events) > 1
    assert events[-1] == {
        "type": "done", "totalDurationMs": events[-1]["totalDurationMs"],
        "provider": "gemini", "model": "fixture-model", "responseId": "fixture-response",
    }


def test_real_adapter_reads_function_calls_from_the_provider_response(monkeypatch):
    response = SimpleNamespace(
        text=None, model_version="fixture-model", response_id="fixture-response",
        function_calls=[SimpleNamespace(name="play_tracks", args={"track_ids": ["2"]})],
    )
    provider = MagicMock()
    call = AsyncMock(return_value=response)
    provider.aio.__aenter__.return_value.models.generate_content = call
    monkeypatch.setattr(agent, "get_gemini_client", lambda: provider)

    events = read_turn("Phát bài Glad To Be Stuck Inside")
    assert call.call_args.kwargs["config"].automatic_function_calling.disable
    assert [(event["name"], event["args"]) for event in events if event["type"] == "tool_call"] == [
        ("play_tracks", {"trackIds": ["2"]})
    ]
    assert events[-1]["provider"] == "gemini"


@pytest.mark.parametrize("reason", ["model_not_found", "timeout"])
def test_provider_failure_discards_speculative_calls(monkeypatch, reason):
    class NotFound(Exception):
        code = 404

    async def generate(_prompt, _context, _tracks, collector):
        collector.clear_queue()
        if reason == "model_not_found":
            raise NotFound()
        await asyncio.sleep(10)

    monkeypatch.setattr(agent, "generate_reply", generate)
    monkeypatch.setattr(agent.settings, "GEMINI_CHAT_TIMEOUT_SECONDS", 0.01)
    events = read_turn("Xin chào bạn")
    assert not any(event["type"] == "tool_call" for event in events)
    assert events[-1]["type"] == "done"
    assert events[-1]["provider"] == "local_fallback"
    assert events[-1]["reason"] == reason


def read_workflow(prompt):
    async def collect():
        return [json.loads(frame.splitlines()[1][6:]) async for frame in agent.stream_workflow(prompt, "w-fixture")]

    return asyncio.run(collect())


def test_v2_reply_emits_incremental_text_before_one_done(monkeypatch):
    reply = "Chào bạn! Mình có thể giúp bạn tìm bài hát,\nđiều khiển trình phát và quản lý hàng chờ."
    model = AsyncMock(return_value=SimpleNamespace(
        text=json.dumps({"reply": reply}), model_version="fixture-v2", response_id="r-reply",
    ))
    monkeypatch.setattr(agent, "generate_workflow_proposal", model)

    events = read_workflow("Chào bạn, bạn giúp mình làm gì khi nghe nhạc?")

    deltas = events[1:-1]
    assert events[0]["type"] == "thinking"
    assert len(deltas) > 1
    assert all(event["type"] == "text" and event["delta"] for event in deltas)
    assert "".join(event["delta"] for event in deltas) == reply
    assert [event["sequence"] for event in events] == list(range(1, len(events) + 1))
    assert all(event["workflowId"] == "w-fixture" for event in events)
    assert events[-1]["type"] == "done" and events[-1]["outcome"] == "reply"
    assert events[-1]["source"] == {"provider": "gemini", "model": "fixture-v2", "responseId": "r-reply"}


def test_v2_plan_and_done_have_same_identity_and_provider_metadata(monkeypatch):
    body = {"steps": [{"stepId": "s1", "dependsOn": [],
                        "op": "player.setPlayback", "args": {"state": "paused"}}], "constraints": {}}
    model = AsyncMock(return_value=SimpleNamespace(text=json.dumps(body), model_version="fixture-v2", response_id="r-1"))
    monkeypatch.setattr(agent, "generate_workflow_proposal", model)
    thinking, plan, terminal = read_workflow("Tạm dừng")
    assert [thinking["sequence"], plan["sequence"], terminal["sequence"]] == [1, 2, 3]
    assert plan["plan"]["planId"] == terminal["planId"] and terminal["outcome"] == "ready"
    assert terminal["source"] == {"provider": "gemini", "model": "fixture-v2", "responseId": "r-1"}


@pytest.mark.parametrize("reason", ["model_not_found", "timeout"])
def test_v2_provider_failure_only_uses_strict_fallback(monkeypatch, reason):
    class NotFound(Exception):
        code = 404

    async def fail(_prompt):
        if reason == "model_not_found":
            raise NotFound()
        await asyncio.sleep(10)

    monkeypatch.setattr(agent, "generate_workflow_proposal", fail)
    monkeypatch.setattr(agent.settings, "GEMINI_CHAT_TIMEOUT_SECONDS", 0.01)
    events = read_workflow("Bài đang phát là gì?")
    assert all(event["type"] != "plan" for event in events)
    assert events[-1]["source"] == {"provider": "local_fallback", "reason": reason}
    events = read_workflow("Tạm dừng")
    assert events[1]["plan"]["steps"][0]["args"] == {"state": "paused"}
    assert events[-1]["outcome"] == "ready"
