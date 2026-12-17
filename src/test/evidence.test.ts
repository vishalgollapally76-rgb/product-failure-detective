import { describe, expect, it } from "vitest";
import { addEvidenceFiles, evidenceFileError, relevanceSchema, sanitizeRelevance } from "@/lib/evidence";

const MB = 1024 * 1024;
const photo = (name: string, size = 2 * MB) => ({ name, type: "image/jpeg", size });

describe("evidence file rules", () => {
  it("accepts a photo of 8 MB and rejects a larger one", () => {
    expect(evidenceFileError(photo("ok.jpg", 8 * MB))).toBeNull();
    expect(evidenceFileError(photo("big.jpg", 8 * MB + 1))).toContain("up to 8 MB");
  });

  it("accepts a video of 25 MB and rejects a larger one", () => {
    expect(evidenceFileError({ name: "ok.mp4", type: "video/mp4", size: 25 * MB })).toBeNull();
    expect(evidenceFileError({ name: "big.mp4", type: "video/mp4", size: 25 * MB + 1 })).toContain("up to 25 MB");
  });

  it("rejects files that are not photos or videos", () => {
    expect(evidenceFileError({ name: "invoice.pdf", type: "application/pdf", size: MB })).toContain("not a supported file");
  });

  it("keeps at most 5 files and reports the ones left out", () => {
    const result = addEvidenceFiles(
      [photo("1.jpg"), photo("2.jpg"), photo("3.jpg")],
      [photo("4.jpg"), { name: "notes.txt", type: "text/plain", size: 10 }, photo("5.jpg"), photo("6.jpg")],
    );
    expect(result.files.map((f) => f.name)).toEqual(["1.jpg", "2.jpg", "3.jpg", "4.jpg", "5.jpg"]);
    expect(result.errors).toHaveLength(2);
    expect(result.errors[1]).toContain("up to 5 files");
  });
});

describe("image relevance check", () => {
  const answer = (over: Record<string, unknown>) =>
    relevanceSchema.parse({
      relevance: "relevant",
      observed_product: "Power bank",
      visible_observations: ["A swollen casing is visible."],
      reason: "The object matches the product in the complaint.",
      suggested_action: "accept_for_review",
      ...over,
    });

  it("treats an unrecognised verdict as uncertain", () => {
    expect(answer({ relevance: "proves the defect" }).relevance).toBe("uncertain");
  });

  it("always sends uncertain images to admin review", () => {
    expect(sanitizeRelevance(answer({ relevance: "uncertain", suggested_action: "accept_for_review" })).suggested_action).toBe(
      "flag_for_admin_review",
    );
  });

  it("never simply accepts an image judged unrelated", () => {
    expect(sanitizeRelevance(answer({ relevance: "unrelated", suggested_action: "accept_for_review" })).suggested_action).toBe(
      "flag_for_admin_review",
    );
    expect(sanitizeRelevance(answer({ relevance: "unrelated", suggested_action: "request_clearer_image" })).suggested_action).toBe(
      "request_clearer_image",
    );
  });

  it("leaves a relevant image accepted for review", () => {
    expect(sanitizeRelevance(answer({})).suggested_action).toBe("accept_for_review");
  });
});
