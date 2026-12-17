import { describe, expect, it } from "vitest";
import { visualInspectionSchema } from "../lib/ai-analysis";

describe("visual inspection response validation", () => {
  it("accepts a structured visual report", () => {
    const result = visualInspectionSchema.parse({
      observations: ["A dark irregular area is visible on the display."],
      likely_issue: "Possible display panel damage",
      affected_component: "LCD panel",
      visual_severity: "moderate",
      limitations: "The image cannot establish the cause or confirm a manufacturing defect.",
      recommended_checks: ["Inspect the panel under controlled lighting."],
    });
    expect(result.observations).toHaveLength(1);
    expect(result.visual_severity).toBe("moderate");
  });

  it("uses a cautious default when severity is not recognised", () => {
    const result = visualInspectionSchema.parse({
      observations: [],
      likely_issue: "",
      affected_component: "",
      visual_severity: "certainly defective",
      limitations: "",
      recommended_checks: [],
    });
    expect(result.visual_severity).toBe("unclear");
  });
});
