from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from app.deps import DB, CurrentUser
from app.models import Comment, Post, User, Vote
from app.ranking import hot
from app.schemas import VoteIn, VoteOut

router = APIRouter(prefix="/votes", tags=["votes"])


@router.post("", response_model=VoteOut)
