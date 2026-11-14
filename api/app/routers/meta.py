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
async def presign_upload(data: UploadIn, user: CurrentUser):
    if not (settings.s3_bucket and settings.s3_endpoint_url):
        raise HTTPException(501, "File uploads aren't configured yet — paste a link instead.")
    safe = re.sub(r"[^a-zA-Z0-9._-]", "_", data.filename)[-80:]
    key = f"uploads/{user.id}/{secrets.token_hex(8)}-{safe}"
    s3 = boto3.client(
        "s3", endpoint_url=settings.s3_endpoint_url, aws_access_key_id=settings.s3_access_key_id,
        aws_secret_access_key=settings.s3_secret_access_key, region_name="auto",
    )
    url = s3.generate_presigned_url(
        "put_object", Params={"Bucket": settings.s3_bucket, "Key": key, "ContentType": data.content_type},
        ExpiresIn=600,
    )
    base = (settings.s3_public_base_url or "").rstrip("/")
    return UploadOut(upload_url=url, public_url=f"{base}/{key}")
