import { useQuery } from "@tanstack/react-query";
import { Camera, FilePlus2, Image as ImageIcon, Loader2, Video, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  addEvidenceFiles,
  EVIDENCE_ACCEPT,
  EVIDENCE_BUCKET,
  formatBytes,
  isEvidenceImage,
  parseStoredRelevance,
  RELEVANCE_LABELS,
  type EvidenceFileLike,
} from "@/lib/evidence";

export function ComplaintEvidencePicker({
  files,
  onChange,
  disabled = false,
}: {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
}) {
  const add = (incoming: FileList | null) => {
    if (!incoming) return;
    const result = addEvidenceFiles(files, Array.from(incoming));
    onChange(result.files);
    result.errors.forEach((error) => {
      // Keep file validation close to the control without blocking complaint submission.
      window.setTimeout(() => alert(error), 0);
    });
  };

  return (
    <section className="grid gap-3 rounded-xl border border-dashed bg-muted/20 p-4">
      <div>
        <p className="flex items-center gap-2 text-sm font-semibold">
          <ImageIcon className="size-4 text-primary" /> Attach visual evidence <span className="font-normal text-muted-foreground">(optional)</span>
        </p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          Photos help us understand the issue. You can select files or take a photo. Up to 5 files; photos up to 8 MB and videos up to 25 MB.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <label className={`inline-flex cursor-pointer items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium transition-colors hover:bg-accent ${disabled ? "pointer-events-none opacity-50" : ""}`}>
          <FilePlus2 className="size-4" /> Select files
          <input
            className="sr-only"
            type="file"
            multiple
            accept={EVIDENCE_ACCEPT}
            disabled={disabled}
            onChange={(event) => { add(event.currentTarget.files); event.currentTarget.value = ""; }}
          />
        </label>
        <label className={`inline-flex cursor-pointer items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium transition-colors hover:bg-accent ${disabled ? "pointer-events-none opacity-50" : ""}`}>
          <Camera className="size-4" /> Take a photo
          <input
            className="sr-only"
            type="file"
            accept="image/*"
            capture="environment"
            disabled={disabled}
            onChange={(event) => { add(event.currentTarget.files); event.currentTarget.value = ""; }}
          />
        </label>
      </div>
      {files.length ? (
        <ul className="grid gap-2">
          {files.map((file, index) => (
            <li key={`${file.name}-${file.lastModified}-${index}`} className="flex min-w-0 items-center gap-2 rounded-lg border bg-background p-2">
              {file.type.startsWith("video/") ? <Video className="size-4 shrink-0 text-muted-foreground" /> : <ImageIcon className="size-4 shrink-0 text-muted-foreground" />}
              <span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(file.size)}</span>
              <Button type="button" size="icon" variant="ghost" className="size-7 shrink-0" disabled={disabled} aria-label={`Remove ${file.name}`} onClick={() => onChange(files.filter((_, i) => i !== index))}>
                <X className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-[11px] leading-4 text-muted-foreground">
        Evidence is optional. You can still submit your complaint without a photo or video. A photo cannot prove purchase or confirm a defect.
      </p>
    </section>
  );
}

type EvidenceRow = {
  id: string;
  original_filename: string;
  mime_type: string;
  file_size: number;
  ai_relevance: unknown;
  signedUrl: string | null;
};

export function ComplaintEvidenceGallery({ complaintId }: { complaintId: string }) {
  const { data, isPending, isError } = useQuery({
    queryKey: ["complaint-evidence", complaintId],
    queryFn: async (): Promise<EvidenceRow[]> => {
      const { data: rows, error } = await supabase
        .from("complaint_evidence")
        .select("id, original_filename, mime_type, file_size, ai_relevance, storage_path")
        .eq("complaint_id", complaintId)
        .order("created_at", { ascending: true });
      if (error) throw new Error("Complaint evidence could not be loaded.");
      return Promise.all((rows ?? []).map(async (row) => {
        const { data: signed } = await supabase.storage.from(EVIDENCE_BUCKET).createSignedUrl(row.storage_path, 300);
        return { ...row, signedUrl: signed?.signedUrl ?? null };
      }));
    },
    enabled: Boolean(complaintId),
  });

  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold">Customer visual evidence</h3>
        <p className="mt-1 text-xs text-muted-foreground">Private files submitted with this complaint. AI screening is preliminary and does not verify purchase or prove a defect.</p>
      </div>
      {isPending ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading evidence…</p> : null}
      {isError ? <p className="text-sm text-destructive">Evidence could not be loaded. Check the storage access policies.</p> : null}
      {!isPending && !isError && !data?.length ? <p className="text-sm text-muted-foreground">No visual evidence was attached to this complaint.</p> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {data?.map((item) => {
          const relevance = parseStoredRelevance(item.ai_relevance);
          return (
            <article key={item.id} className="min-w-0 overflow-hidden rounded-xl border bg-card">
              {item.signedUrl ? (
                isEvidenceImage(item.mime_type) ? (
                  <a href={item.signedUrl} target="_blank" rel="noreferrer" className="block bg-muted">
                    <img src={item.signedUrl} alt={item.original_filename} className="max-h-64 w-full object-contain" />
                  </a>
                ) : (
                  <video src={item.signedUrl} controls preload="metadata" className="max-h-64 w-full bg-black" />
                )
              ) : <div className="grid h-32 place-items-center bg-muted text-sm text-muted-foreground">Private preview unavailable</div>}
              <div className="space-y-1.5 p-3">
                <p className="truncate text-sm font-medium" title={item.original_filename}>{item.original_filename}</p>
                <p className="text-xs text-muted-foreground">{item.mime_type} · {formatBytes(item.file_size)}</p>
                {relevance ? (
                  <div className="rounded-lg bg-muted/50 p-2 text-xs">
                    <p className="font-semibold">{RELEVANCE_LABELS[relevance.relevance]}</p>
                    {relevance.observed_product ? <p className="mt-1 text-muted-foreground">Visible subject: {relevance.observed_product}</p> : null}
                    {relevance.reason ? <p className="mt-1 text-muted-foreground">{relevance.reason}</p> : null}
                    {relevance.visible_observations.length ? <ul className="mt-1 list-disc pl-4 text-muted-foreground">{relevance.visible_observations.map((note, i) => <li key={i}>{note}</li>)}</ul> : null}
                    <p className="mt-1 text-[10px] text-muted-foreground">Groq visual screening · {new Date(relevance.checked_at).toLocaleString()}</p>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">{item.mime_type.startsWith("video/") ? "Video saved for manual review." : "AI screening result unavailable; manual review required."}</p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
