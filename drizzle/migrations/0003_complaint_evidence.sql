CREATE TABLE public.complaint_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id uuid NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  uploader_id uuid NOT NULL,
  storage_path text NOT NULL UNIQUE,
  original_filename text NOT NULL,
  mime_type text NOT NULL,
  file_size bigint NOT NULL,
  ai_relevance jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT complaint_evidence_filename_length CHECK (char_length(original_filename) BETWEEN 1 AND 255),
  CONSTRAINT complaint_evidence_type_and_size CHECK (
    (mime_type IN ('image/jpeg', 'image/png', 'image/webp') AND file_size BETWEEN 1 AND 8388608)
    OR (mime_type IN ('video/mp4', 'video/quicktime', 'video/webm') AND file_size BETWEEN 1 AND 26214400)
  )
);

CREATE INDEX complaint_evidence_complaint_id_idx ON public.complaint_evidence (complaint_id, created_at);
CREATE INDEX complaint_evidence_uploader_id_idx ON public.complaint_evidence (uploader_id);

GRANT SELECT, DELETE ON public.complaint_evidence TO authenticated;
GRANT INSERT (complaint_id, uploader_id, storage_path, original_filename, mime_type, file_size) ON public.complaint_evidence TO authenticated;
GRANT ALL ON public.complaint_evidence TO service_role;

ALTER TABLE public.complaint_evidence ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Uploaders read own evidence, admins read all" ON public.complaint_evidence
  FOR SELECT TO authenticated
  USING (
    uploader_id = (SELECT auth.uid())
    OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  );

CREATE POLICY "Users attach evidence to their own complaints" ON public.complaint_evidence
  FOR INSERT TO authenticated
  WITH CHECK (
    uploader_id = (SELECT auth.uid())
    AND complaint_id IN (SELECT c.id FROM public.complaints c WHERE c.created_by = (SELECT auth.uid()))
    AND storage_path LIKE ((SELECT auth.uid())::text || '/' || complaint_id::text || '/%')
  );

CREATE POLICY "Uploaders remove their own evidence" ON public.complaint_evidence
  FOR DELETE TO authenticated
  USING (uploader_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.limit_complaint_evidence()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (SELECT count(*) FROM public.complaint_evidence e WHERE e.complaint_id = NEW.complaint_id) >= 5 THEN
    RAISE EXCEPTION 'A complaint can have at most 5 evidence files.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.limit_complaint_evidence() FROM public, anon, authenticated;

CREATE TRIGGER complaint_evidence_limit
  BEFORE INSERT ON public.complaint_evidence
  FOR EACH ROW EXECUTE FUNCTION public.limit_complaint_evidence();

CREATE POLICY "Evidence: upload into own folder" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'complaint-evidence'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );

CREATE POLICY "Evidence: uploader or admin can view" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'complaint-evidence'
    AND (
      (storage.foldername(name))[1] = (SELECT auth.uid())::text
      OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
    )
  );

CREATE POLICY "Evidence: uploader can remove own files" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'complaint-evidence'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  );