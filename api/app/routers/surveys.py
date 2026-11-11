from collections import Counter, defaultdict
from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.deps import DB, CurrentUser, OptionalUser, audit
from app.models import County, Post, Survey, SurveyResponse
from app.schemas import QuestionResult, SurveyOut, SurveyQuestionOut, SurveyResponseIn
from app.serializers import POST_LOAD, posts_out

router = APIRouter(prefix="/surveys", tags=["surveys"])


def _is_open(s: Survey) -> bool:
    return s.closes_at is None or s.closes_at > datetime.now(UTC)


async def _results(db: DB, survey: Survey) -> list[QuestionResult]:
    rows = (
        await db.execute(
            select(SurveyResponse.answers, County.name)
            .outerjoin(County, County.id == SurveyResponse.county_id)
            .where(SurveyResponse.survey_id == survey.id)
        )
    ).all()
    results = []
    for q in survey.questions:
        key = str(q.id)
        counts: Counter[str] = Counter()
        by_county: dict[str, Counter[str]] = defaultdict(Counter)
        nums: list[float] = []
        texts: list[str] = []
        for answers, county_name in rows:
            val = answers.get(key)
            if val in (None, "", []):
                continue
            if q.kind == "text":
                texts.append(str(val)[:400])
                continue
            values = val if isinstance(val, list) else [val]
            for v in values:
                counts[str(v)] += 1
                by_county[county_name or "Unknown"][str(v)] += 1
                if q.kind == "scale":
                    try:
                        nums.append(float(v))
                    except ValueError:
                        pass
        results.append(
            QuestionResult(
                question_id=q.id,
                counts=dict(counts),
                average=round(sum(nums) / len(nums), 2) if nums else None,
                text_samples=texts[-20:],
                by_county={c: dict(v) for c, v in by_county.items()},
            )
        )
    return results


async def _load(db: DB, survey_id: int) -> Survey:
    s = await db.scalar(
        select(Survey).where(Survey.id == survey_id)
        .options(selectinload(Survey.questions), selectinload(Survey.post).options(*POST_LOAD))
    )
    if not s or s.post.is_deleted:
        raise HTTPException(404, "Survey not found")
    return s


@router.get("", response_model=list[SurveyOut])
async def list_surveys(db: DB, user: OptionalUser, status: str = "open"):
    stmt = (
        select(Survey).join(Post, Post.id == Survey.post_id).where(Post.is_deleted.is_(False))
        .options(selectinload(Survey.questions), selectinload(Survey.post).options(*POST_LOAD))
        .order_by(Post.created_at.desc()).limit(100)
    )
    surveys = (await db.scalars(stmt)).all()
    if status == "open":
        surveys = [s for s in surveys if _is_open(s)]
    elif status == "closed":
        surveys = [s for s in surveys if not _is_open(s)]
    posts = await posts_out(db, [s.post for s in surveys], user)
    mine: set[int] = set()
    if user and surveys:
        mine = set((await db.scalars(select(SurveyResponse.survey_id).where(
            SurveyResponse.user_id == user.id, SurveyResponse.survey_id.in_([s.id for s in surveys])))).all())
    return [
        SurveyOut(
            id=s.id, post=p, closes_at=s.closes_at, response_count=s.response_count,
            questions=[SurveyQuestionOut.model_validate(q) for q in s.questions],
            my_answers={} if s.id in mine else None, is_open=_is_open(s),
        )
        for s, p in zip(surveys, posts, strict=True)
    ]


@router.get("/{survey_id}", response_model=SurveyOut)
async def get_survey(survey_id: int, db: DB, user: OptionalUser):
    s = await _load(db, survey_id)
    mine = None
    if user:
        r = await db.scalar(select(SurveyResponse).where(SurveyResponse.survey_id == s.id,
                                                         SurveyResponse.user_id == user.id))
        mine = r.answers if r else None
    show_results = mine is not None or not _is_open(s) or (user is not None and s.post.author_id == user.id)
    return SurveyOut(
        id=s.id,
        post=(await posts_out(db, [s.post], user))[0],
        closes_at=s.closes_at,
        response_count=s.response_count,
        questions=[SurveyQuestionOut.model_validate(q) for q in s.questions],
        my_answers=mine,
        results=await _results(db, s) if show_results else None,
        is_open=_is_open(s),
    )


@router.post("/{survey_id}/responses", response_model=SurveyOut, status_code=201)
async def respond(survey_id: int, data: SurveyResponseIn, request: Request, db: DB, user: CurrentUser):
    s = await _load(db, survey_id)
    if not _is_open(s):
        raise HTTPException(400, "This survey is closed")
    if await db.scalar(select(SurveyResponse.id).where(SurveyResponse.survey_id == s.id,
                                                       SurveyResponse.user_id == user.id)):
        raise HTTPException(409, "You already answered this survey")
    clean: dict = {}
    for q in s.questions:
        val = data.answers.get(str(q.id))
        if val in (None, "", []):
            continue
        if q.kind == "single":
            if val not in q.options:
                raise HTTPException(422, f"Invalid choice for: {q.prompt}")
        elif q.kind == "multi":
            if not isinstance(val, list) or any(v not in q.options for v in val):
                raise HTTPException(422, f"Invalid choices for: {q.prompt}")
        elif q.kind == "scale":
            try:
                n = int(val)
            except (TypeError, ValueError) as e:
                raise HTTPException(422, f"Scale answer must be 1–5: {q.prompt}") from e
            if not 1 <= n <= 5:
                raise HTTPException(422, f"Scale answer must be 1–5: {q.prompt}")
            val = n
        else:
            val = str(val)[:4000]
        clean[str(q.id)] = val
    if not clean:
        raise HTTPException(422, "Answer at least one question")
    db.add(SurveyResponse(survey_id=s.id, user_id=user.id, county_id=user.county_id, answers=clean))
    s.response_count += 1
    await audit(db, request, user, "survey.respond", f"survey:{s.id}")
    await db.commit()
    return await get_survey(survey_id, db, user)
