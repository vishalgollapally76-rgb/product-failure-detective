/**
 * Rule-based pattern detection over stored complaints.
 *
 * This is deterministic text and count matching, not AI. It only ever produces
 * "possible defect" signals: a pattern becomes a confirmed defect solely through
 * a human conclusion recorded on an investigation (see alertVerdict).
 */
import type { Complaint, Investigation } from "./domain";
import { formatDate } from "./format";

export type SignalStrength = "low" | "medium" | "high";
export type EvidenceKind = "volume" | "similarity" | "recurrence" | "batch";

export interface Evidence {
  kind: EvidenceKind;
  title: string;
  detail: string;
}

export interface BatchShare {
  batchId: string;
  count: number;
  share: number;
}

export interface DefectAlert {
  key: string;
  productName: string;
  category: string;
  complaints: Complaint[];
  batches: BatchShare[];
  sharedTerms: string[];
  similarCount: number;
  monthsSpanned: number;
  firstSeen: string;
  lastSeen: string;
  score: number;
  signal: SignalStrength;
  evidence: Evidence[];
}

export const MIN_COMPLAINTS_FOR_ALERT = 3;
export const SIMILARITY_THRESHOLD = 0.25;

const STOPWORDS = new Set(
  "the a an and or but of to in on at for from with without after before while when whenever it its is are was were be been has have had does do did not no any more only very too my our i we they this that there then than so as by into out up down off over under again once twice about every each all some also just even still since can will would could should comes come came get gets got set use used using unit machine product".split(
    " ",
  ),
);

function stem(word: string): string {
  const stripped = word.replace(/(ing|ed|es|s)$/, "");
  return stripped.length >= 3 ? stripped : word;
}

export function tokenize(text: string): Set<string> {
  const out = new Set<string>();
  for (const raw of text.toLowerCase().split(/[^a-z0-9]+/)) {
    if (raw.length < 3 || STOPWORDS.has(raw)) continue;
    out.add(stem(raw));
  }
  return out;
}

export function similarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const t of a) if (b.has(t)) shared += 1;
  return shared / (a.size + b.size - shared);
}

export function patternKey(productName: string, category: string): string {
  return `${productName.trim().toLowerCase()}||${category.trim().toLowerCase()}`;
}

function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

function monthLabel(key: string): string {
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const idx = Number(key.slice(5, 7)) - 1;
  return `${names[idx] ?? key} ${key.slice(0, 4)}`;
}

