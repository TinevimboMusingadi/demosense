"""Database models.

Geography is modelled down to the census tract — the base "grid" from the State of the Nation
appendix — so any record can be rolled up to a county, district, state or the nation.
"""

from datetime import date, datetime

from sqlalchemy import (
    ARRAY,
    Boolean,
    Column,
    Computed,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Table,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, TSVECTOR
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


def _now() -> Mapped[datetime]:
    return mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)


# ---------------------------------------------------------------- geography


class State(Base):
    __tablename__ = "states"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(2), unique=True)
    name: Mapped[str] = mapped_column(String(64))
    fips: Mapped[str] = mapped_column(String(2), unique=True)


class County(Base):
    __tablename__ = "counties"
    id: Mapped[int] = mapped_column(primary_key=True)
    state_id: Mapped[int] = mapped_column(ForeignKey("states.id"), index=True)
    fips: Mapped[str] = mapped_column(String(5), unique=True)
    name: Mapped[str] = mapped_column(String(80))
    population: Mapped[int | None] = mapped_column(Integer)
    rural: Mapped[bool] = mapped_column(Boolean, default=False)

    state: Mapped[State] = relationship()


class CensusTract(Base):
    """Census tract (11-digit GEOID). Boundaries are loaded separately (PostGIS) in a later phase."""

    __tablename__ = "census_tracts"
    id: Mapped[int] = mapped_column(primary_key=True)
    geoid: Mapped[str] = mapped_column(String(11), unique=True)
    county_id: Mapped[int] = mapped_column(ForeignKey("counties.id"), index=True)
    population: Mapped[int | None] = mapped_column(Integer)
    median_income: Mapped[int | None] = mapped_column(Integer)


district_counties = Table(
    "district_counties",
    Base.metadata,
    Column("district_id", ForeignKey("districts.id", ondelete="CASCADE"), primary_key=True),
    Column("county_id", ForeignKey("counties.id", ondelete="CASCADE"), primary_key=True),
)

district_tracts = Table(
    "district_tracts",
    Base.metadata,
    Column("district_id", ForeignKey("districts.id", ondelete="CASCADE"), primary_key=True),
    Column("tract_id", ForeignKey("census_tracts.id", ondelete="CASCADE"), primary_key=True),
)


class District(Base):
    __tablename__ = "districts"
    id: Mapped[int] = mapped_column(primary_key=True)
    state_id: Mapped[int] = mapped_column(ForeignKey("states.id"), index=True)
    kind: Mapped[str] = mapped_column(String(8))  # CD (congress), SD (state senate), AD (assembly)
    number: Mapped[int] = mapped_column(Integer)
    name: Mapped[str] = mapped_column(String(80))

    counties: Mapped[list[County]] = relationship(secondary=district_counties)
    __table_args__ = (UniqueConstraint("state_id", "kind", "number"),)


