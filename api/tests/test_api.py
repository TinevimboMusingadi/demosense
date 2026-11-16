from datetime import UTC, date, datetime, timedelta

from app.ranking import hot
from app.services.keywords import keyword_index
from tests.conftest import login


def condition(community, title="Clinic closing in Huron", severity="high", **extra):
    return {
        "community_slug": community,
        "type": "CONDITION_REPORT",
        "title": title,
        "body": "The only clinic in town is closing next month.",
        "issue_tags": ["Health care"],
        "structured": {"severity": severity, "location": "Huron", **extra},
    }


# ------------------------------------------------------------------ auth


async def test_register_login_refresh_logout(client, world):
    r = await client.post("/auth/register", json={"email": "New@Test.org", "name": "New Person",
                                                  "password": "longenough", "county_fips": "06019"})
    assert r.status_code == 201
    assert r.json()["email"] == "new@test.org"
    assert r.json()["county"]["name"] == "Fresno"
    assert (await client.get("/auth/me")).status_code == 200

    old_refresh = client.cookies.get("ds_refresh")
    assert (await client.post("/auth/refresh")).status_code == 204
    assert client.cookies.get("ds_refresh") != old_refresh

    # Re-using the rotated-out token revokes the whole session family.
    client.cookies.set("ds_refresh", old_refresh)
    assert (await client.post("/auth/refresh")).status_code == 401

    await client.post("/auth/logout")
    client.cookies.clear()
    assert (await client.get("/auth/me")).status_code == 401


async def test_duplicate_and_bad_login(client, world):
    assert (await client.post("/auth/register", json={"email": "member@test.org", "name": "X Y",
                                                      "password": "longenough"})).status_code == 409
    assert (await client.post("/auth/login", json={"email": "member@test.org", "password": "nope"})).status_code == 401


# ------------------------------------------------------------------ posts, feed, votes


async def test_create_post_validates_structured_fields(client, world):
    await login(client, "member")
    bad = condition(world["club"])
    bad["structured"]["severity"] = "apocalyptic"
    assert (await client.post("/posts", json=bad)).status_code == 422

    r = await client.post("/posts", json=condition(world["club"]))
    assert r.status_code == 201, r.text
    post = r.json()
    assert post["score"] == 1 and post["my_vote"] == 1
    assert post["county"]["fips"] == "06019"  # inherited from the club


async def test_feed_rolls_up_to_parent_communities_and_filters(client, world):
    await login(client, "member")
    await client.post("/posts", json=condition(world["club"]))
    road = condition(world["kern_club"], title="Road washed out near Taft", severity="medium")
    road["body"] = "Storm damage closed the county road."
    await client.post("/posts", json=road)

    state = (await client.get("/posts", params={"community": "california"})).json()["items"]
    county = (await client.get("/posts", params={"community": "fresno-county"})).json()["items"]
    assert len(state) == 2 and len(county) == 1
    assert len((await client.get("/posts", params={"county": "06029"})).json()["items"]) == 1
    assert len((await client.get("/posts", params={"severity": "high"})).json()["items"]) == 1
    found = (await client.get("/posts", params={"q": "clinic"})).json()["items"]
    assert [p["title"] for p in found] == ["Clinic closing in Huron"]


async def test_voting_updates_score_and_is_idempotent(client, world):
    await login(client, "member")
    pid = (await client.post("/posts", json=condition(world["club"]))).json()["id"]
    client.cookies.clear()
    await login(client, "officer")
    assert (await client.post("/votes", json={"post_id": pid, "value": 1})).json() == {"score": 2, "my_vote": 1}
    assert (await client.post("/votes", json={"post_id": pid, "value": 1})).json()["score"] == 2
    assert (await client.post("/votes", json={"post_id": pid, "value": -1})).json()["score"] == 0
    assert (await client.post("/votes", json={"post_id": pid, "value": 0})).json()["score"] == 1


async def test_threaded_comments(client, world):
    await login(client, "member")
    pid = (await client.post("/posts", json=condition(world["club"]))).json()["id"]
    top = (await client.post(f"/posts/{pid}/comments", json={"body": "Same here"})).json()
    reply = (await client.post(f"/posts/{pid}/comments", json={"body": "Agreed", "parent_id": top["id"]})).json()
    assert reply["depth"] == 1
    tree = (await client.get(f"/posts/{pid}/comments")).json()
    assert [c["id"] for c in tree] == [top["id"], reply["id"]]
    assert (await client.get(f"/posts/{pid}")).json()["comment_count"] == 2


# ------------------------------------------------------------------ permissions


async def test_role_gates(client, world):
    await login(client, "member")
    rfi = {"community_slug": world["state"], "type": "RFI", "title": "Need stories about tariffs",
           "structured": {"requested_by": "Rep's office"}}
    assert (await client.post("/posts", json=rfi)).status_code == 403
    health = {"community_slug": world["club"], "type": "CLUB_HEALTH", "title": "October report",
              "structured": {"month": "2026-10-01", "membership": 40, "attendance": 12, "officers_filled": 5}}
    assert (await client.post("/posts", json=health)).status_code == 403

    client.cookies.clear()
    await login(client, "officer")  # MEMBER globally but officer of this club
    assert (await client.post("/posts", json=health)).status_code == 201
    rows = (await client.get("/club-health", params={"community": world["club"]})).json()
    assert rows[0]["latest"]["membership"] == 40

    client.cookies.clear()
    await login(client, "county")
    r = await client.post("/posts", json=rfi)
    assert r.status_code == 201 and r.json()["status"] == "OPEN"


