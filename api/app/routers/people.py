"""Member expertise directory and public profiles."""

from fastapi import APIRouter, HTTPException
from sqlalchemy import any_, func, literal, or_, select
from sqlalchemy.orm import selectinload

from app.deps import DB, CurrentUser
from app.models import County, User
from app.schemas import UserOut
from app.serializers import user_out

router = APIRouter(tags=["people"])

LOAD = (selectinload(User.county), selectinload(User.home_community))


@router.get("/directory", response_model=list[UserOut])
async def directory(db: DB, viewer: CurrentUser, q: str | None = None, skill: str | None = None,
                    county: str | None = None, availability: str | None = None, limit: int = 60,
                    offset: int = 0):
    stmt = select(User).where(User.is_active.is_(True), func.cardinality(User.expertise) > 0).options(*LOAD)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(User.name.ilike(like), User.bio.ilike(like), User.title.ilike(like),
                              func.array_to_string(User.expertise, " ").ilike(like)))
    if skill:
        stmt = stmt.where(literal(skill) == any_(User.expertise))
    if county:
        stmt = stmt.join(County, County.id == User.county_id).where(County.fips == county)
    if availability:
        stmt = stmt.where(User.availability.in_([availability, "both"]))
    rows = (await db.scalars(stmt.order_by(User.karma.desc(), User.name).offset(offset).limit(min(limit, 100)))).all()
    return [user_out(u) for u in rows]


@router.get("/directory/skills")
async def skills(db: DB, viewer: CurrentUser) -> list[dict]:
    skill = func.unnest(User.expertise).label("skill")
    sub = select(skill).subquery()
    rows = (await db.execute(select(sub.c.skill, func.count()).group_by(sub.c.skill)
                             .order_by(func.count().desc()).limit(40))).all()
    return [{"skill": s, "count": n} for s, n in rows]


@router.get("/users/{user_id}", response_model=UserOut)
async def profile(user_id: int, db: DB):
    u = await db.scalar(select(User).where(User.id == user_id).options(*LOAD))
    if not u or not u.is_active:
        raise HTTPException(404, "User not found")
    return user_out(u)
