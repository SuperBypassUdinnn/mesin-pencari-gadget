"""Corpus-level statistics for the analytics dashboard.

Builds an aggregate profile of the document corpus from the in-memory
document store plus the offline inverted index artifact. The result powers
``GET /api/corpus/stats``: distribution per source and category, publication
timeline, document length statistics, specification extraction coverage,
vocabulary summary, and the BM25 ranking parameters that produced the index.
"""

import json
import os
from collections import Counter
from typing import Any, Dict, List

TOP_TERMS_LIMIT = 20


def build_corpus_stats(
    docs: List[Dict[str, Any]], processed_dir: str = "data/processed"
) -> Dict[str, Any]:
    """Aggregate corpus statistics from documents and the inverted index.

    ``docs`` are the full document dicts already loaded into app state.
    The inverted index file is optional: when it is missing the vocabulary
    and BM25 parameter sections are omitted instead of failing.
    """
    sources: Counter = Counter(str(doc.get("source", "unknown")) for doc in docs)
    categories: Counter = Counter(str(doc.get("category", "unknown")) for doc in docs)
    dates = [str(doc["date"]) for doc in docs if doc.get("date")]
    months: Counter = Counter(date[:7] for date in dates if len(date) >= 7)
    docs_with_specs = [doc for doc in docs if doc.get("specs")]

    stats: Dict[str, Any] = {
        "n_docs": len(docs),
        "sources": [
            {"name": name, "count": count} for name, count in sources.most_common()
        ],
        "categories": [
            {"name": name, "count": count} for name, count in categories.most_common()
        ],
        "date_range": {
            "min": min(dates) if dates else None,
            "max": max(dates) if dates else None,
        },
        "monthly": sorted(
            ({"month": month, "count": count} for month, count in months.items()),
            key=lambda item: item["month"],
        ),
        "spec_coverage": round(100.0 * len(docs_with_specs) / len(docs), 2)
        if docs
        else 0.0,
    }

    index_file = os.path.join(processed_dir, "inverted_index.json")
    if os.path.exists(index_file):
        with open(index_file, "r", encoding="utf-8") as fh:
            index = json.load(fh)
        inverted: Dict[str, Dict[str, int]] = index.get("inverted_index", {})
        doc_lengths = index.get("doc_lengths", {})
        lengths = list(doc_lengths.values())
        top_terms = sorted(
            (
                {"term": term, "df": len(postings), "tf": sum(postings.values())}
                for term, postings in inverted.items()
            ),
            key=lambda item: (-item["df"], item["term"]),
        )[:TOP_TERMS_LIMIT]
        stats["vocabulary"] = {
            "terms": len(inverted),
            "postings": sum(len(postings) for postings in inverted.values()),
            "avg_doc_length_tokens": round(sum(lengths) / len(lengths), 2)
            if lengths
            else 0.0,
            "top_terms": top_terms,
        }
        stats["bm25"] = {
            "k1": index.get("k1"),
            "b": index.get("b"),
            "n_docs": index.get("n_docs"),
            "avgdl": index.get("avgdl"),
        }

    return stats