export function detectAlerts(complaints: Complaint[]): DefectAlert[] {
  const groups = new Map<string, Complaint[]>();
  for (const c of complaints) {
    const key = patternKey(c.product_name, c.category);
    const list = groups.get(key);
    if (list) list.push(c);
    else groups.set(key, [c]);
  }

  const alerts: DefectAlert[] = [];
  for (const [key, group] of groups) {
    if (group.length < MIN_COMPLAINTS_FOR_ALERT) continue;
    const sorted = [...group].sort((a, b) => b.submitted_on.localeCompare(a.submitted_on));
    const first = sorted[sorted.length - 1];
    const last = sorted[0];
    if (!first || !last) continue;
    const n = sorted.length;

    // Batch distribution
    const batchCounts = new Map<string, number>();
    for (const c of sorted) batchCounts.set(c.batch_id, (batchCounts.get(c.batch_id) ?? 0) + 1);
    const batches: BatchShare[] = [...batchCounts]
      .map(([batchId, count]) => ({ batchId, count, share: count / n }))
      .sort((a, b) => b.count - a.count);

    // Wording similarity
    const tokens = sorted.map((c) => tokenize(c.description));
    const hasSimilar = new Array<boolean>(n).fill(false);
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        const a = tokens[i];
        const b = tokens[j];
        if (a && b && similarity(a, b) >= SIMILARITY_THRESHOLD) {
          hasSimilar[i] = true;
          hasSimilar[j] = true;
        }
      }
    }
    const similarCount = hasSimilar.filter(Boolean).length;
    const termCounts = new Map<string, number>();
    for (const set of tokens) for (const t of set) termCounts.set(t, (termCounts.get(t) ?? 0) + 1);
    // Show each repeated term as the shortest real word that produced it.
    const display = new Map<string, string>();
    for (const c of sorted) {
      for (const raw of c.description.toLowerCase().split(/[^a-z0-9]+/)) {
        if (raw.length < 3 || STOPWORDS.has(raw)) continue;
        const key = stem(raw);
        const seen = display.get(key);
        if (!seen || raw.length < seen.length) display.set(key, raw);
      }
    }
    const sharedTerms = [...termCounts]
      .filter(([, count]) => count / n >= 0.5)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([t]) => display.get(t) ?? t);

    // Recurrence over time
    const months = [...new Set(sorted.map((c) => c.submitted_on.slice(0, 7)))].sort();

    const evidence: Evidence[] = [
      {
        kind: "volume",
        title: `${n} complaints share this product and issue`,
        detail: `Received between ${formatDate(first.submitted_on)} and ${formatDate(last.submitted_on)}.`,
      },
    ];
    let score = Math.min(n, 8);

    if (similarCount >= 2) {
      evidence.push({
        kind: "similarity",
        title: `${similarCount} of ${n} complaints use closely matching wording`,
        detail: sharedTerms.length
          ? `Terms repeated across most reports: ${sharedTerms.join(", ")}.`
          : "Descriptions overlap, with no single term repeated in most reports.",
      });
      if (similarCount / n >= 0.5) score += 2;
    }

    if (months.length >= 2) {
      evidence.push({
        kind: "recurrence",
        title: `Recurring across ${months.length} separate months`,
        detail: `Reported in ${months.map(monthLabel).join(", ")}.`,
      });
      score += 1;
    }

    const top = batches[0];
    const multi = batches.filter((b) => b.count >= 2);
    if (top && top.count >= 3 && top.share >= 0.6) {
      evidence.push({
        kind: "batch",
        title: `${top.count} of ${n} complaints (${pct(top.share)}) come from batch ${top.batchId}`,
        detail: "The reports are concentrated in one manufacturing batch, which may point to a batch-specific cause.",
      });
      score += 2;
    } else if (multi.length >= 2) {
      evidence.push({
        kind: "batch",
        title: `Appears in batches ${multi.map((b) => b.batchId).join(" and ")}`,
        detail: `The same issue is reported across ${multi.length} manufacturing batches, which may point to a shared component or process.`,
      });
      score += 1;
    }

    const signal: SignalStrength = score >= 9 ? "high" : score >= 6 ? "medium" : "low";
    alerts.push({
      key,
      productName: last.product_name,
      category: last.category,
      complaints: sorted,
      batches,
      sharedTerms,
      similarCount,
      monthsSpanned: months.length,
      firstSeen: first.submitted_on,
      lastSeen: last.submitted_on,
      score,
      signal,
      evidence,
    });
  }
  return alerts.sort((a, b) => b.score - a.score || b.lastSeen.localeCompare(a.lastSeen));
}

/** Other complaints whose wording closely matches the given one, most similar first. */
export function findSimilarComplaints(target: Complaint, all: Complaint[], limit = 5) {
  const t = tokenize(target.description);
  return all
    .filter((c) => c.id !== target.id)
    .map((c) => ({ complaint: c, score: similarity(t, tokenize(c.description)) }))
    .filter((x) => x.score >= SIMILARITY_THRESHOLD)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** The most recently opened investigation for the same product and issue category. */
export function linkedInvestigation(
  alert: Pick<DefectAlert, "key">,
  investigations: Investigation[],
): Investigation | undefined {
  return investigations
    .filter((i) => patternKey(i.product_name, i.category) === alert.key)
    .sort((a, b) => b.opened_at.localeCompare(a.opened_at))[0];
}

export type AlertVerdict = "unverified" | "confirmed" | "ruled_out";

/**
 * How a detected pattern may be labelled. Without an investigation that a person
 * concluded as a confirmed defect, a pattern is always "unverified".
 */
export function alertVerdict(investigation?: Pick<Investigation, "verification"> | null): {
  verdict: AlertVerdict;
  label: string;
} {
  if (investigation?.verification === "confirmed_defect") {
    return { verdict: "confirmed", label: "Confirmed by investigation" };
  }
  if (investigation?.verification === "not_a_defect") {
    return { verdict: "ruled_out", label: "Ruled out by investigation" };
  }
  return { verdict: "unverified", label: "Possible defect · Unverified" };
}
