from datetime import date

from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.deps import DB, OptionalUser
from app.models import ClubHealthReport, Community
from app.routers.posts import community_subtree_ids
from app.schemas import ClubHealthOut, ClubHealthRow
from app.serializers import community_out

router = APIRouter(prefix="/club-health", tags=["club health"])


