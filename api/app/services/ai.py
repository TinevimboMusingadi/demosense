"""AI-assisted summaries ("morning brief").

Gathers posts in a scope/period, computes statistics and a keyword index locally, then — if an
Anthropic API key is configured — asks Claude for a leadership brief. Without a key a structured
brief is generated from the statistics, so the feature always works.
"""

import logging
from collections import Counter
from datetime import UTC, datetime, timedelta

import anthropic
from sqlalchemy import any_, literal, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import settings
from app.enums import PostType
from app.models import AiSummary, Community, County, Post, State
from app.services.keywords import keyword_index

log = logging.getLogger(__name__)

TYPE_LABELS = {
    "CONDITION_REPORT": "condition reports",
    "CLUB_HEALTH": "club health reports",
    "IMPACT_STORY": "impact stories",
    "POSITION_PAPER": "position papers",
    "SURVEY": "surveys",
    "OPPOSITION": "opposition sightings",
    "RFI": "requests for information",
    "HOWTO": "how-to guides",
    "COMMUNITY_KNOWLEDGE": "community knowledge posts",
    "DISCUSSION": "discussions",
}

SYSTEM_PROMPT = """You write the daily situational-awareness brief for Democratic Party leadership \
(state, county and club chairs). The input is a batch of structured reports filed by local clubs and \
members on DemoSense, plus statistics computed from them.

Write for a busy chair who reads this first thing in the morning:
- Start with a 2-3 sentence "Bottom line" of what matters most and where.
- Then "What we're hearing" — the main themes, each with the counties/clubs involved and how many reports.
- Then "Needs attention" — critical or worsening conditions, unanswered requests for information, \
voter-suppression or opposition activity, and clubs in trouble. Cite post IDs like (#123).
- Then "Stories worth amplifying" — one to three impact stories suited to testimony or talking points.
- End with "Suggested next steps" — concrete actions for leadership.

Use markdown headings (##) and short bullet points. Only state facts present in the reports; if \
something is uncertain, say so. Do not invent numbers. Anonymous stories must stay anonymous."""


async def gather(db: AsyncSession, scope: str, days: int) -> tuple[list[Post], str]:
    kind, _, value = scope.partition(":")
    since = datetime.now(UTC) - timedelta(days=days)
    stmt = (
        select(Post)
        .where(Post.is_deleted.is_(False), Post.created_at >= since)
        .options(selectinload(Post.county), selectinload(Post.community))
        .order_by(Post.score.desc())
        .limit(400)
    )
    label = scope
    if kind == "state":
        stmt = stmt.join(County, County.id == Post.county_id).join(State).where(State.code == value.upper())
        label = (await db.scalar(select(State.name).where(State.code == value.upper()))) or value
    elif kind == "county":
        stmt = stmt.join(County, County.id == Post.county_id).where(County.fips == value)
        name = await db.scalar(select(County.name).where(County.fips == value))
        label = f"{name} County" if name else value
    elif kind == "community":
        from app.routers.posts import community_subtree_ids

        c = await db.scalar(select(Community).where(Community.slug == value))
        if c is None:
            return [], value
        stmt = stmt.where(Post.community_id.in_(await community_subtree_ids(db, c.id)))
        label = c.name
    elif kind == "tag":
        stmt = stmt.where(literal(value) == any_(Post.issue_tags))
        label = f"Issue: {value}"
    return list((await db.scalars(stmt)).all()), label


def compute_stats(posts: list[Post]) -> dict:
    by_type = Counter(p.type for p in posts)
    by_tag = Counter(t for p in posts for t in (p.issue_tags or []))
    by_county = Counter(p.county.name for p in posts if p.county)
    severity = Counter(
        p.structured.get("severity") for p in posts if p.type == PostType.CONDITION_REPORT
    )
    open_rfis = [p.id for p in posts if p.type == PostType.RFI and p.status == "OPEN"]
    suppression = [p.id for p in posts if p.type == PostType.OPPOSITION and p.structured.get("voter_suppression")]
    return {
        "total": len(posts),
        "by_type": dict(by_type.most_common()),
        "by_tag": dict(by_tag.most_common()),
        "by_county": dict(by_county.most_common(15)),
        "severity": {k: v for k, v in severity.items() if k},
        "open_rfis": open_rfis,
        "voter_suppression_posts": suppression,
        "critical_posts": [p.id for p in posts if p.structured.get("severity") == "critical"],
    }


