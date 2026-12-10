DROP POLICY IF EXISTS app_release_read_all ON public.app_release;
CREATE POLICY app_release_read_current ON public.app_release FOR SELECT TO anon, authenticated USING (id = 1);