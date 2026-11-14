"""Seed a realistic California demo dataset.

    uv run python -m seed.seed            # seed (refuses if data exists)
    uv run python -m seed.seed --reset    # wipe and re-seed

All people, clubs and stories are fictional demo content.
"""

import asyncio
import json
import random
import re
import sys
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

from faker import Faker
from sqlalchemy import func, select, text

from app.db import SessionLocal, engine
from app.models import (
    AiSummary,
    ClubHealthReport,
    Comment,
    Community,
    County,
    District,
    Event,
    HelpTicket,
    Membership,
    Post,
    State,
    Survey,
    SurveyQuestion,
    SurveyResponse,
    User,
    Vote,
)
from app.ranking import hot
from app.security import hash_password
from app.services import ai, alerts
from seed import content as C

rng = random.Random(1947)
fake = Faker("en_US")
Faker.seed(1947)

NOW = datetime.now(UTC)
COLORS = ["#0015BC", "#D22030", "#0A1A4F", "#4D8DFF", "#8B1E3F", "#3A57E8", "#B22234", "#1F3A93"]
DEMO_PASSWORD = "demosense"
BIOS = [
    "Lifelong Democrat. I volunteer most weekends and love knocking doors.",
    "Union member for 20 years. Happy to help with labor and workplace issues.",
    "Parent of two, PTA volunteer, worried about class sizes and school funding.",
    "Retired and finally have time to organize. Ask me about phone banking.",
    "Small business owner on Main Street. I care about keeping our town alive.",
    "Nurse at the county hospital. Health care access is my top issue.",
    "Grew up here, moved away, came back. Want the next generation to have a reason to stay.",
    "Veteran. I help other vets navigate the VA and get registered to vote.",
    "Bilingual volunteer — I translate materials and help with Spanish-language outreach.",
    "Student organizer working on voter registration on campus.",
]


def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def past(max_days: int = 90, skew: float = 1.7) -> datetime:
    return NOW - timedelta(days=max_days * rng.random() ** skew, minutes=rng.randint(0, 1400))


async def reset() -> None:
    async with engine.begin() as conn:
        tables = ", ".join(
            [
                "audit_log", "ai_summaries", "alerts", "help_tickets", "events", "club_health_reports",
                "survey_responses", "survey_questions", "surveys", "votes", "comments", "posts", "memberships",
                "refresh_tokens", "users", "communities", "district_tracts", "district_counties", "districts",
                "census_tracts", "counties", "states",
            ]
        )
        await conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))


