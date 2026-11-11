"""Leadership dashboard: the "Frito-Lay view" — rolled-up numbers by geography, issue and club."""

from collections import Counter, defaultdict
from datetime import UTC, date, datetime, timedelta

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import and_, func, select
from sqlalchemy.orm import selectinload

from app.deps import DB, CurrentUser, audit, has_role
from app.enums import ISSUE_TAGS, PostType, Role
from app.models import Alert, ClubHealthReport, Community, County, Membership, Post, State, User
from app.schemas import AlertOut, CountyStat, Kpi, TrendPoint

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


