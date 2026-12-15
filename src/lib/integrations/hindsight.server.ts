import type { MemoryRef } from "../ai-analysis";
import type { MemoryItem } from "../memory-text";
import { providerFetch } from "./http.server";
import type { MemoryProvider } from "./providers";

/** All of this app's memories live in one Hindsight memory bank. */
export const MEMORY_BANK = "product-failure-detective";
const BANK_PATH = `/v1/default/banks/${MEMORY_BANK}`;

const RETAIN_MISSION =
  "Extract facts about product quality problems: which product and manufacturing batch a complaint concerns, the symptom the customer described, and for investigations the findings, whether the conclusion was a confirmed defect, a false alarm or still unresolved, which corrective action was taken and whether it worked. Keep complaint and investigation reference numbers.";
const REFLECT_MISSION =
  "You are the memory of a product quality team. Answer from remembered complaints and investigations. Distinguish clearly between confirmed defects, false alarms and unresolved suspicions, and never present an unverified suspicion as a confirmed defect. Mention which corrective actions worked.";

interface RawFact {
  id?: string | null;
  text: string;
  type?: string | null;
  occurred_start?: string | null;
  mentioned_at?: string | null;
  document_id?: string | null;
  tags?: string[] | null;
}

function toRef(fact: RawFact, index: number): MemoryRef {
  const doc = fact.document_id ?? null;
  const tags = fact.tags ?? [];
  const source =
    tags.includes("investigation") || doc?.startsWith("investigation-")
      ? "investigation"
      : tags.includes("complaint") || doc?.startsWith("complaint-")
        ? "complaint"
        : "other";
  return {
    id: fact.id ?? `memory-${index}`,
    text: fact.text,
    type: fact.type ?? null,
    occurredAt: fact.occurred_start ?? fact.mentioned_at ?? null,
    documentId: doc,
    source,
  };
}

export async function ensureBank(): Promise<void> {
  await providerFetch("hindsight", BANK_PATH, {
    method: "PUT",
    body: { retain_mission: RETAIN_MISSION, reflect_mission: REFLECT_MISSION },
  });
}

export async function pingHindsight(): Promise<void> {
  await providerFetch("hindsight", "/v1/default/banks", { method: "GET" });
}

export const hindsight: MemoryProvider = {
  async retain(items) {
    if (items.length === 0) return;
    // Wait for extraction to finish before callers mark records as memory-synced.
    // async=true only acknowledges queueing and could otherwise hide failed ingestion.
    await providerFetch("hindsight", `${BANK_PATH}/memories`, { method: "POST", body: { items, async: false } }, 60_000);
  },

  async recall(query, tags) {
    const data = (await providerFetch("hindsight", `${BANK_PATH}/memories/recall`, {
      method: "POST",
      body: { query: query.slice(0, 1200), budget: "mid", max_tokens: 2048, tags, tags_match: "any_strict" },
    })) as { results?: RawFact[] };
    return (data.results ?? []).slice(0, 10).map(toRef);
  },

  async reflect(query) {
    const data = (await providerFetch(
      "hindsight",
      `${BANK_PATH}/reflect`,
      { method: "POST", body: { query, budget: "low", max_tokens: 1200, include: { facts: {} } } },
      60_000,
    )) as { text?: string; based_on?: { memories?: RawFact[] } | null };
    return { text: data.text ?? "", sources: (data.based_on?.memories ?? []).slice(0, 12).map(toRef) };
  },
};

export type { MemoryItem };
