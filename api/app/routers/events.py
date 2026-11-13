from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.deps import DB, CurrentUser, audit, can_manage_community
from app.models import Community, Event
from app.routers.posts import community_subtree_ids
from app.schemas import EventIn, EventOut
from app.serializers import community_out

router = APIRouter(prefix="/events", tags=["calendar"])

LOAD = selectinload(Event.community).options(selectinload(Community.parent), selectinload(Community.county))


