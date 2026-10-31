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


