from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, HttpUrl, field_validator

from app.enums import ISSUE_TAGS, PostType


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------------------------------------------------------------- auth / users


class RegisterIn(BaseModel):
    email: EmailStr
    name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=200)
    county_fips: str | None = None


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class CountyOut(ORM):
    id: int
    fips: str
    name: str
    population: int | None = None
    rural: bool = False


class UserBrief(ORM):
    id: int
    name: str
    role: str
    title: str = ""
    avatar_color: str
    karma: int = 0


class UserOut(UserBrief):
    email: EmailStr | None = None
    bio: str = ""
    expertise: list[str] = []
    availability: str = "volunteer"
    county: CountyOut | None = None
    home_community_slug: str | None = None
    created_at: datetime


class ProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    title: str | None = Field(default=None, max_length=120)
    bio: str | None = Field(default=None, max_length=4000)
    expertise: list[str] | None = Field(default=None, max_length=20)
    availability: Literal["volunteer", "paid", "both", "none"] | None = None
    county_fips: str | None = None


# ---------------------------------------------------------------- communities


class CommunityOut(ORM):
    id: int
    slug: str
    name: str
    kind: str
    description: str
    color: str
    member_count: int
    parent_slug: str | None = None
    county: CountyOut | None = None


class CommunityDetail(CommunityOut):
    post_count: int = 0
    is_member: bool = False
    can_manage: bool = False
    children: list[CommunityOut] = []


# ---------------------------------------------------------------- posts

Severity = Literal["low", "medium", "high", "critical"]


class ConditionReportFields(BaseModel):
    severity: Severity = "medium"
    affected_people: int | None = Field(default=None, ge=0)
    location: str = Field(default="", max_length=200)
    trend: Literal["improving", "stable", "worsening"] = "stable"


class ImpactStoryFields(BaseModel):
    impacted_by: Literal["employer", "insurer", "medical_provider", "legislation", "agency", "landlord", "other"]
    consent_to_share: bool = False


class PositionPaperFields(BaseModel):
    summary: str = Field(default="", max_length=1000)
    document_url: HttpUrl | None = None
    caucus: str = Field(default="", max_length=120)


class OppositionFields(BaseModel):
    medium: Literal["mail", "tv", "digital", "radio", "text", "in_person", "signage", "other"]
    sponsor: str = Field(default="", max_length=200)
    target_audience: str = Field(default="", max_length=200)
    location: str = Field(default="", max_length=200)
    media_url: HttpUrl | None = None
    voter_suppression: bool = False


class RfiFields(BaseModel):
    requested_by: str = Field(max_length=200)
    due_date: date | None = None


class HowtoFields(BaseModel):
    category: Literal[
        "canvassing", "gotv", "fundraising", "meetings", "resolutions", "digital", "volunteers", "other"
    ]
    video_url: HttpUrl | None = None
    difficulty: Literal["beginner", "intermediate", "advanced"] = "beginner"


class KnowledgeFields(BaseModel):
    town: str = Field(max_length=120)
    topic: Literal["economy", "history", "employers", "landmarks", "culture", "policy_impact"]


class ClubHealthFields(BaseModel):
    month: date
    membership: int = Field(ge=0)
    new_members: int = Field(default=0, ge=0)
    attendance: int = Field(ge=0)
    meetings_held: int = Field(default=1, ge=0)
    officers_filled: int = Field(ge=0)
    officers_total: int = Field(default=5, ge=1)
    funds_raised: int = Field(default=0, ge=0)
    volunteer_hours: int = Field(default=0, ge=0)


class SurveyQuestionIn(BaseModel):
    kind: Literal["single", "multi", "scale", "text"]
    prompt: str = Field(min_length=3, max_length=500)
    options: list[str] = Field(default=[], max_length=12)


class SurveyFields(BaseModel):
    closes_at: datetime | None = None
    questions: list[SurveyQuestionIn] = Field(min_length=1, max_length=25)


STRUCTURED_SCHEMAS: dict[PostType, type[BaseModel] | None] = {
    PostType.CONDITION_REPORT: ConditionReportFields,
    PostType.IMPACT_STORY: ImpactStoryFields,
    PostType.POSITION_PAPER: PositionPaperFields,
    PostType.OPPOSITION: OppositionFields,
    PostType.RFI: RfiFields,
    PostType.HOWTO: HowtoFields,
    PostType.COMMUNITY_KNOWLEDGE: KnowledgeFields,
    PostType.CLUB_HEALTH: ClubHealthFields,
    PostType.SURVEY: SurveyFields,
    PostType.DISCUSSION: None,
}


class PostCreate(BaseModel):
    community_slug: str
    type: PostType
    title: str = Field(min_length=4, max_length=300)
    body: str = Field(default="", max_length=40000)
    issue_tags: list[str] = Field(default=[], max_length=5)
    county_fips: str | None = None
    anonymous: bool = False
    structured: dict[str, Any] = {}

    @field_validator("issue_tags")
    @classmethod
    def known_tags(cls, v: list[str]) -> list[str]:
        bad = [t for t in v if t not in ISSUE_TAGS]
        if bad:
            raise ValueError(f"Unknown issue tags: {bad}")
        return list(dict.fromkeys(v))