# ---------------------------------------------------------------- people & communities


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(20), default="MEMBER", index=True)
    state_id: Mapped[int | None] = mapped_column(ForeignKey("states.id"))
    county_id: Mapped[int | None] = mapped_column(ForeignKey("counties.id"), index=True)
    home_community_id: Mapped[int | None] = mapped_column(ForeignKey("communities.id"))
    bio: Mapped[str] = mapped_column(Text, default="")
    expertise: Mapped[list[str]] = mapped_column(ARRAY(String(60)), default=list)
    availability: Mapped[str] = mapped_column(String(20), default="volunteer")  # volunteer|paid|both|none
    title: Mapped[str] = mapped_column(String(120), default="")
    avatar_color: Mapped[str] = mapped_column(String(9), default="#0015BC")
    karma: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = _now()

    county: Mapped[County | None] = relationship(foreign_keys=[county_id])
    home_community: Mapped["Community | None"] = relationship(foreign_keys=[home_community_id])

    __table_args__ = (Index("ix_users_expertise", "expertise", postgresql_using="gin"),)


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    family: Mapped[str] = mapped_column(String(32), index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = _now()


class Community(Base):
    __tablename__ = "communities"
    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(64), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    kind: Mapped[str] = mapped_column(String(10), index=True)
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("communities.id"), index=True)
    state_id: Mapped[int | None] = mapped_column(ForeignKey("states.id"))
    county_id: Mapped[int | None] = mapped_column(ForeignKey("counties.id"), index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    color: Mapped[str] = mapped_column(String(9), default="#0015BC")
    member_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = _now()

    parent: Mapped["Community | None"] = relationship(remote_side="Community.id")
    county: Mapped[County | None] = relationship()


class Membership(Base):
    __tablename__ = "memberships"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    community_id: Mapped[int] = mapped_column(
        ForeignKey("communities.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    role: Mapped[str] = mapped_column(String(10), default="member")  # member | officer
    joined_at: Mapped[datetime] = _now()


# ---------------------------------------------------------------- content


class Post(Base):
    __tablename__ = "posts"
    id: Mapped[int] = mapped_column(primary_key=True)
    community_id: Mapped[int] = mapped_column(ForeignKey("communities.id"), index=True)
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    type: Mapped[str] = mapped_column(String(24), index=True)
    title: Mapped[str] = mapped_column(String(300))
    body: Mapped[str] = mapped_column(Text, default="")
    issue_tags: Mapped[list[str]] = mapped_column(ARRAY(String(40)), default=list)
    county_id: Mapped[int | None] = mapped_column(ForeignKey("counties.id"), index=True)
    tract_id: Mapped[int | None] = mapped_column(ForeignKey("census_tracts.id"))
    structured: Mapped[dict] = mapped_column(JSONB, default=dict)
    status: Mapped[str | None] = mapped_column(String(12))
    anonymous: Mapped[bool] = mapped_column(Boolean, default=False)
    upvotes: Mapped[int] = mapped_column(Integer, default=0)
    downvotes: Mapped[int] = mapped_column(Integer, default=0)
    score: Mapped[int] = mapped_column(Integer, default=0)
    hot_rank: Mapped[float] = mapped_column(Float, default=0.0)
    comment_count: Mapped[int] = mapped_column(Integer, default=0)
    is_deleted: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = _now()
    search: Mapped[str] = mapped_column(
        TSVECTOR,
        Computed("to_tsvector('english', coalesce(title, '') || ' ' || coalesce(body, ''))", persisted=True),
    )

    author: Mapped[User] = relationship()
    community: Mapped[Community] = relationship()
    county: Mapped[County | None] = relationship()

    __table_args__ = (
        Index("ix_posts_hot", "hot_rank"),
        Index("ix_posts_created", "created_at"),
        Index("ix_posts_tags", "issue_tags", postgresql_using="gin"),
        Index("ix_posts_structured", "structured", postgresql_using="gin"),
        Index("ix_posts_search", "search", postgresql_using="gin"),
    )


class Comment(Base):
    __tablename__ = "comments"
    id: Mapped[int] = mapped_column(primary_key=True)
    post_id: Mapped[int] = mapped_column(ForeignKey("posts.id", ondelete="CASCADE"), index=True)
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("comments.id", ondelete="CASCADE"))
    path: Mapped[str] = mapped_column(String(255), default="", index=True)  # materialized path "000012.000034"
    depth: Mapped[int] = mapped_column(Integer, default=0)
    body: Mapped[str] = mapped_column(Text)
    score: Mapped[int] = mapped_column(Integer, default=0)
    is_deleted: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = _now()

    author: Mapped[User] = relationship()


class Vote(Base):
    __tablename__ = "votes"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    post_id: Mapped[int | None] = mapped_column(ForeignKey("posts.id", ondelete="CASCADE"), index=True)
    comment_id: Mapped[int | None] = mapped_column(ForeignKey("comments.id", ondelete="CASCADE"), index=True)
    value: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = _now()

    __table_args__ = (
        UniqueConstraint("user_id", "post_id", name="uq_vote_post"),
        UniqueConstraint("user_id", "comment_id", name="uq_vote_comment"),
    )


# ---------------------------------------------------------------- surveys


class Survey(Base):
    __tablename__ = "surveys"
    id: Mapped[int] = mapped_column(primary_key=True)
    post_id: Mapped[int] = mapped_column(ForeignKey("posts.id", ondelete="CASCADE"), unique=True)
    closes_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    response_count: Mapped[int] = mapped_column(Integer, default=0)

    post: Mapped[Post] = relationship()
    questions: Mapped[list["SurveyQuestion"]] = relationship(
        order_by="SurveyQuestion.position", cascade="all, delete-orphan"
    )


class SurveyQuestion(Base):
    __tablename__ = "survey_questions"
    id: Mapped[int] = mapped_column(primary_key=True)
    survey_id: Mapped[int] = mapped_column(ForeignKey("surveys.id", ondelete="CASCADE"), index=True)
    position: Mapped[int] = mapped_column(Integer)
    kind: Mapped[str] = mapped_column(String(10))  # single | multi | scale | text
    prompt: Mapped[str] = mapped_column(String(500))
    options: Mapped[list[str]] = mapped_column(ARRAY(String(200)), default=list)


class SurveyResponse(Base):
    __tablename__ = "survey_responses"
    id: Mapped[int] = mapped_column(primary_key=True)
    survey_id: Mapped[int] = mapped_column(ForeignKey("surveys.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    county_id: Mapped[int | None] = mapped_column(ForeignKey("counties.id"))
    answers: Mapped[dict] = mapped_column(JSONB)  # {question_id: value | [values]}
    created_at: Mapped[datetime] = _now()

    __table_args__ = (UniqueConstraint("survey_id", "user_id"),)


# ---------------------------------------------------------------- club operations


class ClubHealthReport(Base):
    __tablename__ = "club_health_reports"
    id: Mapped[int] = mapped_column(primary_key=True)
    community_id: Mapped[int] = mapped_column(ForeignKey("communities.id", ondelete="CASCADE"), index=True)
    month: Mapped[date] = mapped_column(Date)
    membership: Mapped[int] = mapped_column(Integer)
    new_members: Mapped[int] = mapped_column(Integer, default=0)
    attendance: Mapped[int] = mapped_column(Integer)
    meetings_held: Mapped[int] = mapped_column(Integer, default=1)
    officers_filled: Mapped[int] = mapped_column(Integer)
    officers_total: Mapped[int] = mapped_column(Integer, default=5)
    funds_raised: Mapped[int] = mapped_column(Integer, default=0)
    volunteer_hours: Mapped[int] = mapped_column(Integer, default=0)
    notes: Mapped[str] = mapped_column(Text, default="")
    submitted_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = _now()

    community: Mapped[Community] = relationship()
    __table_args__ = (UniqueConstraint("community_id", "month"),)


class Event(Base):
    __tablename__ = "events"
    id: Mapped[int] = mapped_column(primary_key=True)
    community_id: Mapped[int] = mapped_column(ForeignKey("communities.id", ondelete="CASCADE"), index=True)
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text, default="")
    kind: Mapped[str] = mapped_column(String(20), default="meeting")  # meeting|canvass|phonebank|fundraiser|townhall|training
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    location: Mapped[str] = mapped_column(String(200), default="")
    is_virtual: Mapped[bool] = mapped_column(Boolean, default=False)
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))

    community: Mapped[Community] = relationship()


# ---------------------------------------------------------------- intelligence


class Alert(Base):
    __tablename__ = "alerts"
    id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[str] = mapped_column(String(30))  # volume_spike | severity | club_decline
    severity: Mapped[str] = mapped_column(String(10))
    title: Mapped[str] = mapped_column(String(300))
    detail: Mapped[str] = mapped_column(Text, default="")
    dedupe_key: Mapped[str] = mapped_column(String(120), unique=True)
    county_id: Mapped[int | None] = mapped_column(ForeignKey("counties.id"), index=True)
    community_id: Mapped[int | None] = mapped_column(ForeignKey("communities.id"))
    post_id: Mapped[int | None] = mapped_column(ForeignKey("posts.id", ondelete="SET NULL"))
    issue_tag: Mapped[str | None] = mapped_column(String(40))
    acknowledged: Mapped[bool] = mapped_column(Boolean, default=False)
    acknowledged_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = _now()

    county: Mapped[County | None] = relationship()


class AiSummary(Base):
    __tablename__ = "ai_summaries"
    id: Mapped[int] = mapped_column(primary_key=True)
    scope: Mapped[str] = mapped_column(String(80), index=True)  # state:CA | county:06037 | community:slug | tag:Housing
    days: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(10), default="pending")  # pending|done|error
    summary: Mapped[str] = mapped_column(Text, default="")
    stats: Mapped[dict] = mapped_column(JSONB, default=dict)
    keywords: Mapped[list] = mapped_column(JSONB, default=list)
    model: Mapped[str] = mapped_column(String(60), default="")
    post_count: Mapped[int] = mapped_column(Integer, default=0)
    requested_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = _now()


class HelpTicket(Base):
    __tablename__ = "help_tickets"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    subject: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(30), default="general")
    status: Mapped[str] = mapped_column(String(12), default="OPEN", index=True)
    assigned_to: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    resolution: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = _now()
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    user: Mapped[User] = relationship(foreign_keys=[user_id])


class AuditLog(Base):
    __tablename__ = "audit_log"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), index=True)
    action: Mapped[str] = mapped_column(String(60), index=True)
    target: Mapped[str] = mapped_column(String(120), default="")
    ip: Mapped[str] = mapped_column(String(64), default="")
    detail: Mapped[dict] = mapped_column(JSONB, default=dict)
    created_at: Mapped[datetime] = _now()
