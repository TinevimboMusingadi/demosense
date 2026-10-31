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


