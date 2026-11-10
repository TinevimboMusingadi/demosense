from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.deps import DB, CurrentUser, OptionalUser, audit, can_manage_community
from app.models import Comment, Community, Post, Vote
from app.schemas import CommentCreate, CommentOut
from app.serializers import comments_out

router = APIRouter(tags=["comments"])

MAX_DEPTH = 8


@router.get("/posts/{post_id}/comments", response_model=list[CommentOut])
