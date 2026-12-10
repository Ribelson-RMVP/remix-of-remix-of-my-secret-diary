CREATE TABLE public.app_release (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  version text NOT NULL DEFAULT '1.0.0',
  download_url text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  force_update boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.app_release TO anon, authenticated;
GRANT ALL ON public.app_release TO service_role;
ALTER TABLE public.app_release ENABLE ROW LEVEL SECURITY;
CREATE POLICY app_release_read_all ON public.app_release FOR SELECT TO anon, authenticated USING (true);
INSERT INTO public.app_release (id) VALUES (1) ON CONFLICT DO NOTHING;