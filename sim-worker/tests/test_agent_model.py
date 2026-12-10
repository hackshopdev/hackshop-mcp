"""Agent model selection + visible fallback reasons (no network)."""

from __future__ import annotations

import sys
import types

from hackshop_sim.agent import loop as agent_loop
from hackshop_sim.agent import tools


class _FakeResult:
    success = False
    summary = "reached=False"
    metric_value = 1.0
    telemetry = {
        "final_dist": 1.0,
        "min_dist": 1.0,
        "tipped": False,
        "stuck": False,
        "collisions": 0,
    }


def _runner(act):
    return _FakeResult()


def test_default_model_is_current_and_env_overrides(monkeypatch):
    monkeypatch.delenv("HACKSHOP_SIM_AGENT_MODEL", raising=False)
    monkeypatch.delenv("HACKSHOP_SIM_MODEL", raising=False)
    assert tools.agent_model() == "claude-sonnet-5-5"
    assert "3-5" not in tools.DEFAULT_MODEL
    monkeypatch.setenv("HACKSHOP_SIM_MODEL", "legacy-model")
    assert tools.agent_model() == "legacy-model"
    monkeypatch.setenv("HACKSHOP_SIM_AGENT_MODEL", "pinned-model")
    assert tools.agent_model() == "pinned-model"


def test_missing_key_fallback_reports_reason(monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    outcome = agent_loop.build("world", _runner, use_agent=True, max_iters=2)
    assert outcome.authored_by == "scripted"
    assert outcome.fallback_reason
    assert "ANTHROPIC_API_KEY" in outcome.fallback_reason
    assert outcome.iterations[0]["fallback_reason"] == outcome.fallback_reason


def test_agent_not_requested_has_no_fallback_reason(monkeypatch):
    outcome = agent_loop.build("world", _runner, use_agent=False)
    assert outcome.authored_by == "scripted"
    assert outcome.fallback_reason is None


def test_failed_llm_call_surfaces_model_and_error(monkeypatch, caplog):
    """A retired/unknown model makes every call fail; the reason must be visible."""

    class _Messages:
        def create(self, **kwargs):
            raise RuntimeError(f"model not found: {kwargs['model']}")

    class _Client:
        messages = _Messages()

    fake = types.SimpleNamespace(Anthropic=lambda: _Client())
    monkeypatch.setitem(sys.modules, "anthropic", fake)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-key")
    monkeypatch.setenv("HACKSHOP_SIM_AGENT_MODEL", "retired-model")

    with caplog.at_level("WARNING"):
        outcome = agent_loop.build("world", _runner, use_agent=True, max_iters=2)

    assert outcome.authored_by == "scripted"
    assert outcome.fallback_reason
    assert "retired-model" in outcome.fallback_reason
    assert "model not found" in outcome.fallback_reason
    assert outcome.iterations[0]["error"].startswith("LLM call to model 'retired-model' failed")
    assert any("retired-model" in rec.getMessage() for rec in caplog.records)
