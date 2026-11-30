"""Coverage for communities, calendar, help center, directory, moderation, alerts and summaries."""

from datetime import UTC, date, datetime, timedelta

from sqlalchemy import select

from app.db import SessionLocal
from app.models import ClubHealthReport, Community, County, Post, User
from app.services import alerts
from tests.conftest import login
from tests.test_api import condition


async def as_user(client, who):
    client.cookies.clear()
    return await login(client, who)


# ------------------------------------------------------------------ communities


async def test_join_and_leave_updates_member_count(client, world):
    await login(client, "member")
    before = (await client.get(f"/communities/{world['club']}")).json()
    assert before["is_member"] is False
    assert (await client.post(f"/communities/{world['club']}/join")).status_code == 204
    assert (await client.post(f"/communities/{world['club']}/join")).status_code == 204  # idempotent
    after = (await client.get(f"/communities/{world['club']}")).json()
    assert after["is_member"] is True and after["member_count"] == before["member_count"] + 1
    mine = [c["slug"] for c in (await client.get("/communities/mine")).json()]
    assert world["club"] in mine
    await client.post(f"/communities/{world['club']}/leave")
    assert (await client.get(f"/communities/{world['club']}")).json()["member_count"] == before["member_count"]


async def test_community_detail_lists_children_and_unknown_is_404(client, world):
    state = (await client.get("/communities/california")).json()
    assert {c["slug"] for c in state["children"]} == {"fresno-county", "kern-club"}
    assert (await client.get("/communities/nope")).status_code == 404
    assert (await client.get("/posts", params={"community": "nope"})).status_code == 404


async def test_can_manage_flag_respects_region(client, world):
    await login(client, "county")  # Fresno county leader
    assert (await client.get(f"/communities/{world['club']}")).json()["can_manage"] is True
    assert (await client.get(f"/communities/{world['kern_club']}")).json()["can_manage"] is False


# ------------------------------------------------------------------ calendar


async def test_events_need_manage_rights_and_roll_up(client, world):
    event = {"community_slug": world["club"], "title": "Saturday canvass", "kind": "canvass",
             "starts_at": (datetime.now(UTC) + timedelta(days=3)).isoformat()}
    await login(client, "member")
    assert (await client.post("/events", json=event)).status_code == 403
    await as_user(client, "officer")
    r = await client.post("/events", json=event)
    assert r.status_code == 201 and r.json()["community"]["slug"] == world["club"]
    # The county calendar includes its clubs' events.
    county = (await client.get("/events", params={"community": world["county"]})).json()
    assert [e["title"] for e in county] == ["Saturday canvass"]
    assert (await client.get("/events", params={"kind": "townhall"})).json() == []


# ------------------------------------------------------------------ help center


async def test_help_tickets_are_private_until_staff_resolve(client, world):
    await login(client, "member")
    t = (await client.post("/help", json={"subject": "Can't log in", "body": "Help please"})).json()
    assert t["status"] == "OPEN"
    assert (await client.patch(f"/help/{t['id']}", json={"status": "RESOLVED"})).status_code == 403

    await as_user(client, "officer")
    assert (await client.get("/help")).json() == []  # only own tickets
    assert (await client.get("/help", params={"all": True})).json() == []  # not staff

    await as_user(client, "state")
    assert len((await client.get("/help", params={"all": True})).json()) == 1
    done = (await client.patch(f"/help/{t['id']}", json={"status": "RESOLVED", "resolution": "Reset sent"})).json()
    assert done["status"] == "RESOLVED" and done["resolution"] == "Reset sent"


# ------------------------------------------------------------------ directory & profiles


