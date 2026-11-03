import math
from datetime import datetime

# Reddit's epoch offset keeps numbers small; 45000s ≈ 12.5h means 10x the votes buys ~12.5h of freshness.
EPOCH = 1134028003


def hot(score: int, created_at: datetime) -> float:
    order = math.log10(max(abs(score), 1))
    sign = 1 if score > 0 else -1 if score < 0 else 0
    seconds = created_at.timestamp() - EPOCH
    return round(sign * order + seconds / 45000, 7)
