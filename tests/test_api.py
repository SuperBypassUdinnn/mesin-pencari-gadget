import json

from fastapi.testclient import TestClient

from backend.app.db import init_db, insert_document
from backend.app.main import create_app


class MockBM25:
    """Deterministic mock BM25 engine returning fixed ranked results."""

    def __init__(self, results):
        self.results = results

    def search(self, query_tokens, top_k=10):
        key = " ".join(query_tokens)
        return self.results.get(key, [])[:top_k]


class MockSBERT:
    """Deterministic mock S-BERT engine returning fixed ranked results."""

    def __init__(self, results):
        self.results = results

    def search(self, query, top_k=10):
        return self.results.get(query, [])[:top_k]


class ExplodingSBERT:
    """S-BERT stand-in that fails like a missing sentence-transformers install."""

    def search(self, query, top_k=10):
        raise RuntimeError(
            "sentence-transformers is not installed. "
            "Install backend requirements (pip install -r backend/requirements.txt)."
        )


SAMPLE_DOCS = [
    {
        "id": "doc1",
        "title": "Review Xiaomi 13T",
        "source": "Gadgetren",
        "url": "https://gadgetren.com/xiaomi-13t",
        "category": "smartphone",
        "date": "2024-01-15",
        "specs": {"chipset": "Dimensity 8200 Ultra", "ram": "12GB"},
        "content": "Xiaomi 13T adalah smartphone dengan kamera Leica dan layar 120Hz.",
    },
    {
        "id": "doc2",
        "title": "Samsung Galaxy S24 Review",
        "source": "Gadgetren",
        "url": "https://gadgetren.com/samsung-s24",
        "category": "smartphone",
        "date": "2024-02-20",
        "specs": {"chipset": "Snapdragon 8 Gen 2", "ram": "8GB"},
        "content": "Samsung Galaxy S24 dilengkapi dengan layar AMOLED dan kamera 50MP.",
    },
]


def _seed_documents():
    conn = init_db(":memory:")
    for doc in SAMPLE_DOCS:
        insert_document(conn, doc)
    return conn


def build_app():
    conn = _seed_documents()

    bm25 = MockBM25({"xiaomi 13t": [("doc1", 0.8), ("doc2", 0.2)]})
    sbert = MockSBERT({"xiaomi": [("doc2", 0.9), ("doc1", 0.4)]})

    app = create_app(
        db_conn=conn,
        bm25_engine=bm25,
        sbert_engine=sbert,
    )
    return app


class TestHealth:
    def test_health_returns_ok_and_docs_count(self):
        client = TestClient(build_app())
        response = client.get("/api/health")
        assert response.status_code == 200
        body = response.json()
        assert body["status"] == "ok"
        assert body["docs_count"] == 2

    def test_root_health_alias_matches_canonical_payload(self):
        client = TestClient(build_app())
        canonical = client.get("/api/health")
        alias = client.get("/health")
        assert alias.status_code == 200
        assert alias.json() == canonical.json()


class TestEngineFailureHandling:
    def _build_app_with_failing_sbert(self):
        conn = _seed_documents()
        return create_app(
            db_conn=conn,
            bm25_engine=MockBM25({"xiaomi 13t": [("doc1", 0.8), ("doc2", 0.2)]}),
            sbert_engine=ExplodingSBERT(),
        )

    def test_sbert_only_failure_returns_503_with_cors_headers(self):
        client = TestClient(self._build_app_with_failing_sbert())
        response = client.get(
            "/api/search",
            params={"q": "xiaomi 13t", "algo": "sbert"},
            headers={"Origin": "http://localhost:5173"},
        )
        assert response.status_code == 503
        assert "access-control-allow-origin" in response.headers
        assert "S-BERT engine unavailable" in response.json()["detail"]

    def test_algo_both_degrades_to_bm25_with_sbert_error_field(self):
        client = TestClient(self._build_app_with_failing_sbert())
        response = client.get(
            "/api/search", params={"q": "xiaomi 13t", "algo": "both"}
        )
        assert response.status_code == 200
        body = response.json()
        assert [item["id"] for item in body["bm25"]["results"]] == ["doc1", "doc2"]
        assert "error" in body["sbert"]
        assert body["sbert"]["results"] == []


class TestProberCompatibility:
    def test_openai_models_probe_returns_empty_model_list(self):
        client = TestClient(build_app())
        response = client.get("/v1/models")
        assert response.status_code == 200
        assert response.json() == {"object": "list", "data": []}


