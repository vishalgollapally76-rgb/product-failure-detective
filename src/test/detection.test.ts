import { describe, expect, it } from "vitest";
import { alertVerdict, detectAlerts, findSimilarComplaints } from "@/lib/detection";
import { statusError, verificationError, type Complaint } from "@/lib/domain";
import { complaintMovements } from "@/lib/analytics";

let n = 0;
function complaint(over: Partial<Complaint>): Complaint {
  n += 1;
  return {
    id: `id-${n}`,
    reference: `CMP-${n}`,
    customer_name: "Test Customer",
    product_name: "Kettle K1",
    batch_id: "K-01",
    category: "Overheating",
    description: "The base gets very hot while boiling water",
    submitted_on: "2026-11-01",
    created_by: null,
    created_at: "2026-11-01T00:00:00Z",
    is_sample: false,
    ai_triage: null,
    memory_synced_at: null,
    ...over,
  };
}

describe("defect detection rules", () => {
  it("raises no alert for fewer than three complaints on the same product and issue", () => {
    expect(detectAlerts([complaint({}), complaint({})])).toHaveLength(0);
  });

  it("raises one alert for three complaints on the same product and issue", () => {
    const alerts = detectAlerts([complaint({}), complaint({}), complaint({}), complaint({ product_name: "Toaster T2" })]);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]?.complaints).toHaveLength(3);
  });

  it("reports a batch link when most complaints come from one batch", () => {
    const alerts = detectAlerts([
      complaint({ batch_id: "K-02" }),
      complaint({ batch_id: "K-02" }),
      complaint({ batch_id: "K-02" }),
      complaint({ batch_id: "K-01" }),
    ]);
    expect(alerts[0]?.evidence.find((e) => e.kind === "batch")?.title).toContain("K-02");
  });

  it("reports recurrence when complaints span separate months", () => {
    const alerts = detectAlerts([
      complaint({ submitted_on: "2026-09-10" }),
      complaint({ submitted_on: "2026-10-10" }),
      complaint({ submitted_on: "2026-11-10" }),
    ]);
    expect(alerts[0]?.monthsSpanned).toBe(3);
    expect(alerts[0]?.evidence.some((e) => e.kind === "recurrence")).toBe(true);
  });

  it("finds complaints with similar wording and ignores unrelated ones", () => {
    const target = complaint({ description: "Water leaks from the base of the tank" });
    const close = complaint({ description: "The tank leaks water from the base seal" });
    const far = complaint({ description: "Screen flickers at low brightness" });
    const found = findSimilarComplaints(target, [target, close, far]).map((x) => x.complaint.id);
    expect(found).toEqual([close.id]);
  });
});

describe("a pattern is never labelled a confirmed defect without a conclusion", () => {
  it("labels a pattern with no investigation as unverified", () => {
    expect(alertVerdict(undefined).verdict).toBe("unverified");
  });

  it("labels a pattern under an unconcluded investigation as unverified", () => {
    expect(alertVerdict({ verification: "unverified" }).verdict).toBe("unverified");
  });

  it("labels a pattern as confirmed only when the investigation concluded so", () => {
    expect(alertVerdict({ verification: "confirmed_defect" }).verdict).toBe("confirmed");
    expect(alertVerdict({ verification: "not_a_defect" }).verdict).toBe("ruled_out");
  });

  it("refuses a conclusion while no finding is recorded", () => {
    expect(verificationError("confirmed_defect", 0)).not.toBeNull();
    expect(verificationError("confirmed_defect", 1)).toBeNull();
    expect(verificationError("unverified", 0)).toBeNull();
  });

  it("refuses to resolve an investigation with no solution or outcome", () => {
    expect(statusError("resolved", "", " ")).not.toBeNull();
    expect(statusError("resolved", "Replaced gasket", "")).toBeNull();
    expect(statusError("in_progress", "", "")).toBeNull();
  });
});


describe("complaint movement radar", () => {
  it("flags a rising product/category count across consecutive 30-day windows", () => {
    const rows = [
      complaint({ submitted_on: "2026-10-25", product_name: "NovaBook N14" }),
      complaint({ submitted_on: "2026-12-01", product_name: "NovaBook N14" }),
      complaint({ submitted_on: "2026-12-10", product_name: "NovaBook N14" }),
    ];
    const movement = complaintMovements(rows, "2026-12-17");
    expect(movement).toHaveLength(1);
    expect(movement[0]).toMatchObject({ productName: "NovaBook N14", currentCount: 2, previousCount: 1, change: 100 });
  });

  it("labels a newly appearing pattern without inventing a percentage increase", () => {
    const rows = [
      complaint({ submitted_on: "2026-12-02", product_name: "NovaBook N14" }),
      complaint({ submitted_on: "2026-12-12", product_name: "NovaBook N14" }),
    ];
    const movement = complaintMovements(rows, "2026-12-17");
    expect(movement[0]?.previousCount).toBe(0);
    expect(movement[0]?.change).toBeNull();
  });

  it("does not flag stable or declining patterns or records outside the 60-day window", () => {
    const rows = [
      complaint({ submitted_on: "2026-09-01", product_name: "NovaBook N14" }),
      complaint({ submitted_on: "2026-11-01", product_name: "NovaBook N14" }),
      complaint({ submitted_on: "2026-11-02", product_name: "NovaBook N14" }),
      complaint({ submitted_on: "2026-12-02", product_name: "NovaBook N14" }),
      complaint({ submitted_on: "2026-12-03", product_name: "NovaBook N14" }),
      complaint({ submitted_on: "2026-08-01", product_name: "NovaBook N14" }),
    ];
    expect(complaintMovements(rows, "2026-12-17")).toHaveLength(0);
  });
});
