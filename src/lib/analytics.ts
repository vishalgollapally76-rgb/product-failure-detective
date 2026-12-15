import type { DefectAlert } from "./detection";
import type { Complaint } from "./domain";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function monthName(key: string): string {
  return `${MONTHS[Number(key.slice(5, 7)) - 1] ?? key} ${key.slice(2, 4)}`;
}

/** Consecutive month keys (YYYY-MM) ending at the given month. */
export function lastMonths(endKey: string, count: number): string[] {
  let year = Number(endKey.slice(0, 4));
  let month = Number(endKey.slice(5, 7));
  const keys: string[] = [];
  for (let i = 0; i < count; i += 1) {
    keys.unshift(`${year}-${String(month).padStart(2, "0")}`);
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  return keys;
}

export function countBy(complaints: Complaint[], pick: (c: Complaint) => string) {
  const counts = new Map<string, number>();
  for (const c of complaints) counts.set(pick(c), (counts.get(pick(c)) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

export interface MonthlyStat {
  key: string;
  month: string;
  count: number;
  products: number;
  topCategory: string;
}

export function monthlyStats(complaints: Complaint[], endKey: string, months = 6): MonthlyStat[] {
  return lastMonths(endKey, months).map((key) => {
    const rows = complaints.filter((c) => c.submitted_on.startsWith(key));
    return {
      key,
      month: monthName(key),
      count: rows.length,
      products: new Set(rows.map((c) => c.product_name)).size,
      topCategory: countBy(rows, (c) => c.category)[0]?.name ?? "—",
    };
  });
}

/** Monthly complaint counts for the most reported batches, one row per month. */
export function batchTrends(complaints: Complaint[], endKey: string, months = 6, topN = 5) {
  const batches = countBy(complaints, (c) => c.batch_id)
    .slice(0, topN)
    .map((b) => b.name);
  const rows = lastMonths(endKey, months).map((key) => {
    const row: Record<string, string | number> = { month: monthName(key) };
    for (const b of batches) {
      row[b] = complaints.filter((c) => c.batch_id === b && c.submitted_on.startsWith(key)).length;
    }
    return row;
  });
  return { batches, rows };
}

export interface BatchRisk {
  batchId: string;
  productName: string;
  category: string;
  count: number;
  share: number;
  level: "high" | "elevated";
}

/**
 * Batches that carry repeated complaints inside a detected pattern. "High" means
 * three or more complaints and at least 60% of the pattern come from that batch.
 * This ranks where to look first; it does not say the batch is faulty.
 */
export function batchRisks(alerts: DefectAlert[]): BatchRisk[] {
  const risks: BatchRisk[] = [];
  for (const alert of alerts) {
    for (const b of alert.batches) {
      if (b.count < 2) continue;
      risks.push({
        batchId: b.batchId,
        productName: alert.productName,
        category: alert.category,
        count: b.count,
        share: b.share,
        level: b.count >= 3 && b.share >= 0.6 ? "high" : "elevated",
      });
    }
  }
  return risks.sort((a, b) => (a.level === b.level ? b.count - a.count : a.level === "high" ? -1 : 1));
}