class TestSearch:
    def test_search_algo_both_returns_bm25_and_sbert(self):
        client = TestClient(build_app())
        response = client.get(
            "/api/search", params={"q": "xiaomi 13t", "algo": "both", "top_k": 10}
        )
        assert response.status_code == 200
        body = response.json()
        assert "bm25" in body
        assert "sbert" in body
        assert "results" in body["bm25"]
        assert "latency_ms" in body["bm25"]
        assert "results" in body["sbert"]
        assert "latency_ms" in body["sbert"]
        bm25_ids = [item["id"] for item in body["bm25"]["results"]]
        assert bm25_ids == ["doc1", "doc2"]

    def test_search_algo_bm25_only(self):
        client = TestClient(build_app())
        response = client.get(
            "/api/search", params={"q": "xiaomi 13t", "algo": "bm25", "top_k": 10}
        )
        assert response.status_code == 200
        body = response.json()
        assert "bm25" in body
        assert "sbert" not in body

    def test_search_algo_sbert_only(self):
        client = TestClient(build_app())
        response = client.get(
            "/api/search", params={"q": "xiaomi", "algo": "sbert", "top_k": 10}
        )
        assert response.status_code == 200
        body = response.json()
        assert "sbert" in body
        assert "bm25" not in body

    def test_search_result_item_fields(self):
        client = TestClient(build_app())
        response = client.get(
            "/api/search", params={"q": "xiaomi 13t", "algo": "bm25", "top_k": 10}
        )
        assert response.status_code == 200
        item = response.json()["bm25"]["results"][0]
        for field in (
            "id",
            "title",
            "source",
            "url",
            "category",
            "score",
            "specs",
            "snippet",
        ):
            assert field in item, f"missing field: {field}"
        assert isinstance(item["score"], float)
        assert isinstance(item["specs"], dict)
        assert isinstance(item["snippet"], str)
        assert len(item["snippet"]) <= 200

    def test_search_empty_query_returns_empty_results(self):
        client = TestClient(build_app())
        response = client.get(
            "/api/search", params={"q": "", "algo": "both", "top_k": 10}
        )
        assert response.status_code == 200
        body = response.json()
        assert body["bm25"]["results"] == []
        assert body["bm25"]["latency_ms"] == 0.0
        assert body["sbert"]["results"] == []
        assert body["sbert"]["latency_ms"] == 0.0

    def test_search_defaults_algo_both_and_top_k_10(self):
        client = TestClient(build_app())
        response = client.get("/api/search", params={"q": "xiaomi 13t"})
        assert response.status_code == 200
        body = response.json()
        assert "bm25" in body
        assert "sbert" in body


class TestDocumentDetail:
    def test_document_found(self):
        client = TestClient(build_app())
        response = client.get("/api/documents/doc1")
        assert response.status_code == 200
        body = response.json()
        assert body["id"] == "doc1"
        assert body["title"] == "Review Xiaomi 13T"
        assert body["source"] == "Gadgetren"
        assert body["url"] == "https://gadgetren.com/xiaomi-13t"
        assert body["category"] == "smartphone"
        assert body["date"] == "2024-01-15"
        assert body["specs"] == {"chipset": "Dimensity 8200 Ultra", "ram": "12GB"}
        assert "content" in body

    def test_document_not_found_returns_404(self):
        client = TestClient(build_app())
        response = client.get("/api/documents/nonexistent")
        assert response.status_code == 404
        assert response.json() == {"detail": "Document not found"}


class TestEvaluation:
    def test_evaluation_returns_bm25_and_sbert_metrics(self):
        client = TestClient(build_app())
        response = client.get("/api/evaluation")
        assert response.status_code == 200
        body = response.json()
        assert "bm25" in body
        assert "sbert" in body
        assert "test_queries_count" in body

    def test_evaluation_includes_queries_and_ground_truth(self):
        client = TestClient(build_app())
        response = client.get("/api/evaluation")
        assert response.status_code == 200
        body = response.json()
        assert len(body["queries"]) == body["test_queries_count"]
        assert set(body["ground_truth"].keys()) == {
            item["id"] for item in body["queries"]
        }
        first = body["queries"][0]
        assert body["ground_truth"][first["id"]], "ground truth must not be empty"
        assert all(isinstance(doc_id, str) for doc_id in body["ground_truth"][first["id"]])


class TestCorpusAnalytics:
    def test_corpus_stats_without_index_file(self, tmp_path):
        client = TestClient(
            create_app(db_conn=_seed_documents(), processed_dir=str(tmp_path))
        )
        response = client.get("/api/corpus/stats")
        assert response.status_code == 200
        body = response.json()
        assert body["n_docs"] == 2
        assert sum(source["count"] for source in body["sources"]) == 2
        assert sum(category["count"] for category in body["categories"]) == 2
        assert body["date_range"] == {"min": "2024-01-15", "max": "2024-02-20"}
        assert body["monthly"] == [
            {"month": "2024-01", "count": 1},
            {"month": "2024-02", "count": 1},
        ]
        assert body["spec_coverage"] == 100.0
        assert "vocabulary" not in body

    def test_corpus_stats_with_index_file(self, tmp_path):
        (tmp_path / "inverted_index.json").write_text(
            json.dumps(
                {
                    "k1": 1.5,
                    "b": 0.75,
                    "n_docs": 2,
                    "avgdl": 10.0,
                    "doc_lengths": {"doc1": 12, "doc2": 8},
                    "inverted_index": {
                        "kamera": {"doc1": 3, "doc2": 1},
                        "layar": {"doc2": 2},
                    },
                }
            )
        )
        client = TestClient(
            create_app(db_conn=_seed_documents(), processed_dir=str(tmp_path))
        )
        response = client.get("/api/corpus/stats")
        assert response.status_code == 200
        body = response.json()
        assert body["vocabulary"]["terms"] == 2
        assert body["vocabulary"]["postings"] == 3
        assert body["vocabulary"]["avg_doc_length_tokens"] == 10.0
        top = body["vocabulary"]["top_terms"][0]
        assert top == {"term": "kamera", "df": 2, "tf": 4}
        assert body["bm25"] == {"k1": 1.5, "b": 0.75, "n_docs": 2, "avgdl": 10.0}

    def test_analyze_returns_pipeline_stages(self):
        client = TestClient(build_app())
        response = client.get("/api/analyze", params={"q": "Kamera HP terbaik!"})
        assert response.status_code == 200
        body = response.json()
        assert body["raw"] == "Kamera HP terbaik!"
        stages = body["stages"]
        assert stages["cleaned"] == "kamera hp terbaik"
        assert stages["tokens"] == ["kamera", "hp", "terbaik"]
        assert stages["without_stopwords"] == ["kamera", "hp", "terbaik"]
        assert stages["stemmed"] == ["kamera", "hp", "baik"]
