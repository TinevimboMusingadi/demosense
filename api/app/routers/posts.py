from datetime import UTC, datetime, timedelta
from typing import Literal

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import ValidationError
from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.deps import DB, CurrentUser, OptionalUser, audit, can_manage_community, has_role
from app.enums import POST_TYPE_MIN_ROLE, PostStatus, PostType, Role
from app.models import (
    Alert,
    ClubHealthReport,
    Community,
    County,
    Post,
    Survey,
    SurveyQuestion,
    Vote,
    district_counties,
)
from app.ranking import hot
from app.schemas import STRUCTURED_SCHEMAS, FeedOut, PostCreate, PostOut, PostUpdate
from app.serializers import POST_LOAD, posts_out

router = APIRouter(prefix="/posts", tags=["posts"])

TOP_WINDOWS = {"day": 1, "week": 7, "month": 30, "year": 365}


async def community_subtree_ids(db: AsyncSession, root_id: int) -> list[int]:
    tree = select(Community.id).where(Community.id == root_id).cte("tree", recursive=True)
    tree = tree.union_all(select(Community.id).where(Community.parent_id == tree.c.id))
    return list((await db.scalars(select(tree.c.id))).all())


