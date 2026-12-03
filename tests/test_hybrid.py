"""Regression tests for the hybrid BM25+S-BERT fusion mode (issue #54).

The fusion constants were selected by the December 2026 parameter sweep:
w_bm25=0.8 over a 200-document candidate pool reached MAP 0.4921-0.4961
against the committed 15-query ground truth, beating both individual
engines with 11 of 15 queries improved. The sweep evidence lives in
~/.local/state/opencode-work/gadget-ir-sweep/FINDINGS.md.
"""

import pytest
from fastapi.testclient import TestClient

from backend.app.db import init_db, insert_document
from backend.app.engine.hybrid import (
    HYBRID_POOL,
    HYBRID_W_BM25,
    fuse_scores,
    minmax_normalize,
)
from backend.app.main import create_app


class FakeBM25:
    """Deterministic BM25 stand-in keyed by the joined token string."""

    def __init__(self, results):
        self.results = results
        self.calls = []

    def search(self, query_tokens, top_k=10):
        self.calls.append(top_k)
        key = " ".join(query_tokens)
        return self.results.get(key, [])[:top_k]


class FakeSBERT:
    """Deterministic S-BERT stand-in keyed by the raw query string."""

    def __init__(self, results):
        self.results = results

    def search(self, query, top_k=10):
        return self.results.get(query, [])[:top_k]


class ExplodingSBERT:
    """S-BERT stand-in that fails like a missing sentence-transformers install."""

    def search(self, query, top_k=10):
        raise RuntimeError("model failed to load")


def _doc(doc_id, title):
    return {
        "id": doc_id,
        "title": title,
        "source": "Gadgetren",
        "url": f"https://gadgetren.com/{doc_id}",
        "category": "smartphone",
        "date": "2024-01-15",
        "specs": {"chipset": "Dimensity 8200 Ultra"},
        "content": f"Konten ulasan untuk {title}.",
    }


def _seed(docs):
    conn = init_db(":memory:")
    for doc in docs:
        insert_document(conn, doc)
    return conn


class TestFuseScores:
    def test_sweep_selected_constants_are_locked(self):
        assert HYBRID_W_BM25 == 0.8
        assert HYBRID_POOL == 200

    def test_minmax_normalize_maps_to_unit_range(self):
        normalized = minmax_normalize([("a", 10.0), ("b", 5.0), ("c", 0.0)])

        assert normalized == {"a": 1.0, "b": 0.5, "c": 0.0}

    def test_minmax_normalize_handles_empty_and_flat_inputs(self):
        assert minmax_normalize([]) == {}
        assert minmax_normalize([("a", 2.0), ("b", 2.0)]) == {"a": 0.0, "b": 0.0}

    def test_fuse_scores_orders_by_weighted_contribution(self):
        # Normalized BM25: doc1=1.0, doc2=0.0. Normalized S-BERT:
        # doc2=1.0, doc1=0.0. Fused: doc1=0.8, doc2=0.2.
        fused = fuse_scores(
            [("doc1", 5.0), ("doc2", 4.0)],
            [("doc2", 0.9), ("doc1", 0.1)],
            w_bm25=0.8,
        )

        assert [doc_id for doc_id, _ in fused] == ["doc1", "doc2"]
        assert fused[0][1] == pytest.approx(0.8)
        assert fused[1][1] == pytest.approx(0.2)

    def test_fuse_scores_truncates_to_top_k(self):
        bm25_pairs = [(f"doc{i}", float(100 - i)) for i in range(20)]

        fused = fuse_scores(bm25_pairs, [], w_bm25=1.0, top_k=5)

        assert len(fused) == 5
        assert [doc_id for doc_id, _ in fused] == [f"doc{i}" for i in range(5)]


