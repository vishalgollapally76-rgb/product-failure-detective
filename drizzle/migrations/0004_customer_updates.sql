CREATE TABLE public.complaint_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id uuid NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  update_type text NOT NULL CHECK (update_type IN ('under_review', 'more_information', 'in_progress', 'resolved', 'general')),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 3 AND 2000),
  customer_visible boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX complaint_updates_complaint_created_idx
  ON public.complaint_updates (complaint_id, created_at DESC);

GRANT SELECT, INSERT ON public.complaint_updates TO authenticated;
GRANT ALL ON public.complaint_updates TO service_role;

ALTER TABLE public.complaint_updates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read complaint updates"
  ON public.complaint_updates FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE POLICY "Customers read visible updates on own complaints"
  ON public.complaint_updates FOR SELECT TO authenticated
  USING (
    customer_visible = true
    AND EXISTS (
      SELECT 1 FROM public.complaints c
      WHERE c.id = complaint_updates.complaint_id
        AND c.created_by = (SELECT auth.uid())
    )
  );

CREATE POLICY "Admins create complaint updates"
  ON public.complaint_updates FOR INSERT TO authenticated
  WITH CHECK (
    author_id = (SELECT auth.uid())
    AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  );

REVOKE UPDATE, DELETE ON public.complaint_updates FROM authenticated;
