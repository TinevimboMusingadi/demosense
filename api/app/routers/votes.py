from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from app.deps import DB, CurrentUser
from app.models import Comment, Post, User, Vote
from app.ranking import hot
from app.schemas import VoteIn, VoteOut

router = APIRouter(prefix="/votes", tags=["votes"])


@router.post("", response_model=VoteOut)
async def vote(data: VoteIn, db: DB, user: CurrentUser):
    if (data.post_id is None) == (data.comment_id is None):
        raise HTTPException(400, "Vote on exactly one of post_id or comment_id")

    if data.post_id is not None:
        target = await db.get(Post, data.post_id, with_for_update=True)
        cond = (Vote.user_id == user.id, Vote.post_id == data.post_id)
    else:
        target = await db.get(Comment, data.comment_id, with_for_update=True)
        cond = (Vote.user_id == user.id, Vote.comment_id == data.comment_id)
    if target is None or target.is_deleted:
        raise HTTPException(404, "Not found")

    existing = await db.scalar(select(Vote).where(*cond))
    old = existing.value if existing else 0
    new = data.value
    if old == new:
        return VoteOut(score=target.score, my_vote=new)

    if new == 0:
        await db.delete(existing)
    elif existing:
        existing.value = new
    else:
        values = {"user_id": user.id, "value": new, "post_id": data.post_id, "comment_id": data.comment_id}
        constraint = "uq_vote_post" if data.post_id is not None else "uq_vote_comment"
        await db.execute(
            insert(Vote).values(**values).on_conflict_do_update(constraint=constraint, set_={"value": new})
        )

    delta = new - old
    target.score += delta
    if isinstance(target, Post):
        target.upvotes += (new == 1) - (old == 1)
        target.downvotes += (new == -1) - (old == -1)
        target.hot_rank = hot(target.score, target.created_at)
    if target.author_id != user.id:
        author = await db.get(User, target.author_id)
        if author:
            author.karma += delta
    await db.commit()
    return VoteOut(score=target.score, my_vote=new)
