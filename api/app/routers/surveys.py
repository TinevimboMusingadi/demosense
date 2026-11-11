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
