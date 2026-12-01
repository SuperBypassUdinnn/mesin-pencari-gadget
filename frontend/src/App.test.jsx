import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import "./test/setup.js";
import App from "./App.jsx";

afterEach(() => cleanup());

vi.mock("./services/api.js", () => ({
  api: {
    searchGadgets: vi.fn().mockResolvedValue({
      bm25: { results: [], latency_ms: 0 },
      sbert: { results: [], latency_ms: 0 },
    }),
    getDocument: vi.fn().mockResolvedValue({}),
    getHealth: vi.fn().mockResolvedValue({ status: "ok" }),
    getEvaluation: vi.fn().mockResolvedValue({
      bm25: {
        map: 0.4647,
        mean_p5: 0.7467,
        avg_latency_ms: 1.28,
        per_query_results: [
          { query_id: "q01", "p@5": 1.0, latency_ms: 1.25 },
          { query_id: "q11", "p@5": 0.2, latency_ms: 0.91 },
        ],
      },
      sbert: {
        map: 0.2993,
        mean_p5: 0.5467,
        avg_latency_ms: 18,
        per_query_results: [
          { query_id: "q01", "p@5": 1.0, latency_ms: 20.5 },
          { query_id: "q11", "p@5": 0.8, latency_ms: 17.4 },
        ],
      },
      test_queries_count: 15,
      queries: [
        { id: "q01", query: "Xiaomi kamera Leica" },
        { id: "q11", query: "HP baterai tahan lama" },
      ],
      ground_truth: { q01: ["yangcanggih_0136"], q11: ["gadgetren_0054"] },
    }),
    getCorpusStats: vi.fn().mockResolvedValue({
      n_docs: 900,
      sources: [{ name: "Jagat Review", count: 252 }],
      categories: [{ name: "smartphone", count: 473 }],
      date_range: { min: "2016-10-18", max: "2026-11-19" },
      monthly: [{ month: "2024-01", count: 12 }],
      spec_coverage: 77.22,
      vocabulary: {
        terms: 11802,
        postings: 196672,
        avg_doc_length_tokens: 388.89,
        top_terms: [{ term: "review", df: 743, tf: 1040 }],
      },
      bm25: { k1: 1.5, b: 0.75, n_docs: 900, avgdl: 388.89 },
    }),
    getAnalysis: vi.fn().mockResolvedValue({
      raw: "HP baterai tahan lama",
      stages: {
        cleaned: "hp baterai tahan lama",
        tokens: ["hp", "baterai", "tahan", "lama"],
        without_stopwords: ["hp", "baterai", "tahan"],
        stemmed: ["hp", "baterai", "tahan"],
      },
    }),
  },
}));

describe("App Component", () => {
  it("renders Navbar and SearchPage by default", () => {
    render(<App />);
    expect(screen.getByText("Pencarian Gadget")).toBeDefined();
    expect(screen.getByText("Pencarian")).toBeDefined();
    expect(screen.getByText("Evaluasi")).toBeDefined();
    expect(
      screen.getAllByRole("button", { name: "Analisis" }).length
    ).toBeGreaterThan(0);
  });

  it("switches to the evaluation dashboard when the Evaluasi tab is clicked", async () => {
    render(<App />);

    fireEvent.click(screen.getAllByRole("button", { name: "Evaluasi" })[0]);

    expect(await screen.findByText("Evaluasi IR")).toBeDefined();
    expect(screen.getByText("Perbandingan Metrik Evaluasi")).toBeDefined();
    expect(screen.getByText("MAP BM25")).toBeDefined();
    expect(screen.getByText("Xiaomi kamera Leica")).toBeDefined();
    // With all pages mounted at once this query text also exists in the
    // search quick suggestions, so assert presence rather than uniqueness.
    expect(
      screen.getAllByText("HP baterai tahan lama seharian tanpa sering cas")
        .length
    ).toBeGreaterThan(0);
    expect(screen.getAllByText("Eksak").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Semantik").length).toBeGreaterThan(0);
  });

  it("renders the corpus analysis page with charts and pipeline lab", async () => {
    render(<App />);

    fireEvent.click(screen.getAllByRole("button", { name: "Analisis" })[0]);

    expect(await screen.findByText("Analisis Korpus & Metodologi")).toBeDefined();
    expect(
      screen.getAllByText("Dokumen terindeks").length
    ).toBeGreaterThan(0);
    expect(screen.getByText("Laboratorium pipeline preprocessing")).toBeDefined();
    expect(screen.getByText("Timeline publikasi korpus")).toBeDefined();
  });

  it("no longer renders the redundant Split View navbar button", () => {
    render(<App />);
    expect(screen.queryByText("Split View")).toBeNull();
  });
});