def fallback_brief(label: str, days: int, stats: dict, keywords: list[dict], posts: list[Post]) -> str:
    if not posts:
        return f"## Bottom line\nNo reports were filed for {label} in the last {days} days."
    top_tags = ", ".join(f"{t} ({n})" for t, n in list(stats["by_tag"].items())[:4]) or "none"
    top_counties = ", ".join(f"{c} ({n})" for c, n in list(stats["by_county"].items())[:4]) or "none"
    lines = [
        "## Bottom line",
        f"{stats['total']} reports were filed for {label} in the last {days} days. "
        f"Top issues: {top_tags}. Most active counties: {top_counties}.",
        "",
        "## What we're hearing",
    ]
    for t, n in list(stats["by_type"].items())[:6]:
        lines.append(f"- **{n} {TYPE_LABELS.get(t, t.lower())}**")
    if keywords:
        lines.append(f"- Recurring terms: {', '.join(k['term'] for k in keywords[:10])}")
    lines += ["", "## Needs attention"]
    flagged = [p for p in posts if p.structured.get("severity") in ("critical", "high")][:5]
    for p in flagged:
        where = p.county.name if p.county else p.community.name
        lines.append(f"- {p.title} — {where} (#{p.id}, {p.structured.get('severity')})")
    if stats["open_rfis"]:
        lines.append(f"- {len(stats['open_rfis'])} open requests for information: "
                     + ", ".join(f"#{i}" for i in stats["open_rfis"][:6]))
    if stats["voter_suppression_posts"]:
        lines.append("- Possible voter suppression reported: "
                     + ", ".join(f"#{i}" for i in stats["voter_suppression_posts"][:6]))
    if len(lines) and lines[-1] == "## Needs attention":
        lines.append("- Nothing flagged as high severity.")
    stories = [p for p in posts if p.type == PostType.IMPACT_STORY][:3]
    if stories:
        lines += ["", "## Stories worth amplifying"]
        lines += [f"- {p.title} (#{p.id})" for p in stories]
    lines += ["", "_Generated from statistics (no AI key configured)._"]
    return "\n".join(lines)


def _post_line(p: Post) -> str:
    where = p.county.name if p.county else "-"
    s = p.structured or {}
    extra = ", ".join(f"{k}={v}" for k, v in s.items() if k in (
        "severity", "trend", "affected_people", "medium", "target_audience", "voter_suppression", "impacted_by",
        "requested_by", "town", "topic") and v not in (None, ""))
    body = (p.body or "").replace("\n", " ")[:600]
    return (f"#{p.id} [{p.type}] county={where} club=d/{p.community.slug} score={p.score} "
            f"tags={','.join(p.issue_tags or [])} {extra}\n  {p.title}\n  {body}")


async def claude_brief(label: str, days: int, stats: dict, keywords: list[dict], posts: list[Post]) -> str:
    client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)
    reports = "\n".join(_post_line(p) for p in posts[:250])
    prompt = (
        f"Scope: {label}\nPeriod: last {days} days\n\nStatistics (computed): {stats}\n\n"
        f"Keyword index: {[k['term'] for k in keywords]}\n\n<reports>\n{reports}\n</reports>\n\n"
        "Write the brief."
    )
    response = await client.beta.messages.create(
        model=settings.ai_model,
        max_tokens=16000,
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        output_config={"effort": "low"},
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": prompt}],
    )
    if response.stop_reason == "refusal":
        raise RuntimeError("Model declined to summarise this batch")
    return "".join(b.text for b in response.content if b.type == "text").strip()


async def run_summary(db: AsyncSession, summary_id: int) -> AiSummary:
    summary = await db.get(AiSummary, summary_id)
    posts, label = await gather(db, summary.scope, summary.days)
    stats = compute_stats(posts)
    keywords = keyword_index(f"{p.title} {p.body}" for p in posts)
    text, model = None, "statistics"
    if settings.anthropic_api_key and posts:
        try:
            text = await claude_brief(label, summary.days, stats, keywords, posts)
            model = settings.ai_model
        except Exception as exc:  # noqa: BLE001 — degrade to the statistical brief
            log.warning("AI summary failed, using fallback: %s", exc)
    if not text:
        text = fallback_brief(label, summary.days, stats, keywords, posts)
    summary.summary = text
    summary.stats = {**stats, "label": label}
    summary.keywords = keywords
    summary.model = model
    summary.post_count = len(posts)
    summary.status = "done"
    await db.commit()
    return summary
