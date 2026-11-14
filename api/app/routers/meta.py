import re
import secrets

import boto3
from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from app.config import settings
from app.deps import DB, CurrentUser
from app.enums import ISSUE_TAGS, PostType
from app.models import County, District, State
from app.schemas import CountyOut, UploadIn, UploadOut

router = APIRouter(tags=["meta"])


@router.get("/meta")
async def meta() -> dict:
    return {"issue_tags": ISSUE_TAGS, "post_types": [t.value for t in PostType],
            "ai_enabled": bool(settings.anthropic_api_key),
            "uploads_enabled": bool(settings.s3_bucket)}


@router.get("/geo/counties", response_model=list[CountyOut])
async def counties(db: DB, state: str = "CA"):
    return (await db.scalars(select(County).join(State).where(State.code == state.upper())
                             .order_by(County.name))).all()


@router.get("/geo/districts")
async def districts(db: DB, state: str = "CA", kind: str = "CD") -> list[dict]:
    rows = (await db.scalars(select(District).join(State).where(State.code == state.upper(), District.kind == kind)
                             .order_by(District.number))).all()
    return [{"id": d.id, "kind": d.kind, "number": d.number, "name": d.name} for d in rows]


@router.post("/uploads", response_model=UploadOut)
