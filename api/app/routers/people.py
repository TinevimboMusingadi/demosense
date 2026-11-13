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
async def directory(db: DB, viewer: CurrentUser, q: str | None = None, skill: str | None = None,
                    county: str | None = None, availability: str | None = None, limit: int = 60,
                    offset: int = 0):
    stmt = select(User).where(User.is_active.is_(True), func.cardinality(User.expertise) > 0).options(*LOAD)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(User.name.ilike(like), User.bio.ilike(like), User.title.ilike(like),
                              func.array_to_string(User.expertise, " ").ilike(like)))
    if skill:
        stmt = stmt.where(User.expertise.any(skill))
    if county:
        stmt = stmt.join(County, County.id == User.county_id).where(County.fips == county)
    if availability:
        stmt = stmt.where(User.availability.in_([availability, "both"]))
    rows = (await db.scalars(stmt.order_by(User.karma.desc(), User.name).offset(offset).limit(min(limit, 100)))).all()
    return [user_out(u) for u in rows]


@router.get("/directory/skills")
