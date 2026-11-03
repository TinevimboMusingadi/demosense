from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.enums import ROLE_RANK, Role
from app.models import AuditLog, Community, Membership, User
from app.security import ACCESS_COOKIE, decode_access_token

DB = Annotated[AsyncSession, Depends(get_session)]


def _token_from_request(request: Request) -> str | None:
    auth = request.headers.get("authorization", "")
    if auth.lower().startswith("bearer "):
        return auth[7:]
    return request.cookies.get(ACCESS_COOKIE)


async def get_optional_user(request: Request, db: DB) -> User | None:
    token = _token_from_request(request)
    if not token:
        return None
    payload = decode_access_token(token)
    if not payload:
        return None
    user = await db.get(User, int(payload["sub"]))
    if not user or not user.is_active:
        return None
    return user


async def get_current_user(user: Annotated[User | None, Depends(get_optional_user)]) -> User:
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sign in required")
    return user


OptionalUser = Annotated[User | None, Depends(get_optional_user)]
CurrentUser = Annotated[User, Depends(get_current_user)]


def has_role(user: User, minimum: Role) -> bool:
    return ROLE_RANK[Role(user.role)] >= ROLE_RANK[minimum]


def require_role(minimum: Role):
    async def checker(user: CurrentUser) -> User:
        if not has_role(user, minimum):
            raise HTTPException(status.HTTP_403_FORBIDDEN, f"Requires {minimum.value} role or higher")
        return user

    return checker


async def can_manage_community(db: AsyncSession, user: User, community: Community) -> bool:
    """Region-scoped admin rights: national/admin everywhere, state in their state, county in their
    county, club officers in clubs where they hold an officer membership."""
    role = Role(user.role)
    if role in (Role.ADMIN, Role.NATIONAL):
        return True
    if role == Role.STATE:
        return community.state_id is not None and community.state_id == user.state_id
    if role == Role.COUNTY:
        return community.county_id is not None and community.county_id == user.county_id
    m = await db.scalar(
        select(Membership).where(Membership.user_id == user.id, Membership.community_id == community.id)
    )
    return bool(m and m.role == "officer")


async def audit(db: AsyncSession, request: Request | None, user: User | None, action: str, target: str = "",
                **detail) -> None:
    ip = ""
    if request is not None:
        ip = request.headers.get("x-forwarded-for", "").split(",")[0].strip() or (
            request.client.host if request.client else ""
        )
    db.add(AuditLog(user_id=user.id if user else None, action=action, target=target, ip=ip, detail=detail))
