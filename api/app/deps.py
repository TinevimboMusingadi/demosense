from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.enums import ROLE_RANK, Role
from app.models import AuditLog, Community, Membership, User
from app.security import ACCESS_COOKIE, decode_access_token

DB = Annotated[AsyncSession, Depends(get_session)]


