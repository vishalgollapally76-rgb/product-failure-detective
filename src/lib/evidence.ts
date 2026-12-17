/**
 * Rules for the photos and short videos a customer may attach to a complaint, and
 * the shape of the AI relevance check on each photo. Safe to import in the browser.
 */
import { z } from "zod";

export const EVIDENCE_BUCKET = "complaint-evidence";
export const MAX_EVIDENCE_FILES = 5;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 25 * 1024 * 1024;

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const VIDEO_TYPES: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" };

export const EVIDENCE_ACCEPT = [...Object.keys(IMAGE_TYPES), ...Object.keys(VIDEO_TYPES)].join(",");

export function isEvidenceImage(mimeType: string): boolean {
  return mimeType in IMAGE_TYPES;
}

export function isEvidenceVideo(mimeType: string): boolean {
  return mimeType in VIDEO_TYPES;
}

export function evidenceExtension(mimeType: string): string | null {
  return IMAGE_TYPES[mimeType] ?? VIDEO_TYPES[mimeType] ?? null;
}

export interface EvidenceFileLike {
  name: string;
  type: string;
  size: number;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Why one file cannot be attached, or null when it can. */
export function evidenceFileError(file: EvidenceFileLike): string | null {
  if (file.size <= 0) return `"${file.name}" is empty.`;
  if (isEvidenceImage(file.type)) {
    return file.size > MAX_IMAGE_BYTES ? `"${file.name}" is ${formatBytes(file.size)}. Photos can be up to 8 MB.` : null;
  }
  if (isEvidenceVideo(file.type)) {
    return file.size > MAX_VIDEO_BYTES ? `"${file.name}" is ${formatBytes(file.size)}. Videos can be up to 25 MB.` : null;
  }
  return `"${file.name}" is not a supported file. Use JPG, PNG or WEBP photos, or MP4, MOV or WEBM videos.`;
}

/** Adds the acceptable files, up to the limit, and says why each of the others was left out. */
export function addEvidenceFiles<T extends EvidenceFileLike>(current: T[], incoming: T[]): { files: T[]; errors: string[] } {
  const files = [...current];
  const errors: string[] = [];
  let overLimit = 0;
  for (const file of incoming) {
    const problem = evidenceFileError(file);
    if (problem) errors.push(problem);
    else if (files.length >= MAX_EVIDENCE_FILES) overLimit += 1;
    else files.push(file);
  }
  if (overLimit > 0) {
    errors.push(`You can attach up to ${MAX_EVIDENCE_FILES} files. ${overLimit} ${overLimit === 1 ? "file was" : "files were"} not added.`);
  }
  return { files, errors };
}

export const RELEVANCE_VALUES = ["relevant", "possibly_relevant", "unrelated", "uncertain"] as const;
export type Relevance = (typeof RELEVANCE_VALUES)[number];
export const RELEVANCE_ACTIONS = ["accept_for_review", "request_clearer_image", "flag_for_admin_review"] as const;
export type RelevanceAction = (typeof RELEVANCE_ACTIONS)[number];

export const RELEVANCE_LABELS: Record<Relevance, string> = {
  relevant: "Appears relevant",
  possibly_relevant: "Possibly relevant",
  unrelated: "May be unrelated",
  uncertain: "Uncertain",
};

export const RELEVANCE_ACTION_LABELS: Record<RelevanceAction, string> = {
  accept_for_review: "Accept for review",
  request_clearer_image: "Request a clearer image",
  flag_for_admin_review: "Flag for admin review",
};

const text = z.string().trim().catch("");

/** What the vision model answers. Anything unrecognised becomes the cautious value. */
export const relevanceSchema = z.object({
  relevance: z.enum(RELEVANCE_VALUES).catch("uncertain"),
  observed_product: text,
  visible_observations: z.array(z.string().trim().min(1)).catch([]),
  reason: text,
  suggested_action: z.enum(RELEVANCE_ACTIONS).catch("flag_for_admin_review"),
});
export type RelevanceAnswer = z.infer<typeof relevanceSchema>;

/**
 * A person, not the model, decides doubtful cases: an uncertain image always goes
 * to admin review, and an image judged unrelated is never simply accepted.
 */
export function sanitizeRelevance(raw: RelevanceAnswer): RelevanceAnswer {
  if (raw.relevance === "uncertain") return { ...raw, suggested_action: "flag_for_admin_review" };
  if (raw.relevance === "unrelated" && raw.suggested_action === "accept_for_review") {
    return { ...raw, suggested_action: "flag_for_admin_review" };
  }
  return raw;
}

export const storedRelevanceSchema = relevanceSchema.extend({ model: z.string(), checked_at: z.string() });
export type StoredRelevance = z.infer<typeof storedRelevanceSchema>;

export function parseStoredRelevance(value: unknown): StoredRelevance | null {
  if (value === null || value === undefined) return null;
  const parsed = storedRelevanceSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
