"""Seed a realistic California demo dataset.

    uv run python -m seed.seed            # seed (refuses if data exists)
    uv run python -m seed.seed --reset    # wipe and re-seed

All people, clubs and stories are fictional demo content.
"""

import asyncio
import json
import random
import re
import sys
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

from faker import Faker
from sqlalchemy import func, select, text

from app.db import SessionLocal, engine
from app.models import (
    AiSummary,
    ClubHealthReport,
    Comment,
    Community,
    County,
    District,
    Event,
    HelpTicket,
    Membership,
    Post,
    State,
    Survey,
    SurveyQuestion,
    SurveyResponse,
    User,
    Vote,
)
from app.ranking import hot
from app.security import hash_password
from app.services import ai, alerts
from seed import content as C

rng = random.Random(1947)
fake = Faker("en_US")
Faker.seed(1947)

NOW = datetime.now(UTC)
COLORS = ["#0015BC", "#D22030", "#0A1A4F", "#4D8DFF", "#8B1E3F", "#3A57E8", "#B22234", "#1F3A93"]
DEMO_PASSWORD = "demosense"
BIOS = [
    "Lifelong Democrat. I volunteer most weekends and love knocking doors.",
    "Union member for 20 years. Happy to help with labor and workplace issues.",
    "Parent of two, PTA volunteer, worried about class sizes and school funding.",
    "Retired and finally have time to organize. Ask me about phone banking.",
    "Small business owner on Main Street. I care about keeping our town alive.",
    "Nurse at the county hospital. Health care access is my top issue.",
    "Grew up here, moved away, came back. Want the next generation to have a reason to stay.",
    "Veteran. I help other vets navigate the VA and get registered to vote.",
    "Bilingual volunteer — I translate materials and help with Spanish-language outreach.",
    "Student organizer working on voter registration on campus.",
]


def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def past(max_days: int = 90, skew: float = 1.7) -> datetime:
    return NOW - timedelta(days=max_days * rng.random() ** skew, minutes=rng.randint(0, 1400))


async def reset() -> None:
    async with engine.begin() as conn:
        tables = ", ".join(
            [
                "audit_log", "ai_summaries", "alerts", "help_tickets", "events", "club_health_reports",
                "survey_responses", "survey_questions", "surveys", "votes", "comments", "posts", "memberships",
                "refresh_tokens", "users", "communities", "district_tracts", "district_counties", "districts",
                "census_tracts", "counties", "states",
            ]
        )
        await conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))


