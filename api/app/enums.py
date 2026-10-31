from enum import StrEnum


class Role(StrEnum):
    MEMBER = "MEMBER"
    CLUB_OFFICER = "CLUB_OFFICER"
    COUNTY = "COUNTY"
    STATE = "STATE"
    NATIONAL = "NATIONAL"
    ADMIN = "ADMIN"


ROLE_RANK = {r: i for i, r in enumerate(Role)}


class CommunityKind(StrEnum):
    CLUB = "CLUB"
    COUNTY = "COUNTY"
    STATE = "STATE"
    CAUCUS = "CAUCUS"
    TOPIC = "TOPIC"


class PostType(StrEnum):
    CONDITION_REPORT = "CONDITION_REPORT"
    CLUB_HEALTH = "CLUB_HEALTH"
    IMPACT_STORY = "IMPACT_STORY"
    POSITION_PAPER = "POSITION_PAPER"
    SURVEY = "SURVEY"
    OPPOSITION = "OPPOSITION"
    RFI = "RFI"
    HOWTO = "HOWTO"
    COMMUNITY_KNOWLEDGE = "COMMUNITY_KNOWLEDGE"
    DISCUSSION = "DISCUSSION"


# Minimum role needed to create each post type (everything else: any member).
POST_TYPE_MIN_ROLE: dict[PostType, Role] = {
    PostType.POSITION_PAPER: Role.CLUB_OFFICER,
    PostType.SURVEY: Role.CLUB_OFFICER,
    PostType.RFI: Role.COUNTY,
    PostType.CLUB_HEALTH: Role.CLUB_OFFICER,
}


class PostStatus(StrEnum):
    OPEN = "OPEN"
    ANSWERED = "ANSWERED"
    CLOSED = "CLOSED"


ISSUE_TAGS = [
    "Economy",
    "Health care",
    "Schools",
    "Local business",
    "Jobs & workforce",
    "Infrastructure",
    "Housing",
    "Voting rights",
    "Environment",
    "Other",
]


class TicketStatus(StrEnum):
    OPEN = "OPEN"
    IN_PROGRESS = "IN_PROGRESS"
    RESOLVED = "RESOLVED"


class AlertSeverity(StrEnum):
    INFO = "INFO"
    WARNING = "WARNING"
    CRITICAL = "CRITICAL"
