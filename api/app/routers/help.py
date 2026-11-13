"""Help / call center: members file tickets, staff track them to resolution."""

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.deps import DB, CurrentUser, audit, has_role
from app.enums import Role
from app.models import HelpTicket
from app.schemas import TicketIn, TicketOut, TicketUpdate

router = APIRouter(prefix="/help", tags=["help center"])


@router.post("", response_model=TicketOut, status_code=201)
