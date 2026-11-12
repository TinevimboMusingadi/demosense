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

