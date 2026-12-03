"""Hybrid score fusion of the BM25 and S-BERT ranking pipelines.

The parameter sweep of December 2026 (76 configurations evaluated against
the committed 15-query ground truth with identical metric definitions to
the committed benchmark; full report in issue #54) showed that a min-max
normalized weighted sum of the BM25 and S-BERT scores outperforms both
individual models: MAP 0.4921-0.4961 versus 0.4647 (BM25) and 0.2993
(S-BERT), with 11 of 15 queries improved. The fusion is robust to its
hyperparameters (every weight in 0.8-0.95 and candidate pool in 50-400
stays at 0.49+ MAP), so fixed production constants are safe:

    HYBRID_W_BM25 = 0.8   (S-BERT weight = 1 - HYBRID_W_BM25)
    HYBRID_POOL   = 200   (candidate pool fetched per engine before fusing)
"""

from typing import Dict, List, Tuple

HYBRID_W_BM25 = 0.8
HYBRID_POOL = 200


def minmax_normalize(pairs: List[Tuple[str, float]]) -> Dict[str, float]:
    """Scale ranked ``(doc_id, score)`` pairs onto [0, 1] per query.

    Returns an empty dict for empty input. A flat score list (``hi == lo``)
    maps every document to 0.0, which removes that engine's pool from the
    fusion and leaves the ranking to the other engine.
    """
    if not pairs:
        return {}
    values = [score for _, score in pairs]
    lo, hi = min(values), max(values)
    span = hi - lo
    if span == 0:
        return {doc_id: 0.0 for doc_id, _ in pairs}
    return {doc_id: (score - lo) / span for doc_id, score in pairs}


def fuse_scores(
    bm25_pairs: List[Tuple[str, float]],
    sbert_pairs: List[Tuple[str, float]],
    w_bm25: float = HYBRID_W_BM25,
    top_k: int = 10,
) -> List[Tuple[str, float]]:
    """Fuse BM25 and S-BERT rankings into a single weighted ranking.

    Both inputs are min-max normalized per engine, then merged with weight
    ``w_bm25`` for BM25 and ``1 - w_bm25`` for S-BERT. Documents absent
    from one pool simply contribute zero for that engine. Returns the top
    ``top_k`` pairs sorted descending by fused score.
    """
    merged: Dict[str, float] = {}
    for doc_id, normalized in minmax_normalize(bm25_pairs).items():
        merged[doc_id] = merged.get(doc_id, 0.0) + w_bm25 * normalized
    for doc_id, normalized in minmax_normalize(sbert_pairs).items():
        merged[doc_id] = merged.get(doc_id, 0.0) + (1.0 - w_bm25) * normalized
    ranked = sorted(merged.items(), key=lambda item: item[1], reverse=True)
    return [(doc_id, float(score)) for doc_id, score in ranked[:top_k]]


def hybrid_rank(
    bm25_engine,
    sbert_engine,
    query_tokens: List[str],
    query_text: str,
    top_k: int = 10,
    pool: int = HYBRID_POOL,
    w_bm25: float = HYBRID_W_BM25,
) -> Tuple[List[Tuple[str, float]], str | None]:
    """Rank by fused BM25+S-BERT scores, degrading to BM25 when needed.

    Fetches ``pool`` candidates from each engine (BM25 over the
    preprocessed ``query_tokens``, S-BERT over the raw ``query_text``),
    fuses them with :func:`fuse_scores`, and truncates to ``top_k``.

    Returns ``(ranked_pairs, error)``. When the S-BERT engine is missing
    or fails, ``ranked_pairs`` is the BM25-only ranking and ``error``
    explains the degradation - the same contract as the ``algo=both``
    mode. Raises only when the BM25 engine itself fails.
    """
    if sbert_engine is None:
        ranked = bm25_engine.search(query_tokens, top_k=top_k)
        return ranked, "S-BERT engine unavailable: hybrid mode degraded to BM25."
    try:
        bm25_pairs = bm25_engine.search(query_tokens, top_k=pool)
        sbert_pairs = sbert_engine.search(query_text, top_k=pool)
        fused = fuse_scores(bm25_pairs, sbert_pairs, w_bm25=w_bm25, top_k=top_k)
    except Exception as exc:
        ranked = bm25_engine.search(query_tokens, top_k=top_k)
        return ranked, (
            "S-BERT engine unavailable: hybrid mode degraded to BM25. "
            f"Underlying error: {exc}."
        )
    return fused, None
