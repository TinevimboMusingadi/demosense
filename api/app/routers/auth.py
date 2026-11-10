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


async def _issue(db: DB, response: Response, user: User, family: str | None = None) -> None:
    refresh = new_refresh_token()
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_token(refresh),
            family=family or secrets.token_hex(16),
            expires_at=datetime.now(UTC) + timedelta(days=settings.refresh_token_days),
        )
    )
    set_auth_cookies(response, create_access_token(user.id, user.role), refresh)


async def _load_user(db: DB, user_id: int) -> User:
    return await db.scalar(
        select(User)
        .where(User.id == user_id)
        .options(selectinload(User.county), selectinload(User.home_community))
    )


@router.post("/register", response_model=UserOut, status_code=201)
async def register(data: RegisterIn, request: Request, response: Response, db: DB):
    email = data.email.lower()
    if await db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with that email already exists")
    county = None
    if data.county_fips:
        county = await db.scalar(select(County).where(County.fips == data.county_fips))
    user = User(
        email=email,
        name=data.name.strip(),
        password_hash=hash_password(data.password),
        county_id=county.id if county else None,
        state_id=county.state_id if county else None,
        avatar_color=random.choice(AVATAR_COLORS),
        expertise=[],
    )
    db.add(user)
    await db.flush()
    await _issue(db, response, user)
    await audit(db, request, user, "auth.register", f"user:{user.id}")
    await db.commit()
    return user_out(await _load_user(db, user.id), include_email=True)


@router.post("/login", response_model=UserOut)
async def login(data: LoginIn, request: Request, response: Response, db: DB):
    user = await db.scalar(select(User).where(User.email == data.email.lower()))
    if not user or not user.is_active or not verify_password(data.password, user.password_hash):
        await audit(db, request, None, "auth.login_failed", data.email.lower())
        await db.commit()
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong email or password")
    await _issue(db, response, user)
    await audit(db, request, user, "auth.login", f"user:{user.id}")
    await db.commit()
    return user_out(await _load_user(db, user.id), include_email=True)


@router.post("/refresh", status_code=204)
async def refresh(request: Request, response: Response, db: DB):
    """Rotate the refresh token. Re-use of a revoked token revokes the whole family (theft detection)."""
    raw = request.cookies.get(REFRESH_COOKIE)
    if not raw:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "No session")
    token = await db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw)))
    if token is None or token.expires_at < datetime.now(UTC):
        clear_auth_cookies(response)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expired")
    if token.revoked:
        await db.execute(update(RefreshToken).where(RefreshToken.family == token.family).values(revoked=True))
        await audit(db, request, None, "auth.refresh_reuse", f"user:{token.user_id}")
        await db.commit()
        clear_auth_cookies(response)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session revoked")
    user = await db.get(User, token.user_id)
    if not user or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Account disabled")
    token.revoked = True
    await _issue(db, response, user, family=token.family)
    await db.commit()
    return None


@router.post("/logout", status_code=204)
async def logout(request: Request, response: Response, db: DB):
    raw = request.cookies.get(REFRESH_COOKIE)
    if raw:
        token = await db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw)))
        if token:
            await db.execute(update(RefreshToken).where(RefreshToken.family == token.family).values(revoked=True))
            await db.commit()
    clear_auth_cookies(response)
    return None


@router.get("/me", response_model=UserOut)
async def me(user: CurrentUser, db: DB):
    return user_out(await _load_user(db, user.id), include_email=True)


@router.patch("/me", response_model=UserOut)
async def update_me(data: ProfileUpdate, user: CurrentUser, db: DB):
    fields = data.model_dump(exclude_unset=True)
    fips = fields.pop("county_fips", None)
    if "expertise" in fields:
        fields["expertise"] = [e.strip()[:60] for e in fields["expertise"] if e.strip()]
    for k, v in fields.items():
        setattr(user, k, v)
    if fips:
        county = await db.scalar(select(County).where(County.fips == fips))
        if county is None:
            raise HTTPException(400, "Unknown county")
        user.county_id, user.state_id = county.id, county.state_id
    await db.commit()
    return user_out(await _load_user(db, user.id), include_email=True)
