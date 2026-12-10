"""LLM glue for the builder agent. Authors a diff-drive control program given
the control contract + world context, and revises it from telemetry text.

Frames never enter the prompt — only telemetry summaries — per the V2 plan
(cost/size). Falls back cleanly when no API key / SDK is present.
"""

from __future__ import annotations

import logging
import os
import re
from typing import Optional

from ..control.scripted import SOURCE as SCRIPTED_SOURCE

log = logging.getLogger(__name__)

# `claude-3-5-sonnet-latest` was retired; every call against it failed and the
# loop silently fell back to the scripted controller. Keep the id configurable
# so the next retirement is an env change, not a deploy.
DEFAULT_MODEL = "claude-sonnet-5-5"
MODEL_ENV = "HACKSHOP_SIM_AGENT_MODEL"
_LEGACY_MODEL_ENV = "HACKSHOP_SIM_MODEL"

# Human-readable reason for the most recent failed `author_control` call, so the
# loop can report *why* it fell back instead of failing silently.
last_error: Optional[str] = None


def agent_model() -> str:
    """Resolve the model id at call time (env wins, legacy env still honored)."""
    return (
        os.environ.get(MODEL_ENV)
        or os.environ.get(_LEGACY_MODEL_ENV)
        or DEFAULT_MODEL
    ).strip()

CONTRACT = """\
You are authoring a Python control program for a differential-drive robot in a
MuJoCo navigation task. Define exactly one function:

    def act(obs):
        ...
        return {"v": forward_speed_mps, "w": turn_rate_rad_s}

`obs` is a dict with keys:
  t            float    sim time (s)
  pos          [x, y]   robot position (m)
  yaw          float    heading (rad)
  goal         [gx, gy] goal position (m)
  dist_to_goal float    (m)
  heading_error float   angle to goal relative to heading, in [-pi, pi]
  ranges       list of {"angle": bearing_rad_rel_heading, "dist": meters}  (proxy lidar ring, ~ -90..+90 deg)
  min_range    float    nearest obstacle distance (m)
  min_angle    float    bearing of nearest obstacle relative to heading (rad)
  max_v        float    forward speed cap (m/s)  -- do not exceed
  max_w        float    turn-rate cap (rad/s)    -- do not exceed
  collided     bool     touched an obstacle this step

Rules:
- Only the `math` module is available. No imports, no I/O, no state across calls
  unless you use function attributes or module-level globals (allowed).
- Return finite numbers within the caps.
- Goal: reach within the goal radius and stop; avoid obstacles and tipping.
Respond with ONLY a Python code block containing the `act` function."""


def _extract_code(text: str) -> Optional[str]:
    m = re.search(r"```(?:python)?\s*(.*?)```", text, re.DOTALL)
    if m:
        return m.group(1).strip()
    if "def act" in text:
        return text.strip()
    return None


def llm_unavailable_reason() -> Optional[str]:
    """None when the LLM path can run, else a short reason it cannot."""
    if not os.environ.get("ANTHROPIC_API_KEY"):
        return "ANTHROPIC_API_KEY is not set"
    try:
        import anthropic  # noqa: F401
    except Exception as e:
        return f"anthropic SDK is not importable ({e.__class__.__name__}: {e})"
    return None


def llm_available() -> bool:
    return llm_unavailable_reason() is None


def author_control(world_desc: str, feedback: Optional[str], prior_source: Optional[str]) -> Optional[str]:
    """Ask the LLM for control source. Returns source or None on failure.

    On failure the reason is stored in ``tools.last_error`` and logged.
    """
    global last_error
    last_error = None
    try:
        import anthropic
    except Exception as e:
        last_error = f"anthropic SDK is not importable ({e.__class__.__name__}: {e})"
        log.warning("[agent] %s", last_error)
        return None

    client = anthropic.Anthropic()
    if feedback is None:
        user = (
            f"{CONTRACT}\n\nWorld: {world_desc}\n\n"
            f"Here is a working reference controller you may improve on:\n```python\n{SCRIPTED_SOURCE}\n```\n"
            "Write your control program."
        )
    else:
        user = (
            f"{CONTRACT}\n\nWorld: {world_desc}\n\n"
            f"Your previous controller was:\n```python\n{prior_source}\n```\n\n"
            f"Telemetry from running it:\n{feedback}\n\n"
            "Diagnose what went wrong and write an improved controller."
        )

    model = agent_model()
    try:
        msg = client.messages.create(
            model=model,
            max_tokens=1500,
            messages=[{"role": "user", "content": user}],
        )
        text = "".join(b.text for b in msg.content if getattr(b, "type", None) == "text")
    except Exception as e:  # network/credential/retired-model errors
        last_error = f"LLM call to model {model!r} failed ({e.__class__.__name__}: {e})"
        log.warning("[agent] %s", last_error)
        return None
    code = _extract_code(text)
    if code is None:
        last_error = f"model {model!r} replied without a Python code block"
        log.warning("[agent] %s", last_error)
    return code
