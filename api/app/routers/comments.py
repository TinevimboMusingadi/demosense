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
async def list_comments(post_id: int, db: DB, user: OptionalUser):
    rows = (
        await db.scalars(
            select(Comment).where(Comment.post_id == post_id).options(selectinload(Comment.author))
            .order_by(Comment.path)
        )
    ).all()
    return await comments_out(db, rows, user)


@router.post("/posts/{post_id}/comments", response_model=CommentOut, status_code=201)
