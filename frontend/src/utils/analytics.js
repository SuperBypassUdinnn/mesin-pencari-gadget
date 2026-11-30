/**
 * Pure analytics helpers shared by the search analysis strip and the
 * evaluation dashboard. All functions are deterministic so they can be
 * unit-tested without a backend.
 */

/**
 * Overlap between the two ranked lists (ids only).
 * Returns shared / unique counts plus the Jaccard index of the two sets.
 */
export function computeOverlap(bm25Ids = [], sbertIds = []) {
  const bm25Set = new Set(bm25Ids);
  const sbertSet = new Set(sbertIds);
  const shared = bm25Ids.filter((id) => sbertSet.has(id));
  const onlyBm25 = bm25Ids.filter((id) => !sbertSet.has(id));
  const onlySbert = sbertIds.filter((id) => !bm25Set.has(id));
  const union = new Set([...bm25Set, ...sbertSet]);
  return {
    shared: shared.length,
    onlyBm25: onlyBm25.length,
    onlySbert: onlySbert.length,
    jaccard: union.size === 0 ? 0 : shared.length / union.size,
  };
}

/**
 * Kendall tau rank correlation computed on the documents that appear in both
 * lists. Returns null when fewer than two shared documents exist, because the
 * relative order is undefined below that.
 */
export function kendallTau(bm25Ids = [], sbertIds = []) {
  const sbertIndex = new Map(sbertIds.map((id, index) => [id, index]));
  const shared = bm25Ids.filter((id) => sbertIndex.has(id));
  if (shared.length < 2) return null;

  let concordant = 0;
  let discordant = 0;
  for (let i = 0; i < shared.length; i += 1) {
    for (let j = i + 1; j < shared.length; j += 1) {
      const a = sbertIndex.get(shared[i]);
      const b = sbertIndex.get(shared[j]);
      if (a < b) {
        concordant += 1;
      } else {
        discordant += 1;
      }
    }
  }
  const total = concordant + discordant;
  return total === 0 ? null : (concordant - discordant) / total;
}

/**
 * Human-readable verdict for how much the two engines agree on a query.
 */
export function engineVerdict(overlap, tau) {
  if (overlap.shared === 0) {
    return "Kedua mesin menemukan dokumen yang sama sekali berbeda.";
  }
  if (tau === null) {
    return `${overlap.shared} dokumen sama, terlalu sedikit untuk mengukur urutan.`;
  }
  if (tau >= 0.6) {
    return "Urutan hasil kedua mesin sangat mirip.";
  }
  if (tau >= 0.2) {
    return "Kedua mesin setuju sebagian, urutan berbeda di tengah.";
  }
  if (tau > -0.2) {
    return "Dokumen sama banyak yang cocok, tetapi urutannya hampir tak berkorelasi.";
  }
  return "Kedua mesin justru memeringkat dokumen yang sama secara berlawanan.";
}

/**
 * Fixed-bin histogram for score distributions (scores are already
 * bucket-ready because BM25 and cosine scores are both non-negative).
 */
export function histogram(values = [], bins = 5, maxValue = null) {
  const numeric = values.map(Number).filter((value) => Number.isFinite(value));
  if (numeric.length === 0) return [];
  const max = maxValue ?? Math.max(...numeric);
  const width = max > 0 ? max / bins : 1;
  const buckets = Array.from({ length: bins }, (_, index) => ({
    from: index * width,
    to: (index + 1) * width,
    count: 0,
  }));
  for (const value of numeric) {
    const slot = Math.min(bins - 1, Math.floor(value / width));
    buckets[slot].count += 1;
  }
  return buckets;
}

/**
 * Aggregate per-query metrics by query type (Eksak / Semantik).
 * `rows` are per_query_results entries; `metaByQuery` maps query id to
 * { text, type }.
 */
export function aggregateByType(bm25Rows = [], sbertRows = [], metaByQuery = {}) {
  const metrics = ["p@5", "r@5", "f1@5", "ap"];
  const init = () => ({
    count: 0,
    bm25: Object.fromEntries(metrics.map((key) => [key, 0])),
    sbert: Object.fromEntries(metrics.map((key) => [key, 0])),
  });
  const buckets = { Eksak: init(), Semantik: init() };
  const sbertByQuery = new Map(sbertRows.map((row) => [row.query_id, row]));

  for (const row of bm25Rows) {
    const meta = metaByQuery[row.query_id];
    if (!meta || !buckets[meta.type]) continue;
    const sbertRow = sbertByQuery.get(row.query_id) || {};
    const bucket = buckets[meta.type];
    bucket.count += 1;
    for (const key of metrics) {
      bucket.bm25[key] += Number(row[key]) || 0;
      bucket.sbert[key] += Number(sbertRow[key]) || 0;
    }
  }

  for (const bucket of Object.values(buckets)) {
    if (bucket.count === 0) continue;
    for (const key of metrics) {
      bucket.bm25[key] = bucket.bm25[key] / bucket.count;
      bucket.sbert[key] = bucket.sbert[key] / bucket.count;
    }
  }
  return buckets;
}

/**
 * Per-query delta (bm25 minus sbert) for the diverging bar chart.
 */
export function perQueryDelta(bm25Rows = [], sbertRows = [], metaByQuery = {}) {
  const sbertByQuery = new Map(sbertRows.map((row) => [row.query_id, row]));
  return bm25Rows
    .map((row) => {
      const sbertRow = sbertByQuery.get(row.query_id) || {};
      const meta = metaByQuery[row.query_id] || {};
      const delta = (Number(row["p@5"]) || 0) - (Number(sbertRow["p@5"]) || 0);
      return {
        queryId: row.query_id,
        label: meta.text || row.query_id,
        type: meta.type || "",
        delta,
      };
    })
    .sort((a, b) => b.delta - a.delta);
}
