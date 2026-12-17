import { useState, type ChangeEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, CheckCircle2, Eye, ImagePlus, Loader2, ScanSearch, Sparkles, Upload, X } from "lucide-react";
import { PageError, PageHeader, PagePending, Panel } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { analyseProductImage } from "@/lib/ai.functions";
import { SAMPLE_FAILURE_IMAGES, type SampleFailureImageId } from "@/lib/visual-inspection";

export const Route = createFileRoute("/_authenticated/visual-inspection")({
  head: () => ({
    meta: [
      { title: "AI Visual Inspection — Product Failure Detective" },
      { name: "description", content: "Demonstrate real Groq vision analysis on product-failure photographs." },
    ],
  }),
  pendingComponent: PagePending,
  errorComponent: PageError,
  component: VisualInspectionPage,
});

type SelectedImage =
  | { kind: "sample"; sampleId: SampleFailureImageId; previewUrl: string; title: string }
  | { kind: "upload"; dataUrl: string; previewUrl: string; title: string };

function VisualInspectionPage() {
  const runAnalysis = useServerFn(analyseProductImage);
  const [selected, setSelected] = useState<SelectedImage | null>(null);
  const [productContext, setProductContext] = useState("");
  const [issueContext, setIssueContext] = useState("");
  const [fileError, setFileError] = useState<string | null>(null);

  const analysis = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error("Choose a sample photograph or upload an image first.");
      const result = await runAnalysis({
        data: {
          ...(selected.kind === "sample" ? { sampleId: selected.sampleId } : { imageDataUrl: selected.dataUrl }),
          productContext: productContext.trim(),
          issueContext: issueContext.trim(),
        },
      });
      if (!result.ok) throw new Error(result.error);
      return result;
    },
  });

  const chooseSample = (sample: (typeof SAMPLE_FAILURE_IMAGES)[number]) => {
    setSelected({ kind: "sample", sampleId: sample.id, previewUrl: sample.imageUrl, title: sample.title });
    setFileError(null);
    analysis.reset();
  };

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setFileError("Choose a JPG, PNG or WEBP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFileError("The image must be 5 MB or smaller.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setFileError("The image could not be read. Please try another file.");
        return;
      }
      setSelected({ kind: "upload", dataUrl: reader.result, previewUrl: reader.result, title: file.name });
      setFileError(null);
      analysis.reset();
    };
    reader.onerror = () => setFileError("The image could not be read. Please try another file.");
    reader.readAsDataURL(file);
  };

  const selectedSample = selected?.kind === "sample"
    ? SAMPLE_FAILURE_IMAGES.find((sample) => sample.id === selected.sampleId)
    : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Visual Inspection"
        description="Run a live Groq vision analysis on a sample product-failure photograph or an image you upload."
      />

      <section className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-12 -top-12 size-48 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              <Sparkles className="size-4" /> GROQ VISION · LIVE ANALYSIS
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Turn product photos into actionable observations.</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Select a demonstration image, run the vision model and review what it can actually observe. No prewritten analysis is shown.
            </p>
          </div>
          <div className="grid size-16 shrink-0 place-items-center self-start rounded-2xl border bg-background/80 text-primary sm:self-center">
            <ScanSearch className="size-8" />
          </div>
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,0.85fr)]">
        <Panel title="1. Choose an inspection image" description="Use a clearly labelled public-domain sample for your presentation, or upload your own photograph.">
          <div className="grid gap-3 sm:grid-cols-2">
            {SAMPLE_FAILURE_IMAGES.map((sample) => (
              <div key={sample.id} className={`overflow-hidden rounded-xl border transition hover:border-primary/60 hover:shadow-md ${selected?.kind === "sample" && selected.sampleId === sample.id ? "border-primary ring-2 ring-primary/20" : "border-border"}`}>
                <button
                  type="button"
                  onClick={() => chooseSample(sample)}
                  className="group block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-pressed={selected?.kind === "sample" && selected.sampleId === sample.id}
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                    <img src={sample.imageUrl} alt={sample.title} className="size-full object-cover transition duration-500 group-hover:scale-[1.03]" loading="lazy" />
                    {selected?.kind === "sample" && selected.sampleId === sample.id ? (
                      <span className="absolute right-2 top-2 rounded-full bg-primary px-2 py-1 text-[10px] font-semibold text-primary-foreground">Selected</span>
                    ) : null}
                  </div>
                  <div className="space-y-1 p-3">
                    <p className="text-sm font-semibold text-foreground">{sample.title}</p>
                    <p className="text-xs text-muted-foreground">{sample.description}</p>
                  </div>
                </button>
                <div className="px-3 pb-3">
                  <a href={sample.sourceUrl} target="_blank" rel="noreferrer" className="text-[11px] text-primary underline underline-offset-2">
                    Image source · {sample.attribution}
                  </a>
                </div>
              </div>
            ))}
          </div>

          <div className="my-5 flex items-center gap-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            <span className="h-px flex-1 bg-border" /> OR UPLOAD YOUR OWN <span className="h-px flex-1 bg-border" />
          </div>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/25 px-4 py-6 text-center transition hover:border-primary/50 hover:bg-primary/5">
            <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><Upload className="size-5" /></span>
            <span className="text-sm font-semibold text-foreground">Choose a product photograph</span>
            <span className="text-xs text-muted-foreground">JPG, PNG or WEBP · up to 5 MB</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={chooseFile} />
          </label>
          {fileError ? <p role="alert" className="mt-2 text-sm text-destructive">{fileError}</p> : null}
          {selected?.kind === "upload" ? (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border bg-muted/30 p-3">
              <span className="flex min-w-0 items-center gap-2 text-sm"><ImagePlus className="size-4 shrink-0 text-primary" /><span className="truncate">{selected.title}</span></span>
              <Button type="button" size="sm" variant="ghost" onClick={() => { setSelected(null); analysis.reset(); }}><X className="size-4" /> Clear</Button>
            </div>
          ) : null}
        </Panel>

        <Panel title="2. Inspection context" description="Optional context helps Groq focus its visual observations.">
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="visual-product">Product / model</Label>
              <Input id="visual-product" value={productContext} onChange={(event) => setProductContext(event.target.value)} maxLength={100} placeholder="e.g. NovaBook N14" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="visual-issue">Reported issue</Label>
              <Textarea id="visual-issue" rows={4} value={issueContext} onChange={(event) => setIssueContext(event.target.value)} maxLength={800} placeholder="e.g. Dark patches and abnormal display output." />
            </div>
            <Button className="w-full" disabled={!selected || analysis.isPending} onClick={() => analysis.mutate()}>
              {analysis.isPending ? <Loader2 className="animate-spin" /> : <Eye />}
              {analysis.isPending ? "Groq is inspecting the image…" : "Analyse image with Groq"}
            </Button>
            <p className="text-xs leading-5 text-muted-foreground">
              The image is sent to Groq for this request. This showcase does not save the image or analysis as a customer complaint.
            </p>
          </div>
        </Panel>
      </div>

      {selected ? (
        <Panel title="Selected evidence" description={selected.kind === "sample" ? "Public-domain demonstration photograph · not a real customer submission." : "Uploaded image · temporary preview for this inspection."}>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="overflow-hidden rounded-xl border bg-muted">
              <img src={selected.previewUrl} alt={selected.title} className="max-h-[420px] w-full object-contain" />
            </div>
            <div className="flex flex-col justify-center gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground"><CheckCircle2 className="size-4 text-primary" /> Image ready for inspection</div>
              <p className="text-sm leading-6 text-muted-foreground">{selected.title}</p>
              {selectedSample ? <a className="text-xs text-primary underline underline-offset-2" href={selectedSample.sourceUrl} target="_blank" rel="noreferrer">View original photograph and licence</a> : null}
              <p className="text-xs text-muted-foreground">AI output will appear below after the live analysis completes.</p>
            </div>
          </div>
        </Panel>
      ) : null}

      {analysis.isError ? (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
          <div><p className="font-semibold text-foreground">Visual analysis could not be completed</p><p className="mt-1 text-muted-foreground">{analysis.error instanceof Error ? analysis.error.message : "Please try again."}</p></div>
        </div>
      ) : null}

      {analysis.data ? (
        <Panel title="3. Groq visual inspection report" description={`Live response from ${analysis.data.model} · ${analysis.data.sourceLabel}`}>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-primary/30 bg-primary/5 px-2.5 py-1 text-xs font-semibold text-primary">AI-generated observations</span>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${analysis.data.analysis.visual_severity === "high" ? "bg-destructive/10 text-destructive" : analysis.data.analysis.visual_severity === "unclear" ? "bg-muted text-muted-foreground" : "bg-warning/10 text-warning"}`}>
                Visual severity: {analysis.data.analysis.visual_severity}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border p-4 sm:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">What Groq can see</p>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-foreground">
                  {analysis.data.analysis.observations.map((item, index) => <li key={index}>{item}</li>)}
                </ul>
              </div>
              <div className="rounded-xl border p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Possible issue</p>
                <p className="mt-2 text-sm leading-6 text-foreground">{analysis.data.analysis.likely_issue || "No clear issue could be identified from this image."}</p>
              </div>
              <div className="rounded-xl border p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Affected area</p>
                <p className="mt-2 text-sm leading-6 text-foreground">{analysis.data.analysis.affected_component || "Not clear from the photograph."}</p>
              </div>
              <div className="rounded-xl border p-4 sm:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Recommended physical checks</p>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6 text-foreground">
                  {analysis.data.analysis.recommended_checks.map((item, index) => <li key={index}>{item}</li>)}
                </ul>
              </div>
              <div className="rounded-xl border border-warning/30 bg-warning/5 p-4 sm:col-span-2">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-foreground"><AlertTriangle className="size-4 text-warning" /> What the image cannot prove</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{analysis.data.analysis.limitations}</p>
                <p className="mt-2 text-xs font-medium text-muted-foreground">This is a visual screening result only. It does not authenticate the photo, verify purchase or batch, establish the cause, or confirm a manufacturing defect.</p>
              </div>
            </div>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