async def test_directory_lists_only_people_with_expertise_and_filters(client, world):
    await login(client, "member")
    await client.patch("/auth/me", json={"expertise": ["Spanish", " Canvassing ", ""], "availability": "paid"})
    await as_user(client, "officer")
    await client.patch("/auth/me", json={"expertise": ["Grant writing"], "county_fips": "06029"})

    people = (await client.get("/directory")).json()
    assert {p["name"] for p in people} == {"Member", "Officer"}
    assert all(p["email"] is None for p in people)  # never leak emails
    assert [p["name"] for p in (await client.get("/directory", params={"skill": "Spanish"})).json()] == ["Member"]
    assert [p["name"] for p in (await client.get("/directory", params={"county": "06029"})).json()] == ["Officer"]
    assert [p["name"] for p in (await client.get("/directory", params={"availability": "paid"})).json()] == ["Member"]
    assert [p["name"] for p in (await client.get("/directory", params={"q": "grant"})).json()] == ["Officer"]
    skills = {s["skill"] for s in (await client.get("/directory/skills")).json()}
    assert skills == {"Spanish", "Canvassing", "Grant writing"}


async def test_directory_requires_sign_in_and_bad_county_rejected(client, world):
    assert (await client.get("/directory")).status_code == 401
    await login(client, "member")
    assert (await client.patch("/auth/me", json={"county_fips": "99999"})).status_code == 400


# ------------------------------------------------------------------ moderation


async def test_delete_post_permissions(client, world):
    await login(client, "member")
    pid = (await client.post("/posts", json=condition(world["club"]))).json()["id"]
    await as_user(client, "kern_county".replace("_", ""))  # county leader elsewhere
    assert (await client.delete(f"/posts/{pid}")).status_code == 403
    await as_user(client, "county")  # leader of this post's county
    assert (await client.delete(f"/posts/{pid}")).status_code == 204
    assert (await client.get(f"/posts/{pid}")).status_code == 404
    assert (await client.get("/posts")).json()["items"] == []


async def test_only_author_edits_text_but_leaders_can_close_rfis(client, world):
    await login(client, "county")
    rfi = {"community_slug": world["county"], "type": "RFI", "title": "Tariff stories needed",
           "structured": {"requested_by": "Rep's office"}}
    pid = (await client.post("/posts", json=rfi)).json()["id"]
    await as_user(client, "state")
    assert (await client.patch(f"/posts/{pid}", json={"body": "changed"})).status_code == 403
    assert (await client.patch(f"/posts/{pid}", json={"status": "ANSWERED"})).json()["status"] == "ANSWERED"
    await as_user(client, "member")
    assert (await client.patch(f"/posts/{pid}", json={"status": "OPEN"})).status_code == 403


async def test_deleted_comment_keeps_thread_but_hides_text(client, world):
    await login(client, "member")
    pid = (await client.post("/posts", json=condition(world["club"]))).json()["id"]
    top = (await client.post(f"/posts/{pid}/comments", json={"body": "secret"})).json()
    await client.post(f"/posts/{pid}/comments", json={"body": "reply", "parent_id": top["id"]})
    await as_user(client, "officer")
    assert (await client.delete(f"/comments/{top['id']}")).status_code == 204  # officer of this club
    tree = (await client.get(f"/posts/{pid}/comments")).json()
    assert tree[0]["body"] == "[deleted]" and tree[0]["author"] is None
    assert tree[1]["body"] == "reply"


async def test_comment_parent_must_belong_to_same_post(client, world):
    await login(client, "member")
    a = (await client.post("/posts", json=condition(world["club"]))).json()["id"]
    b = (await client.post("/posts", json=condition(world["club"], title="Another report"))).json()["id"]
    c = (await client.post(f"/posts/{a}/comments", json={"body": "on a"})).json()
    assert (await client.post(f"/posts/{b}/comments", json={"body": "x", "parent_id": c["id"]})).status_code == 400


# ------------------------------------------------------------------ votes & feed


