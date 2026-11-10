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