class TestSearchHybrid:
    def _build_app(self, sbert_engine="__default__"):
        conn = _seed([
            _doc("doc1", "Review Xiaomi 13T Kamera Leica"),
            _doc("doc2", "Review Samsung Galaxy A54"),
        ])
        kwargs = {
            "db_conn": conn,
            "bm25_engine": FakeBM25({"xiaomi 13t": [("doc1", 0.8), ("doc2", 0.2)]}),
        }
        if sbert_engine == "__default__":
            kwargs["sbert_engine"] = FakeSBERT(
                {"xiaomi 13t": [("doc2", 0.9), ("doc1", 0.4)]}
            )
        else:
            kwargs["sbert_engine"] = sbert_engine
        return create_app(**kwargs)

    def test_search_hybrid_returns_fused_results(self):
        client = TestClient(self._build_app())

        response = client.get(
            "/api/search", params={"q": "xiaomi 13t", "algo": "hybrid", "top_k": 10}
        )

        assert response.status_code == 200
        body = response.json()
        assert "bm25" not in body
        assert "sbert" not in body
        hybrid = body["hybrid"]
        assert "results" in hybrid
        assert "latency_ms" in hybrid
        assert [item["id"] for item in hybrid["results"]] == ["doc1", "doc2"]

    def test_search_hybrid_empty_query_returns_empty_result(self):
        client = TestClient(self._build_app())

        response = client.get("/api/search", params={"q": "", "algo": "hybrid"})

        assert response.status_code == 200
        assert response.json()["hybrid"]["results"] == []

    def test_search_hybrid_missing_sbert_degrades_to_bm25(self, tmp_path):
        app = create_app(
            db_conn=_seed([
                _doc("doc1", "Review Xiaomi 13T Kamera Leica"),
                _doc("doc2", "Review Samsung Galaxy A54"),
            ]),
            bm25_engine=FakeBM25({"xiaomi 13t": [("doc1", 0.8)]}),
            sbert_engine=None,
            processed_dir=str(tmp_path),
        )
        client = TestClient(app)

        response = client.get(
            "/api/search", params={"q": "xiaomi 13t", "algo": "hybrid"}
        )

        assert response.status_code == 200
        body = response.json()["hybrid"]
        assert [item["id"] for item in body["results"]] == ["doc1"]
        assert "error" in body
        assert "S-BERT engine unavailable" in body["error"]

    def test_search_hybrid_exploding_sbert_degrades_to_bm25(self):
        client = TestClient(self._build_app(sbert_engine=ExplodingSBERT()))

        response = client.get(
            "/api/search", params={"q": "xiaomi 13t", "algo": "hybrid"}
        )

        assert response.status_code == 200
        body = response.json()["hybrid"]
        assert [item["id"] for item in body["results"]] == ["doc1", "doc2"]
        assert "error" in body
        assert "S-BERT engine unavailable" in body["error"]

    def test_evaluation_includes_hybrid_metrics(self):
        client = TestClient(self._build_app())

        response = client.get("/api/evaluation")

        assert response.status_code == 200
        body = response.json()
        assert "hybrid" in body
        assert "mean_p5" in body["hybrid"]
        assert "map" in body["hybrid"]
        assert "per_query_results" in body["hybrid"]

    def test_evaluation_hybrid_degrades_when_sbert_missing(self, tmp_path):
        app = create_app(
            db_conn=_seed([
                _doc("doc1", "Review Xiaomi 13T Kamera Leica"),
                _doc("doc2", "Review Samsung Galaxy A54"),
            ]),
            bm25_engine=FakeBM25({"xiaomi 13t": [("doc1", 0.8)]}),
            sbert_engine=None,
            processed_dir=str(tmp_path),
        )
        client = TestClient(app)

        response = client.get("/api/evaluation")

        assert response.status_code == 200
        body = response.json()
        assert "hybrid" in body
        assert "map" in body["hybrid"]

    def test_search_hybrid_fetches_pool_and_fusion_changes_order(self, tmp_path):
        # BM25 ranks d0 > d1 >> d2 while S-BERT ranks d2 > d1 >> d0. With
        # w_bm25=0.8 the fused order puts d1 first (0.918 > 0.8 > 0.2),
        # proving per-engine min-max normalization and the weighted merge.
        pairs_bm25 = [("d0", 10.0), ("d1", 9.0), ("d2", 0.0)]
        pairs_sbert = [("d2", 10.0), ("d1", 9.9), ("d0", 0.0)]
        bm25 = FakeBM25({"xiaomi 13t": pairs_bm25})
        sbert = FakeSBERT({"xiaomi 13t": pairs_sbert})
        app = create_app(
            db_conn=_seed([_doc("d0", "Perangkat D0"), _doc("d1", "Perangkat D1"), _doc("d2", "Perangkat D2")]),
            bm25_engine=bm25,
            sbert_engine=sbert,
            processed_dir=str(tmp_path),
        )
        client = TestClient(app)

        response = client.get(
            "/api/search", params={"q": "xiaomi 13t", "algo": "hybrid", "top_k": 3}
        )

        assert response.status_code == 200
        assert bm25.calls == [HYBRID_POOL]
        fused_ids = [item["id"] for item in response.json()["hybrid"]["results"]]
        assert fused_ids == ["d1", "d0", "d2"]

        truncated = client.get(
            "/api/search", params={"q": "xiaomi 13t", "algo": "hybrid", "top_k": 2}
        )
        truncated_ids = [
            item["id"] for item in truncated.json()["hybrid"]["results"]
        ]
        assert truncated_ids == ["d1", "d0"]