async def test_vote_validation_and_karma(client, world):
    await login(client, "member")
    pid = (await client.post("/posts", json=condition(world["club"]))).json()["id"]
    await as_user(client, "officer")
    assert (await client.post("/votes", json={"value": 1})).status_code == 400
    assert (await client.post("/votes", json={"post_id": pid, "comment_id": 1, "value": 1})).status_code == 400
    assert (await client.post("/votes", json={"post_id": 999, "value": 1})).status_code == 404
    assert (await client.post("/votes", json={"post_id": pid, "value": 5})).status_code == 422
    await client.post("/votes", json={"post_id": pid, "value": 1})
    await as_user(client, "member")
    assert (await client.get("/auth/me")).json()["karma"] == 1
    assert (await client.post("/votes", json={"post_id": pid, "value": 1})).json()["score"] == 2  # own upvote already 1


async def test_feed_paginates_with_cursor(client, world):
    await login(client, "member")
    for i in range(5):
        await client.post("/posts", json=condition(world["club"], title=f"Report number {i}"))
    first = (await client.get("/posts", params={"sort": "new", "limit": 2})).json()
    assert len(first["items"]) == 2 and first["next_cursor"] == "2"
    titles = [p["title"] for p in first["items"]]
    cursor = first["next_cursor"]
    while cursor:
        page = (await client.get("/posts", params={"sort": "new", "limit": 2, "cursor": cursor})).json()
        titles += [p["title"] for p in page["items"]]
        cursor = page["next_cursor"]
    assert titles == [f"Report number {i}" for i in range(4, -1, -1)]


async def test_anonymous_flag_only_applies_to_impact_stories(client, world):
    await login(client, "member")
    p = condition(world["club"])
    p["anonymous"] = True
    post = (await client.post("/posts", json=p)).json()
    assert post["anonymous"] is False


async def test_unknown_issue_tag_rejected(client, world):
    await login(client, "member")
    p = condition(world["club"])
    p["issue_tags"] = ["Aliens"]
    assert (await client.post("/posts", json=p)).status_code == 422


# ------------------------------------------------------------------ surveys


async def test_closed_survey_rejects_answers_and_shows_results(client, world):
    await login(client, "county")
    survey = {"community_slug": world["county"], "type": "SURVEY", "title": "Past survey",
              "structured": {"closes_at": (datetime.now(UTC) - timedelta(days=1)).isoformat(),
                             "questions": [{"kind": "single", "prompt": "Pick one", "options": ["A", "B"]}]}}
    sid = (await client.post("/posts", json=survey)).json()["survey_id"]
    await as_user(client, "member")
    detail = (await client.get(f"/surveys/{sid}")).json()
    assert detail["is_open"] is False and detail["results"] is not None
    qid = detail["questions"][0]["id"]
    assert (await client.post(f"/surveys/{sid}/responses", json={"answers": {str(qid): "A"}})).status_code == 400
    assert [s["id"] for s in (await client.get("/surveys", params={"status": "closed"})).json()] == [sid]
    assert (await client.get("/surveys")).json() == []


# ------------------------------------------------------------------ alerts & summaries


async def _seed_posts(county_fips: str, community_slug: str, n: int, tag: str, days_ago: float):
    async with SessionLocal() as db:
        county = await db.scalar(select(County).where(County.fips == county_fips))
        community = await db.scalar(select(Community).where(Community.slug == community_slug))
        author = await db.scalar(select(User).where(User.email == "member@test.org"))
        for i in range(n):
            db.add(Post(community_id=community.id, author_id=author.id, type="CONDITION_REPORT",
                        title=f"{tag} problem {i}", body="details", issue_tags=[tag], county_id=county.id,
                        structured={"severity": "high"},
                        created_at=datetime.now(UTC) - timedelta(days=days_ago, hours=i)))
        await db.commit()


async def test_volume_spike_alert_is_detected_once(client, world):
    await _seed_posts("06019", world["club"], 5, "Housing", days_ago=1)
    async with SessionLocal() as db:
        assert await alerts.detect_volume_spikes(db) == 1
        await db.commit()
        assert await alerts.detect_volume_spikes(db) == 0  # de-duplicated
    await login(client, "county")
    found = (await client.get("/dashboard/alerts", params={"county": "06019"})).json()
    assert found[0]["kind"] == "volume_spike" and found[0]["issue_tag"] == "Housing"


