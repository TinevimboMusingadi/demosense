import os

os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://demosense:demosense@localhost:5432/demosense_test")
os.environ["RATE_LIMIT_ENABLED"] = "false"
os.environ["REDIS_URL"] = "redis://localhost:6390/0"  # no queue in tests: summaries run inline
os.environ["ANTHROPIC_API_KEY"] = ""

import pytest  # noqa: E402
from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app.db import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Community, County, Membership, State, User  # noqa: E402
from app.security import hash_password  # noqa: E402

PASSWORD = "password123"


@pytest.fixture(scope="session", autouse=True)
async def schema():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()


@pytest.fixture(autouse=True)
async def clean():
    yield
    async with engine.begin() as conn:
        names = ", ".join(t.name for t in Base.metadata.sorted_tables)
        await conn.execute(text(f"TRUNCATE {names} RESTART IDENTITY CASCADE"))


@pytest.fixture
async def world():
    """Minimal geography: one state, two counties, a county community with one club."""
    async with SessionLocal() as db:
        ca = State(code="CA", name="California", fips="06")
        db.add(ca)
        await db.flush()
        fresno = County(state_id=ca.id, fips="06019", name="Fresno", population=1000000)
        kern = County(state_id=ca.id, fips="06029", name="Kern", population=900000)
        db.add_all([fresno, kern])
        await db.flush()
        state_c = Community(slug="california", name="CA Dems", kind="STATE", state_id=ca.id)
        db.add(state_c)
        await db.flush()
        county_c = Community(slug="fresno-county", name="Fresno County Dems", kind="COUNTY", parent_id=state_c.id,
                             state_id=ca.id, county_id=fresno.id)
        db.add(county_c)
        await db.flush()
        club = Community(slug="clovis-club", name="Clovis Club", kind="CLUB", parent_id=county_c.id,
                         state_id=ca.id, county_id=fresno.id)
        kern_club = Community(slug="kern-club", name="Kern Club", kind="CLUB", state_id=ca.id, county_id=kern.id,
                              parent_id=state_c.id)
        db.add_all([club, kern_club])
        await db.flush()

        def user(email, role="MEMBER", county=fresno):
            return User(email=email, name=email.split("@")[0].title(), password_hash=hash_password(PASSWORD),
                        role=role, state_id=ca.id, county_id=county.id, expertise=[])

        users = {
            "member": user("member@test.org"),
            "officer": user("officer@test.org"),
            "county": user("county@test.org", "COUNTY"),
            "kern_county": user("kerncounty@test.org", "COUNTY", kern),
            "state": user("state@test.org", "STATE"),
        }
        db.add_all(users.values())
        await db.flush()
        db.add(Membership(user_id=users["officer"].id, community_id=club.id, role="officer"))
        await db.commit()
        return {"club": club.slug, "kern_club": kern_club.slug, "county": county_c.slug, "state": state_c.slug}


@pytest.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


async def login(client: AsyncClient, who: str) -> AsyncClient:
    r = await client.post("/auth/login", json={"email": f"{who}@test.org", "password": PASSWORD})
    assert r.status_code == 200, r.text
    return client
