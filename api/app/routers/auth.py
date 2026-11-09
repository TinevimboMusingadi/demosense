import random
import secrets
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, HTTPException, Request, Response, status
from sqlalchemy import select, update
from sqlalchemy.orm import selectinload

from app.config import settings
from app.deps import DB, CurrentUser, audit
from app.models import County, RefreshToken, User
from app.schemas import LoginIn, ProfileUpdate, RegisterIn, UserOut
from app.security import (
    REFRESH_COOKIE,
    clear_auth_cookies,
    create_access_token,
    hash_password,
    hash_token,
    new_refresh_token,
    set_auth_cookies,
    verify_password,
)
from app.serializers import user_out

router = APIRouter(prefix="/auth", tags=["auth"])

AVATAR_COLORS = ["#0015BC", "#D22030", "#0A1A4F", "#4D8DFF", "#8B1E3F", "#3A57E8", "#B22234"]


