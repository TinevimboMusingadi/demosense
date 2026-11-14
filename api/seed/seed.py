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