async def test_steady_volume_does_not_alert(client, world):
    await _seed_posts("06019", world["club"], 4, "Housing", days_ago=1)
    for week in range(1, 5):  # same volume every prior week
        await _seed_posts("06019", world["club"], 4, "Housing", days_ago=7 * week + 1)
    async with SessionLocal() as db:
        assert await alerts.detect_volume_spikes(db) == 0


async def test_club_decline_alert(client, world):
    async with SessionLocal() as db:
        club = await db.scalar(select(Community).where(Community.slug == world["club"]))
        today = date.today().replace(day=1)
        prev = (today - timedelta(days=1)).replace(day=1)
        db.add(ClubHealthReport(community_id=club.id, month=prev, membership=50, attendance=20, officers_filled=5))
        db.add(ClubHealthReport(community_id=club.id, month=today, membership=30, attendance=10, officers_filled=5))
        await db.commit()
        assert await alerts.detect_club_decline(db) == 1


async def test_summaries_for_each_scope_kind(client, world):
    await _seed_posts("06019", world["club"], 3, "Schools", days_ago=1)
    await login(client, "state")
    for scope, count in [("county:06019", 3), ("community:fresno-county", 3), ("tag:Schools", 3),
                         ("tag:Housing", 0), ("state:CA", 3)]:
        s = (await client.post("/summaries", json={"scope": scope, "days": 7})).json()
        s = (await client.get(f"/summaries/{s['id']}")).json()
        assert s["status"] == "done" and s["post_count"] == count, scope
    latest = (await client.get("/summaries/latest", params={"scope": "tag:Schools"})).json()
    assert latest["stats"]["by_tag"] == {"Schools": 3}
    assert (await client.post("/summaries", json={"scope": "planet:Mars", "days": 7})).status_code == 422


async def test_leaderboard_ranks_active_clubs(client, world):
    await _seed_posts("06019", world["club"], 3, "Economy", days_ago=1)
    await _seed_posts("06029", world["kern_club"], 1, "Economy", days_ago=1)
    await login(client, "member")
    board = (await client.get("/dashboard/leaderboard")).json()
    assert [(b["slug"], b["posts"]) for b in board] == [(world["club"], 3), (world["kern_club"], 1)]


# ------------------------------------------------------------------ platform


async def test_refresh_without_cookie_and_health(client, world):
    assert (await client.post("/auth/refresh")).status_code == 401
    assert (await client.get("/health")).json() == {"ok": True}
    meta = (await client.get("/meta")).json()
    assert meta["ai_enabled"] is False and "Housing" in meta["issue_tags"]


async def test_rate_limiter_fails_open_without_redis(client, world, monkeypatch):
    from app import ratelimit

    monkeypatch.setattr(ratelimit.settings, "rate_limit_enabled", True)
    monkeypatch.setattr(ratelimit, "_redis", None)
    for _ in range(3):
        assert (await client.get("/communities")).status_code == 200


async def test_uploads_explain_when_not_configured(client, world):
    await login(client, "member")
    r = await client.post("/uploads", json={"filename": "mailer.png", "content_type": "image/png"})
    assert r.status_code == 501
    bad = await client.post("/uploads", json={"filename": "x.exe", "content_type": "application/x-msdownload"})
    assert bad.status_code == 422


def test_database_url_normalisation_for_hosted_postgres():
    from app.db import normalize_url

    url, args = normalize_url("postgres://u:p@ep-x-pooler.us-east-2.aws.neon.tech/db?sslmode=require&channel_binding=require")
    assert url == "postgresql+asyncpg://u:p@ep-x-pooler.us-east-2.aws.neon.tech/db"
    assert args == {"ssl": "require", "statement_cache_size": 0}
    url, args = normalize_url("postgresql+asyncpg://u:p@localhost/db")
    assert url == "postgresql+asyncpg://u:p@localhost/db" and args == {}
