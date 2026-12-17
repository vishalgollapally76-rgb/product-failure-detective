import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  analyseAlert,
  analyseComplaintEvidence as runComplaintEvidenceAnalysis,
  analyseProductImage as runProductImageAnalysis,
  answerCustomerQuestion,
  askMemory,
  extractComplaint,
  integrationStatus,
  processComplaint,
  rememberInvestigation,
  requireAdmin,
  syncMemory,
} from "./ai.server";

const idInput = z.object({ id: z.uuid() });

const visualInspectionInput = z.object({
  sampleId: z.enum(["laptop-screen-damage", "lcd-panel-damage"]).optional(),
  imageDataUrl: z.string().max(7_000_000).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/).optional(),
  productContext: z.string().trim().max(100).optional(),
  issueContext: z.string().trim().max(800).optional(),
}).superRefine((value, ctx) => {
  if (Boolean(value.sampleId) === Boolean(value.imageDataUrl)) {
    ctx.addIssue({ code: "custom", message: "Provide exactly one sample image or uploaded image." });
  }
});



export const processNewComplaint = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => idInput.parse(d))
  .handler(({ data, context }) => processComplaint(context.supabase, data.id));

export const analyseDefectAlert = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ key: z.string().min(3).max(240) }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return analyseAlert(context.supabase, data.key);
  });

export const saveInvestigationToMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => idInput.parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return rememberInvestigation(context.supabase, data.id);
  });

export const syncRecordsToMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.supabase, context.userId);
    return syncMemory(context.supabase);
  });

export const askHindsightMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ question: z.string().trim().min(5).max(500) }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return askMemory(data.question);
  });

export const extractComplaintFields = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ text: z.string().trim().min(15).max(4000) }).parse(d))
  .handler(({ data, context }) => extractComplaint(context.supabase, data.text));

export const getIntegrationStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(() => integrationStatus());

export const askCustomerAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ question: z.string().trim().min(2).max(500) }).parse(d))
  .handler(({ data, context }) => answerCustomerQuestion(context.supabase, context.userId, data.question));

export const analyseComplaintEvidence = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ complaintId: z.uuid(), evidenceId: z.uuid() }).parse(d))
  .handler(({ data, context }) =>
    runComplaintEvidenceAnalysis(context.supabase, context.userId, data),
  );

export const analyseProductImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => visualInspectionInput.parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.supabase, context.userId);
    return runProductImageAnalysis(data);
  });