async def seed() -> None:
    async with SessionLocal() as db:
        if await db.scalar(select(func.count()).select_from(State)):
            print("Database already has data. Run with --reset to wipe and re-seed.")
            return

        # ------------------------------------------------------------ geography
        ca = State(code="CA", name="California", fips="06")
        db.add(ca)
        await db.flush()
        county_rows = json.loads((Path(__file__).parent / "data" / "ca_counties.json").read_text())
        counties: dict[str, County] = {}
        for r in county_rows:
            c = County(state_id=ca.id, fips=r["fips"], name=r["name"], population=r["population"],
                       rural=(r["population"] or 0) < 100_000)
            db.add(c)
            counties[r["fips"]] = c
        await db.flush()

        demo_districts = [
            (1, "Demo District 1 — North State", ["06093", "06089", "06023"]),
            (2, "Demo District 2 — Central Valley", ["06019", "06107", "06029"]),
            (3, "Demo District 3 — Bay Area", ["06075", "06001"]),
            (4, "Demo District 4 — Southern California", ["06037", "06065", "06073"]),
            (5, "Demo District 5 — Capital Region", ["06067"]),
        ]
        for num, name, fips_list in demo_districts:
            db.add(District(state_id=ca.id, kind="CD", number=num, name=name,
                            counties=[counties[f] for f in fips_list]))

        # ------------------------------------------------------------ communities
        state_c = Community(slug="california", name="California Democratic Party", kind="STATE", state_id=ca.id,
                            color="#0015BC",
                            description="Statewide hub: everything filed by California clubs and counties rolls up here.")
        db.add(state_c)
        await db.flush()

        county_cs: dict[str, Community] = {}
        clubs: list[Community] = []
        for fips, club_names in C.FOCUS_COUNTIES.items():
            cty = counties[fips]
            cc = Community(slug=slugify(f"{cty.name} county"), name=f"{cty.name} County Democrats", kind="COUNTY",
                           parent_id=state_c.id, state_id=ca.id, county_id=cty.id, color="#4D8DFF",
                           description=f"County central committee for {cty.name} County. Club reports roll up here.")
            db.add(cc)
            await db.flush()
            county_cs[fips] = cc
            for name in club_names:
                club = Community(slug=slugify(name), name=name, kind="CLUB", parent_id=cc.id, state_id=ca.id,
                                 county_id=cty.id, color=rng.choice(COLORS),
                                 description=f"A Democratic club serving {cty.name} County. Meetings monthly; all welcome.")
                db.add(club)
                clubs.append(club)
        caucuses = []
        for slug, name, desc, color in C.CAUCUSES:
            cau = Community(slug=slug, name=name, kind="CAUCUS", parent_id=state_c.id, state_id=ca.id,
                            description=desc, color=color)
            db.add(cau)
            caucuses.append(cau)
        await db.flush()

        # ------------------------------------------------------------ users
        pw = hash_password(DEMO_PASSWORD)
        users: list[User] = []
        club_members: dict[int, list[User]] = {c.id: [] for c in clubs}

        def add_user(name, email, role, club: Community, title="", expertise=None, officer=False):
            u = User(email=email, name=name, password_hash=pw, role=role, state_id=ca.id, county_id=club.county_id,
                     home_community_id=club.id, title=title or rng.choice(C.TITLES),
                     bio=rng.choice(BIOS),
                     expertise=expertise if expertise is not None else rng.sample(C.EXPERTISE, rng.randint(1, 4)),
                     availability=rng.choice(["volunteer", "volunteer", "paid", "both"]),
                     avatar_color=rng.choice(COLORS), created_at=past(400, 1))
            db.add(u)
            users.append(u)
            club_members[club.id].append(u)
            return u, officer

        by_slug = {c.slug: c for c in clubs}
        demo_specs = [
            ("Dana Whitfield", "demo@demosense.org", "STATE", by_slug["sacramento-metro-dems"], "State party staff", True),
            ("Luis Ortega", "county@demosense.org", "COUNTY", by_slug["fresno-county-young-democrats"], "Fresno County chair", True),
            ("Mei Chen", "officer@demosense.org", "MEMBER", by_slug["oakland-democratic-club"], "Club president", True),
            ("Ray Holloway", "member@demosense.org", "MEMBER", by_slug["redding-democratic-club"], "Retired machinist", False),
        ]
        pending_memberships: list[tuple[User, Community, str]] = []
        for name, email, role, club, title, officer in demo_specs:
            u, _ = add_user(name, email, role, club, title=title)
            pending_memberships.append((u, club, "officer" if officer else "member"))

        for club in clubs:
            for i in range(rng.randint(3, 5)):
                first, last = fake.first_name(), fake.last_name()
                email = f"{first}.{last}.{rng.randint(10, 999)}@example.org".lower()
                officer = i == 0
                u, _ = add_user(f"{first} {last}", email, "CLUB_OFFICER" if officer else "MEMBER", club)
                pending_memberships.append((u, club, "officer" if officer else "member"))
        await db.flush()

        for u, club, role in pending_memberships:
            db.add(Membership(user_id=u.id, community_id=club.id, role=role))
            club.member_count += 1
            county_c = county_cs[next(f for f, cc in county_cs.items() if cc.id == club.parent_id)]
            if rng.random() < 0.5:
                db.add(Membership(user_id=u.id, community_id=county_c.id))
                county_c.member_count += 1
        for u in users:
            if rng.random() < 0.35:
                cau = rng.choice(caucuses)
                db.add(Membership(user_id=u.id, community_id=cau.id))
                cau.member_count += 1
        state_c.member_count = len(users)
        leaders = [u for u in users if u.role in ("STATE", "COUNTY")]

        # ------------------------------------------------------------ posts
        posts: list[Post] = []
        fips_of = {cc.id: f for f, cc in county_cs.items()}

        def club_fips(club: Community) -> str:
            return fips_of[club.parent_id]

        def town(fips: str) -> str:
            return rng.choice(C.TOWNS[fips])

        def make(community: Community, author: User, ptype: str, title: str, body: str, tags: list[str],
                 structured: dict, created: datetime, county_id: int | None = None, **kw) -> Post:
            p = Post(community_id=community.id, author_id=author.id, type=ptype, title=title[:300], body=body,
                     issue_tags=tags, county_id=county_id or community.county_id or author.county_id,
                     structured=structured, created_at=created, **kw)
            db.add(p)
            posts.append(p)
            return p

        for _ in range(70):
            club = rng.choice(clubs)
            fips = club_fips(club)
            title, tag, body, sev = rng.choice(C.CONDITION_REPORTS)
            n = rng.choice([12, 25, 40, 60, 85, 140, 300])
            t = town(fips)
            make(club, rng.choice(club_members[club.id]), "CONDITION_REPORT", title.format(town=t, n=n),
                 body.format(town=t, n=n), [tag],
                 {"severity": sev if rng.random() < 0.7 else rng.choice(["low", "medium", "high"]),
                  "affected_people": n * rng.randint(2, 20), "location": t,
                  "trend": rng.choice(["worsening", "worsening", "stable", "improving"])}, past())

        # A housing spike in Fresno this week (feeds the alert detector).
        fresno_clubs = [c for c in clubs if club_fips(c) == "06019"]
        for _ in range(6):
            club = rng.choice(fresno_clubs)
            t = town("06019")
            make(club, rng.choice(club_members[club.id]), "CONDITION_REPORT",
                 rng.choice([f"Evictions rising in {t}", f"Rent hikes push families out of {t}",
                             f"{t} families living in cars", f"Mobile home park in {t} sold — residents told to leave"]),
                 "Several families in the club told us this week they've received eviction or rent-increase notices. "
                 "Local legal aid has a six-week wait.", ["Housing"],
                 {"severity": "high", "affected_people": rng.randint(40, 300), "location": t, "trend": "worsening"},
                 NOW - timedelta(days=rng.uniform(0.1, 6)))

        for _ in range(22):
            club = rng.choice(clubs)
            title, impacted_by, tag, body = rng.choice(C.IMPACT_STORIES)
            make(club, rng.choice(club_members[club.id]), "IMPACT_STORY", title, body, [tag],
                 {"impacted_by": impacted_by, "consent_to_share": rng.random() < 0.7}, past(),
                 anonymous=rng.random() < 0.35)

        for _ in range(16):
            club = rng.choice(clubs)
            title, medium, sponsor, audience, body, supp = rng.choice(C.OPPOSITION)
            make(club, rng.choice(club_members[club.id]), "OPPOSITION", title, body,
                 ["Voting rights"] if supp else [rng.choice(["Economy", "Other", "Health care"])],
                 {"medium": medium, "sponsor": sponsor, "target_audience": audience, "location": town(club_fips(club)),
                  "voter_suppression": supp}, past(45))

        for title, tag, body in C.POSITION_PAPERS:
            cau = rng.choice(caucuses)
            officer = rng.choice([u for u in users if u.role == "CLUB_OFFICER"])
            make(cau, officer, "POSITION_PAPER", title, body, [tag],
                 {"summary": body.split(".")[0] + ".", "caucus": cau.name}, past(80, 1.2),
                 county_id=officer.county_id)

        for i, (title, by, body, tag) in enumerate(C.RFIS):
            author = leaders[i % len(leaders)]
            make(state_c if i % 2 == 0 else county_cs["06019"], author, "RFI", title, body, [tag],
                 {"requested_by": by, "due_date": (NOW + timedelta(days=rng.randint(5, 30))).date().isoformat()},
                 past(20, 1), county_id=author.county_id, status="ANSWERED" if i == 3 else "OPEN")

        for title, category, body in C.HOWTOS:
            club = rng.choice(clubs)
            make(club, rng.choice(club_members[club.id]), "HOWTO", title, body, [],
                 {"category": category, "difficulty": rng.choice(["beginner", "beginner", "intermediate"])},
                 past(120, 1))

        for _ in range(14):
            club = rng.choice(clubs)
            t = town(club_fips(club))
            title, topic, body = rng.choice(C.KNOWLEDGE)
            make(club, rng.choice(club_members[club.id]), "COMMUNITY_KNOWLEDGE", title.format(town=t),
                 body.format(town=t), ["Local business"] if topic == "employers" else [],
                 {"town": t, "topic": topic}, past(120, 1))

        for _ in range(14):
            club = rng.choice(clubs + caucuses)
            members = club_members.get(club.id) or users
            title, tag, body = rng.choice(C.DISCUSSIONS)
            make(club, rng.choice(members), "DISCUSSION", title, body, [tag], {}, past(40))

        # Surveys
        survey_defs = [
            ("Top issues survey — what matters most in your town?", ["Economy"], [
                ("single", "What is the single biggest issue in your community?",
                 ["Cost of living", "Health care access", "Housing", "Jobs", "Schools", "Water", "Public safety"]),
                ("scale", "How well do you feel the party listens to your area? (1 = not at all, 5 = very well)", []),
                ("multi", "Which of these have gotten worse in the last year?",
                 ["Rent", "Groceries", "Gas", "Doctor visits", "Child care", "Insurance"]),
                ("text", "Anything else leadership should know?", []),
            ]),
            ("Club volunteer capacity check-in", ["Other"], [
                ("single", "How many volunteers can your club field on a weekend?", ["0–5", "6–15", "16–30", "30+"]),
                ("multi", "What do your volunteers need most?",
                 ["Training", "Walk lists", "Literature", "Rides", "Spanish materials", "Food"]),
                ("scale", "How ready is your club for GOTV? (1–5)", []),
            ]),
            ("Rural health care access survey", ["Health care"], [
                ("single", "How far is your nearest emergency room?", ["< 10 miles", "10–25 miles", "25–50 miles", "50+ miles"]),
                ("single", "Have you or your family skipped care due to cost in the last year?", ["Yes", "No", "Not sure"]),
                ("text", "Tell us about your experience getting care.", []),
            ]),
        ]
        survey_objs = []
        for i, (title, tags, qs) in enumerate(survey_defs):
            author = leaders[i % len(leaders)]
            community = state_c if i != 2 else caucuses[3]
            p = make(community, author, "SURVEY", title,
                     "Please take two minutes to answer — results roll up to county and state leadership.", tags,
                     {"closes_at": (NOW + timedelta(days=14 + i * 7)).isoformat()}, past(14, 1),
                     county_id=author.county_id)
            survey_objs.append((p, qs))

        await db.flush()

        for p, qs in survey_objs:
            s = Survey(post_id=p.id, closes_at=NOW + timedelta(days=21))
            db.add(s)
            await db.flush()
            q_objs = []
            for pos, (kind, prompt, opts) in enumerate(qs):
                q = SurveyQuestion(survey_id=s.id, position=pos, kind=kind, prompt=prompt, options=opts)
                db.add(q)
                q_objs.append(q)
            await db.flush()
            rural_bias = {"06019", "06029", "06107", "06093", "06089", "06023", "06065"}
            for u in rng.sample(users, rng.randint(28, 45)):
                ans = {}
                rural = any(cf == c.fips and c.fips in rural_bias for cf, c in counties.items()
                            if c.id == u.county_id)
                for q in q_objs:
                    if q.kind == "single":
                        weights = [1] * len(q.options)
                        if rural and "50+ miles" in q.options:
                            weights = [1, 2, 3, 3]
                        ans[str(q.id)] = rng.choices(q.options, weights=weights)[0]
                    elif q.kind == "multi":
                        ans[str(q.id)] = rng.sample(q.options, rng.randint(1, 3))
                    elif q.kind == "scale":
                        ans[str(q.id)] = rng.choices([1, 2, 3, 4, 5], weights=[3, 4, 3, 2, 1] if rural else [1, 2, 3, 3, 2])[0]
                    elif rng.random() < 0.4:
                        ans[str(q.id)] = rng.choice([
                            "We need more people on the ground in rural areas.",
                            "Please come visit our town — nobody from the party has been here in years.",
                            "The clinic closing is the biggest worry for our seniors.",
                            "Rents are pushing young families out.",
                            "We need Spanish-language materials.",
                            "Thank you for asking!",
                        ])
                db.add(SurveyResponse(survey_id=s.id, user_id=u.id, county_id=u.county_id, answers=ans))
                s.response_count += 1

        # ------------------------------------------------------------ votes & comments
        for p in posts:
            quality = rng.random()
            voters = rng.sample(users, min(len(users), int(3 + quality * rng.randint(5, 45))))
            up = down = 0
            for v in voters:
                if v.id == p.author_id:
                    continue
                val = 1 if rng.random() < 0.55 + quality * 0.4 else -1
                db.add(Vote(user_id=v.id, post_id=p.id, value=val))
                up += val == 1
                down += val == -1
            db.add(Vote(user_id=p.author_id, post_id=p.id, value=1))
            up += 1
            p.upvotes, p.downvotes, p.score = up, down, up - down
            p.hot_rank = hot(p.score, p.created_at)
            author = next(u for u in users if u.id == p.author_id)
            author.karma += p.score - 1

        await db.flush()
        for p in posts:
            n = rng.choices([0, 1, 2, 3, 5, 8], weights=[3, 3, 3, 2, 2, 1])[0]
            top_level: list[Comment] = []
            for _ in range(n):
                parent = rng.choice(top_level) if top_level and rng.random() < 0.35 else None
                created = p.created_at + timedelta(minutes=rng.randint(10, 60 * 48))
                if created > NOW:
                    created = NOW - timedelta(minutes=rng.randint(1, 60))
                c = Comment(post_id=p.id, author_id=rng.choice(users).id, parent_id=parent.id if parent else None,
                            depth=parent.depth + 1 if parent else 0,
                            body=rng.choice(C.REPLIES if parent else C.COMMENTS), score=rng.randint(1, 12),
                            created_at=created)
                db.add(c)
                await db.flush()
                c.path = f"{parent.path}.{c.id:08d}" if parent else f"{c.id:08d}"
                if not parent:
                    top_level.append(c)
            p.comment_count = n

        # ------------------------------------------------------------ club health (6 months)
        first_of_month = date(NOW.year, NOW.month, 1)
        months = []
        d = first_of_month
        for _ in range(6):
            d = (d - timedelta(days=1)).replace(day=1)
            months.append(d)
        months.reverse()
        for club in clubs:
            base = rng.randint(18, 120)
            trend = rng.choice([1.04, 1.02, 1.0, 0.98, 0.93, 0.85])
            skip_recent = rng.random() < 0.1
            officer_ids = [u.id for u in club_members[club.id]]
            for i, m in enumerate(months):
                if skip_recent and i >= 3:
                    break
                members = max(5, int(base * trend ** i + rng.randint(-3, 3)))
                db.add(ClubHealthReport(
                    community_id=club.id, month=m, membership=members, new_members=max(0, rng.randint(-1, 6)),
                    attendance=int(members * rng.uniform(0.15, 0.55)), meetings_held=rng.choice([1, 1, 1, 2, 0]),
                    officers_filled=rng.choice([5, 5, 4, 4, 3, 2]), officers_total=5,
                    funds_raised=rng.choice([0, 150, 300, 500, 850, 1200, 2400]),
                    volunteer_hours=int(members * rng.uniform(0.5, 4)), submitted_by=officer_ids[0],
                    notes="", created_at=datetime.combine(m + timedelta(days=33), datetime.min.time(), UTC),
                ))

        # ------------------------------------------------------------ events
        kinds = [("meeting", "Monthly club meeting"), ("canvass", "Weekend canvass"), ("phonebank", "Phone bank"),
                 ("fundraiser", "Pancake breakfast fundraiser"), ("townhall", "Community town hall"),
                 ("training", "New volunteer training")]
        for _ in range(40):
            club = rng.choice(clubs)
            kind, title = rng.choice(kinds)
            start = (NOW + timedelta(days=rng.randint(-3, 45))).replace(hour=rng.choice([9, 10, 17, 18, 19]),
                                                                       minute=0, second=0, microsecond=0)
            virtual = kind in ("phonebank", "training") and rng.random() < 0.6
            db.add(Event(community_id=club.id, title=f"{title} — {club.name}", kind=kind, starts_at=start,
                         ends_at=start + timedelta(hours=2), is_virtual=virtual,
                         location="Zoom" if virtual else f"{town(club_fips(club))} community center",
                         description="All members and friends welcome."))
        db.add(Event(community_id=state_c.id, title="State Party Executive Board meeting", kind="meeting",
                     starts_at=(NOW + timedelta(days=18)).replace(hour=10, minute=0, second=0, microsecond=0),
                     location="Sacramento Convention Center", description="Open to all delegates."))

        # ------------------------------------------------------------ help tickets
        member = next(u for u in users if u.email == "member@demosense.org")
        for subject, body, cat, status in [
            ("Can't find where to file our monthly club report", "We're new officers. Where's the form?", "general", "RESOLVED"),
            ("Please add our club to DemoSense", "Tehama County Democrats would like a community page.", "account", "OPEN"),
            ("Map shows our county with no data", "We've posted three reports — why is it grey?", "data", "IN_PROGRESS"),
        ]:
            db.add(HelpTicket(user_id=member.id, subject=subject, body=body, category=cat, status=status,
                              resolution="Use 'Create post → Club health' inside your club." if status == "RESOLVED" else ""))

        await db.commit()

        # ------------------------------------------------------------ intelligence
        result = await alerts.run_all(db)
        s = AiSummary(scope="state:CA", days=7, status="pending")
        db.add(s)
        await db.commit()
        await ai.run_summary(db, s.id)

        print(f"Seeded: {len(counties)} counties, {len(clubs)} clubs, {len(caucuses)} caucuses, {len(users)} users, "
              f"{len(posts)} posts, alerts {result}.")
        print(f"Demo logins (password '{DEMO_PASSWORD}'): demo@ (STATE), county@ (COUNTY, Fresno), "
              "officer@ (club officer, Oakland), member@ (member, Redding) — all @demosense.org")


async def main() -> None:
    if "--reset" in sys.argv:
        await reset()
    await seed()
    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