async def test_alert_ack_is_region_scoped(client, world):
    await login(client, "member")
    await client.post("/posts", json=condition(world["club"], severity="critical"))
    client.cookies.clear()
    await login(client, "kerncounty")
    alert = (await client.get("/dashboard/alerts", params={"state": "CA"})).json()[0]
    assert alert["kind"] == "severity"
    assert (await client.post(f"/dashboard/alerts/{alert['id']}/ack")).status_code == 403
    client.cookies.clear()
    await login(client, "county")
    assert (await client.post(f"/dashboard/alerts/{alert['id']}/ack")).status_code == 204


# ------------------------------------------------------------------ surveys


async def test_survey_flow_and_rollup(client, world):
    await login(client, "county")
    survey = {
        "community_slug": world["county"], "type": "SURVEY", "title": "Top issue survey",
        "structured": {"questions": [
            {"kind": "single", "prompt": "Biggest issue?", "options": ["Housing", "Jobs"]},
            {"kind": "scale", "prompt": "How heard do you feel?"},
            {"kind": "text", "prompt": "Anything else?"},
        ]},
    }
    post = (await client.post("/posts", json=survey)).json()
    sid = post["survey_id"]
    detail = (await client.get(f"/surveys/{sid}")).json()
    q1, q2, q3 = (q["id"] for q in detail["questions"])

    client.cookies.clear()
    await login(client, "member")
    assert (await client.get(f"/surveys/{sid}")).json()["results"] is None  # hidden until you answer
    bad = await client.post(f"/surveys/{sid}/responses", json={"answers": {str(q1): "Pizza"}})
    assert bad.status_code == 422
    r = await client.post(f"/surveys/{sid}/responses",
                          json={"answers": {str(q1): "Housing", str(q2): 2, str(q3): "Rents"}})
    assert r.status_code == 201
    res = r.json()["results"]
    assert res[0]["counts"] == {"Housing": 1}
    assert res[0]["by_county"] == {"Fresno": {"Housing": 1}}
    assert res[1]["average"] == 2.0
    assert (await client.post(f"/surveys/{sid}/responses", json={"answers": {str(q1): "Jobs"}})).status_code == 409


# ------------------------------------------------------------------ dashboard & summaries


async def test_dashboard_numbers(client, world):
    await login(client, "member")
    await client.post("/posts", json=condition(world["club"]))
    kpis = {k["key"]: k for k in (await client.get("/dashboard/kpis")).json()}
    assert kpis["conditions"]["value"] == 1
    counties = {c["fips"]: c for c in (await client.get("/dashboard/counties")).json()}
    assert counties["06019"]["high_severity"] == 1 and counties["06029"]["posts"] == 0
    trends = (await client.get("/dashboard/trends", params={"weeks": 2})).json()
    assert sum(p["counts"]["Health care"] for p in trends) == 1


async def test_summary_fallback_without_ai_key(client, world):
    await login(client, "state")
    await client.post("/posts", json=condition(world["club"], severity="critical"))
    r = await client.post("/summaries", json={"scope": "state:CA", "days": 7})
    assert r.status_code == 202
    s = (await client.get(f"/summaries/{r.json()['id']}")).json()
    assert s["status"] == "done"
    assert s["model"] == "statistics"
    assert "Bottom line" in s["summary"] and s["post_count"] == 1


async def test_anonymous_story_hides_author(client, world):
    await login(client, "member")
    story = {"community_slug": world["club"], "type": "IMPACT_STORY", "title": "Insurer denied my claim",
             "anonymous": True, "structured": {"impacted_by": "insurer"}}
    pid = (await client.post("/posts", json=story)).json()["id"]
    assert (await client.get(f"/posts/{pid}")).json()["author"] is not None  # author sees themself
    client.cookies.clear()
    assert (await client.get(f"/posts/{pid}")).json()["author"] is None


# ------------------------------------------------------------------ pure functions


def test_hot_rank_prefers_newer_and_higher_scored():
    now = datetime.now(UTC)
    assert hot(10, now) > hot(10, now - timedelta(days=1))
    assert hot(100, now) > hot(10, now)
    assert hot(-5, now) < hot(0, now)


def test_keyword_index():
    docs = ["clinic closing in huron", "the clinic closing hurts seniors", "rent is rising", "clinic hours cut"]
    terms = [k["term"] for k in keyword_index(docs)]
    assert "clinic closing" in terms


def test_club_health_classification():
    from app.models import ClubHealthReport
    from app.routers.club_health import classify

    today = date(2026, 11, 15)
    good = ClubHealthReport(month=date(2026, 10, 1), membership=50, attendance=20, officers_filled=5,
                            officers_total=5, meetings_held=1)
    assert classify(good, None, today) == "healthy"
    bad = ClubHealthReport(month=date(2026, 10, 1), membership=30, attendance=3, officers_filled=2,
                           officers_total=5, meetings_held=0)
    assert classify(bad, good, today) == "at_risk"
    assert classify(good, None, date(2027, 3, 1)) == "no_report"
