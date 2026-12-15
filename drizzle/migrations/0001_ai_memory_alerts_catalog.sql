ALTER TABLE public.complaints
  ADD COLUMN is_sample boolean NOT NULL DEFAULT false,
  ADD COLUMN ai_triage jsonb,
  ADD COLUMN memory_synced_at timestamptz;
UPDATE public.complaints SET is_sample = true WHERE created_by IS NULL;

ALTER TABLE public.investigations
  ADD COLUMN is_sample boolean NOT NULL DEFAULT false,
  ADD COLUMN memory_synced_at timestamptz;
UPDATE public.investigations SET is_sample = true WHERE opened_by IS NULL;

-- Browser inserts may only set the fields a person fills in.
REVOKE INSERT ON public.complaints FROM authenticated;
GRANT INSERT (customer_name, product_name, batch_id, category, description, submitted_on, created_by) ON public.complaints TO authenticated;
REVOKE INSERT, UPDATE ON public.investigations FROM authenticated;
GRANT INSERT (title, product_name, category, batch_ids, opened_by) ON public.investigations TO authenticated;
GRANT UPDATE (status, verification, solution, outcome, updated_at, closed_at) ON public.investigations TO authenticated;

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (char_length(name) BETWEEN 2 AND 100),
  is_sample boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_name text NOT NULL,
  batch_id text NOT NULL CHECK (char_length(batch_id) BETWEEN 2 AND 40),
  first_reported_on date NOT NULL DEFAULT current_date,
  is_sample boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_name, batch_id)
);
CREATE TABLE public.defect_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pattern_key text NOT NULL UNIQUE,
  product_name text NOT NULL,
  category text NOT NULL,
  signal text NOT NULL CHECK (signal IN ('low','medium','high')),
  score integer NOT NULL,
  complaint_count integer NOT NULL,
  batch_ids text[] NOT NULL DEFAULT '{}',
  first_seen date NOT NULL,
  last_seen date NOT NULL,
  evidence jsonb NOT NULL DEFAULT '[]'::jsonb,
  ai_analysis jsonb,
  ai_analysed_at timestamptz,
  ai_complaint_count integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.products, public.batches, public.defect_alerts TO authenticated;
GRANT ALL ON public.products, public.batches, public.defect_alerts TO service_role;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.defect_alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users read products" ON public.products FOR SELECT TO authenticated USING (true);
CREATE POLICY "Signed-in users read batches" ON public.batches FOR SELECT TO authenticated USING (true);
CREATE POLICY "Signed-in users read defect alerts" ON public.defect_alerts FOR SELECT TO authenticated USING (true);

INSERT INTO public.products (name, is_sample)
SELECT product_name, bool_and(is_sample) FROM public.complaints GROUP BY product_name;
INSERT INTO public.batches (product_name, batch_id, first_reported_on, is_sample)
SELECT product_name, batch_id, min(submitted_on), bool_and(is_sample) FROM public.complaints GROUP BY product_name, batch_id;

CREATE FUNCTION public.register_complaint_catalog() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.products (name, is_sample) VALUES (NEW.product_name, NEW.is_sample)
  ON CONFLICT (name) DO NOTHING;
  INSERT INTO public.batches (product_name, batch_id, first_reported_on, is_sample)
  VALUES (NEW.product_name, NEW.batch_id, NEW.submitted_on, NEW.is_sample)
  ON CONFLICT (product_name, batch_id) DO NOTHING;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.register_complaint_catalog() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER complaints_register_catalog AFTER INSERT ON public.complaints
FOR EACH ROW EXECUTE FUNCTION public.register_complaint_catalog();