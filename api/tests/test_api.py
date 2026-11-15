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


