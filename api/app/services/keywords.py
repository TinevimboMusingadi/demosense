"""Dependency-free keyword index: tokenises posts and ranks terms by TF-IDF against the batch,
so the system has a useful keyword index even with no AI key configured."""

import math
import re
from collections import Counter
from collections.abc import Iterable

