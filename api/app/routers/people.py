"""Member expertise directory and public profiles."""

from fastapi import APIRouter, HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import selectinload

from app.deps import DB, CurrentUser
from app.models import County, User
from app.schemas import UserOut
from app.serializers import user_out

router = APIRouter(tags=["people"])

LOAD = (selectinload(User.county), selectinload(User.home_community))


@router.get("/directory", response_model=list[UserOut])
