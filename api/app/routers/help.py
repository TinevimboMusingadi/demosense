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
async def open_ticket(data: TicketIn, request: Request, db: DB, user: CurrentUser):
    t = HelpTicket(user_id=user.id, **data.model_dump())
    db.add(t)
    await db.flush()
    await audit(db, request, user, "help.open", f"ticket:{t.id}")
    await db.commit()
    return await db.scalar(select(HelpTicket).where(HelpTicket.id == t.id).options(selectinload(HelpTicket.user)))


@router.get("", response_model=list[TicketOut])
async def list_tickets(db: DB, user: CurrentUser, status: str | None = None, all: bool = False):
    stmt = select(HelpTicket).options(selectinload(HelpTicket.user)).order_by(HelpTicket.updated_at.desc())
    if not (all and has_role(user, Role.STATE)):
        stmt = stmt.where(HelpTicket.user_id == user.id)
    if status:
        stmt = stmt.where(HelpTicket.status == status)
    return (await db.scalars(stmt.limit(200))).all()


@router.patch("/{ticket_id}", response_model=TicketOut)
async def update_ticket(ticket_id: int, data: TicketUpdate, request: Request, db: DB, user: CurrentUser):
    t = await db.scalar(select(HelpTicket).where(HelpTicket.id == ticket_id).options(selectinload(HelpTicket.user)))
    if not t:
        raise HTTPException(404, "Ticket not found")
    if not has_role(user, Role.STATE):
        raise HTTPException(403, "Help center staff only")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(t, k, v)
    t.assigned_to = t.assigned_to or user.id
    await audit(db, request, user, "help.update", f"ticket:{t.id}", **data.model_dump(exclude_unset=True))
    await db.commit()
    await db.refresh(t)
    return t
