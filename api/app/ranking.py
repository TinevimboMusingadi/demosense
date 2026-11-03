import math
from datetime import datetime

# Reddit's epoch offset keeps numbers small; 45000s ≈ 12.5h means 10x the votes buys ~12.5h of freshness.
EPOCH = 1134028003


