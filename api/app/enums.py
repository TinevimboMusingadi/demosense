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


