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
async def create_comment(post_id: int, data: CommentCreate, request: Request, db: DB, user: CurrentUser):
    post = await db.get(Post, post_id)
    if not post or post.is_deleted:
        raise HTTPException(404, "Post not found")
    parent = None
    if data.parent_id:
        parent = await db.get(Comment, data.parent_id)
        if not parent or parent.post_id != post_id:
            raise HTTPException(400, "Bad parent comment")
    comment = Comment(
        post_id=post_id,
        author_id=user.id,
        parent_id=parent.id if parent else None,
        depth=min(parent.depth + 1, MAX_DEPTH) if parent else 0,
        body=data.body.strip(),
        score=1,
    )
    db.add(comment)
    await db.flush()
    segment = f"{comment.id:08d}"
    comment.path = f"{parent.path}.{segment}" if parent else segment
    db.add(Vote(user_id=user.id, comment_id=comment.id, value=1))
    post.comment_count += 1
    await audit(db, request, user, "comment.create", f"comment:{comment.id}", post_id=post_id)
    await db.commit()
    comment = await db.scalar(select(Comment).where(Comment.id == comment.id).options(selectinload(Comment.author)))
    return (await comments_out(db, [comment], user))[0]


@router.delete("/comments/{comment_id}", status_code=204)
async def delete_comment(comment_id: int, request: Request, db: DB, user: CurrentUser):
    comment = await db.get(Comment, comment_id)
    if not comment or comment.is_deleted:
        raise HTTPException(404, "Comment not found")
    if comment.author_id != user.id:
        post = await db.get(Post, comment.post_id)
        community = await db.get(Community, post.community_id)
        if not await can_manage_community(db, user, community):
            raise HTTPException(403, "Not allowed")
    comment.is_deleted = True
    await audit(db, request, user, "comment.delete", f"comment:{comment.id}")
    await db.commit()
