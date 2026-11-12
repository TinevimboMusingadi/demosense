"""AI-assisted summaries ("morning brief").

Gathers posts in a scope/period, computes statistics and a keyword index locally, then — if an
Anthropic API key is configured — asks Claude for a leadership brief. Without a key a structured
brief is generated from the statistics, so the feature always works.
"""

import logging
from collections import Counter
from datetime import UTC, datetime, timedelta

import anthropic
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import settings
from app.enums import PostType
from app.models import AiSummary, Community, County, Post, State
from app.services.keywords import keyword_index

log = logging.getLogger(__name__)

TYPE_LABELS = {
    "CONDITION_REPORT": "condition reports",
    "CLUB_HEALTH": "club health reports",
    "IMPACT_STORY": "impact stories",
    "POSITION_PAPER": "position papers",
    "SURVEY": "surveys",
    "OPPOSITION": "opposition sightings",
    "RFI": "requests for information",
    "HOWTO": "how-to guides",
    "COMMUNITY_KNOWLEDGE": "community knowledge posts",
    "DISCUSSION": "discussions",
}

SYSTEM_PROMPT = """You write the daily situational-awareness brief for Democratic Party leadership \
(state, county and club chairs). The input is a batch of structured reports filed by local clubs and \
members on DemoSense, plus statistics computed from them.

Write for a busy chair who reads this first thing in the morning:
- Start with a 2-3 sentence "Bottom line" of what matters most and where.
- Then "What we're hearing" — the main themes, each with the counties/clubs involved and how many reports.
- Then "Needs attention" — critical or worsening conditions, unanswered requests for information, \
voter-suppression or opposition activity, and clubs in trouble. Cite post IDs like (#123).
- Then "Stories worth amplifying" — one to three impact stories suited to testimony or talking points.
- End with "Suggested next steps" — concrete actions for leadership.

Use markdown headings (##) and short bullet points. Only state facts present in the reports; if \
something is uncertain, say so. Do not invent numbers. Anonymous stories must stay anonymous."""


