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