class PostUpdate(BaseModel):
    status: Literal["OPEN", "ANSWERED", "CLOSED"] | None = None
    body: str | None = Field(default=None, max_length=40000)


class PostOut(ORM):
    id: int
    type: str
    title: str
    body: str
    issue_tags: list[str]
    structured: dict[str, Any]
    status: str | None
    score: int
    upvotes: int
    downvotes: int
    comment_count: int
    created_at: datetime
    anonymous: bool
    author: UserBrief | None
    community: CommunityOut
    county: CountyOut | None
    my_vote: int = 0
    survey_id: int | None = None


class FeedOut(BaseModel):
    items: list[PostOut]
    next_cursor: str | None


# ---------------------------------------------------------------- comments & votes


class CommentCreate(BaseModel):
    body: str = Field(min_length=1, max_length=10000)
    parent_id: int | None = None


class CommentOut(ORM):
    id: int
    post_id: int
    parent_id: int | None
    depth: int
    body: str
    score: int
    created_at: datetime
    is_deleted: bool
    author: UserBrief | None
    my_vote: int = 0


class VoteIn(BaseModel):
    post_id: int | None = None
    comment_id: int | None = None
    value: Literal[-1, 0, 1]


class VoteOut(BaseModel):
    score: int
    my_vote: int


# ---------------------------------------------------------------- surveys


class SurveyQuestionOut(ORM):
    id: int
    position: int
    kind: str
    prompt: str
    options: list[str]


class QuestionResult(BaseModel):
    question_id: int
    counts: dict[str, int] = {}
    average: float | None = None
    text_samples: list[str] = []
    by_county: dict[str, dict[str, int]] = {}


class SurveyOut(BaseModel):
    id: int
    post: PostOut
    closes_at: datetime | None
    response_count: int
    questions: list[SurveyQuestionOut]
    my_answers: dict[str, Any] | None = None
    results: list[QuestionResult] | None = None
    is_open: bool


class SurveyResponseIn(BaseModel):
    answers: dict[str, Any]


# ---------------------------------------------------------------- club health / events


class ClubHealthIn(ClubHealthFields):
    community_slug: str
    notes: str = Field(default="", max_length=4000)


class ClubHealthOut(ORM):
    id: int
    month: date
    membership: int
    new_members: int
    attendance: int
    meetings_held: int
    officers_filled: int
    officers_total: int
    funds_raised: int
    volunteer_hours: int
    notes: str


class ClubHealthRow(BaseModel):
    community: CommunityOut
    latest: ClubHealthOut | None
    membership_change: int | None
    status: Literal["healthy", "watch", "at_risk", "no_report"]
    history: list[ClubHealthOut] = []


class EventIn(BaseModel):
    community_slug: str
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(default="", max_length=4000)
    kind: Literal["meeting", "canvass", "phonebank", "fundraiser", "townhall", "training"] = "meeting"
    starts_at: datetime
    ends_at: datetime | None = None
    location: str = Field(default="", max_length=200)
    is_virtual: bool = False


class EventOut(ORM):
    id: int
    title: str
    description: str
    kind: str
    starts_at: datetime
    ends_at: datetime | None
    location: str
    is_virtual: bool
    community: CommunityOut


# ---------------------------------------------------------------- dashboard / alerts / AI


class Kpi(BaseModel):
    key: str
    label: str
    value: float
    previous: float | None = None
    unit: str = ""


class CountyStat(BaseModel):
    fips: str
    name: str
    posts: int
    condition_reports: int
    high_severity: int
    opposition: int
    members: int
    top_tag: str | None = None


class TrendPoint(BaseModel):
    week: date
    counts: dict[str, int]


class AlertOut(ORM):
    id: int
    kind: str
    severity: str
    title: str
    detail: str
    issue_tag: str | None
    post_id: int | None
    acknowledged: bool
    created_at: datetime
    county: CountyOut | None


class SummaryRequest(BaseModel):
    scope: str = Field(pattern=r"^(state|county|community|tag):[\w&\- ]+$")
    days: int = Field(default=7, ge=1, le=90)


class SummaryOut(ORM):
    id: int
    scope: str
    days: int
    status: str
    summary: str
    stats: dict[str, Any]
    keywords: list[Any]
    model: str
    post_count: int
    created_at: datetime


# ---------------------------------------------------------------- help


class TicketIn(BaseModel):
    subject: str = Field(min_length=4, max_length=200)
    body: str = Field(min_length=4, max_length=8000)
    category: Literal["general", "account", "technical", "data", "abuse", "feature"] = "general"


class TicketUpdate(BaseModel):
    status: Literal["OPEN", "IN_PROGRESS", "RESOLVED"] | None = None
    resolution: str | None = Field(default=None, max_length=8000)


class TicketOut(ORM):
    id: int
    subject: str
    body: str
    category: str
    status: str
    resolution: str
    created_at: datetime
    updated_at: datetime
    user: UserBrief


class UploadIn(BaseModel):
    filename: str = Field(max_length=200)
    content_type: str = Field(pattern=r"^(image/(png|jpeg|webp|gif)|application/pdf|video/mp4)$")


class UploadOut(BaseModel):
    upload_url: str
    public_url: str
