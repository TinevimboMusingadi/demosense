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
