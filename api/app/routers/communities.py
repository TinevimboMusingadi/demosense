from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from app.deps import DB, CurrentUser, OptionalUser, can_manage_community
from app.models import Community, Membership, Post
from app.schemas import CommunityDetail, CommunityOut
from app.serializers import community_out

router = APIRouter(prefix="/communities", tags=["communities"])

LOAD = (selectinload(Community.parent), selectinload(Community.county))


@router.get("", response_model=list[CommunityOut])
