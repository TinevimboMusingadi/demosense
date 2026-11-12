"""Dependency-free keyword index: tokenises posts and ranks terms by TF-IDF against the batch,
so the system has a useful keyword index even with no AI key configured."""

import math
import re
from collections import Counter
from collections.abc import Iterable

STOPWORDS = set(
    """a about above after again against all also am an and any are as at be because been before being below
    between both but by can could did do does doing down during each few for from further had has have having he
    her here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not
    now of off on once only or other our ours ourselves out over own same she should so some such than that the
    their theirs them themselves then there these they this those through to too under until up very was we were
    what when where which while who whom why will with would you your yours yourself yourselves get got one two
    like still even really many much us new people said says say would could us also lot lots need needs made
    make making going go want week month year years day days last next since back way every well around
    they've we've i've you've we're they're it's that's don't doesn't didn't can't won't isn't aren't
    told several received asked says already now only near still""".split()
)

TOKEN = re.compile(r"[a-zA-Z][a-zA-Z'\-]{2,}")


def tokens(text: str) -> list[str]:
    return [t.lower().strip("'-") for t in TOKEN.findall(text) if t.lower() not in STOPWORDS]


def bigrams(toks: list[str]) -> list[str]:
    return [f"{a} {b}" for a, b in zip(toks, toks[1:], strict=False) if len(a) > 3 and len(b) > 3]


def keyword_index(docs: Iterable[str], top: int = 25) -> list[dict]:
    # Identical texts (copy-pasted reports) would otherwise dominate every phrase count.
    docs = list(dict.fromkeys(d.strip().lower() for d in docs if d and d.strip()))
    if not docs:
        return []
    df: Counter[str] = Counter()
    tf: Counter[str] = Counter()
    for d in docs:
        toks = tokens(d)
        terms = toks + bigrams(toks)
        tf.update(terms)
        df.update(set(terms))
    n = len(docs)
    scored = []
    for term, freq in tf.items():
        if df[term] < 2 and n > 3:
            continue  # ignore one-off terms in larger batches
        idf = math.log(1 + n / df[term])
        weight = freq * idf * (1.4 if " " in term else 1.0)
        scored.append((weight, term, df[term]))
    scored.sort(reverse=True)
    out, seen = [], set()
    for weight, term, docs_with in scored:
        if any(term in s or s in term for s in seen):
            continue
        seen.add(term)
        out.append({"term": term, "weight": round(weight, 2), "docs": docs_with})
        if len(out) >= top:
            break
    return out
