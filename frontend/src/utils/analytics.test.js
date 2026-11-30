import { describe, it, expect } from "vitest";
import {
  aggregateByType,
  computeOverlap,
  engineVerdict,
  histogram,
  kendallTau,
  perQueryDelta,
} from "./analytics.js";

describe("computeOverlap", () => {
  it("counts shared and unique documents", () => {
    const result = computeOverlap(
      ["a", "b", "c", "d"],
      ["c", "d", "e", "f"]
    );
    expect(result.shared).toBe(2);
    expect(result.onlyBm25).toBe(2);
    expect(result.onlySbert).toBe(2);
    expect(result.jaccard).toBeCloseTo(2 / 6);
  });

  it("returns zero overlap for disjoint lists", () => {
    const result = computeOverlap(["a"], ["b"]);
    expect(result.shared).toBe(0);
    expect(result.jaccard).toBe(0);
  });
});

describe("kendallTau", () => {
  it("returns 1 for identical ordering", () => {
    expect(kendallTau(["a", "b", "c"], ["a", "b", "c"])).toBe(1);
  });

  it("returns -1 for reversed ordering", () => {
    expect(kendallTau(["a", "b", "c"], ["c", "b", "a"])).toBe(-1);
  });

  it("returns null when fewer than two shared documents", () => {
    expect(kendallTau(["a", "b"], ["b", "x"])).toBeNull();
    expect(kendallTau(["a"], ["a"])).toBeNull();
  });

  it("ignores documents that appear in only one list", () => {
    expect(kendallTau(["a", "b", "z"], ["a", "b", "y"])).toBe(1);
  });
});

describe("engineVerdict", () => {
  it("explains disjoint results", () => {
    expect(engineVerdict({ shared: 0 }, null)).toContain("berbeda");
  });

  it("explains high agreement", () => {
    expect(engineVerdict({ shared: 5 }, 0.8)).toContain("sangat mirip");
  });
});

describe("histogram", () => {
  it("buckets cosine scores into fixed bins", () => {
    const buckets = histogram([0.1, 0.3, 0.55, 0.9], 5, 1);
    expect(buckets).toHaveLength(5);
    expect(buckets[0].count).toBe(1);
    expect(buckets[1].count).toBe(1);
    expect(buckets[2].count).toBe(1);
    expect(buckets[4].count).toBe(1);
  });

  it("returns empty for no values", () => {
    expect(histogram([], 5)).toEqual([]);
  });
});

describe("aggregateByType", () => {
  const metaByQuery = {
    q01: { text: "xiaomi", type: "Eksak" },
    q02: { text: "baterai", type: "Semantik" },
  };

  it("averages metrics per query type", () => {
    const buckets = aggregateByType(
      [
        { query_id: "q01", "p@5": 1.0, "r@5": 0.5, "f1@5": 0.6, ap: 0.8 },
        { query_id: "q02", "p@5": 0.4, "r@5": 0.2, "f1@5": 0.3, ap: 0.4 },
      ],
      [
        { query_id: "q01", "p@5": 0.5, "r@5": 0.4, "f1@5": 0.4, ap: 0.6 },
        { query_id: "q02", "p@5": 0.8, "r@5": 0.6, "f1@5": 0.7, ap: 0.9 },
      ],
      metaByQuery
    );
    expect(buckets.Eksak.count).toBe(1);
    expect(buckets.Eksak.bm25["p@5"]).toBeCloseTo(1.0);
    expect(buckets.Semantik.sbert["p@5"]).toBeCloseTo(0.8);
  });

  it("skips unknown query ids", () => {
    const buckets = aggregateByType(
      [{ query_id: "q99", "p@5": 1.0 }],
      [],
      metaByQuery
    );
    expect(buckets.Eksak.count).toBe(0);
  });
});

describe("perQueryDelta", () => {
  it("sorts diverging deltas descending", () => {
    const deltas = perQueryDelta(
      [
        { query_id: "q01", "p@5": 0.2 },
        { query_id: "q02", "p@5": 1.0 },
      ],
      [
        { query_id: "q01", "p@5": 0.8 },
        { query_id: "q02", "p@5": 0.6 },
      ],
      { q01: { text: "baterai", type: "Semantik" }, q02: { text: "xiaomi", type: "Eksak" } }
    );
    expect(deltas[0].queryId).toBe("q02");
    expect(deltas[0].delta).toBeCloseTo(0.4);
    expect(deltas[1].delta).toBeCloseTo(-0.6);
    expect(deltas[1].type).toBe("Semantik");
  });
});
