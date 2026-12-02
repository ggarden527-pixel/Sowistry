CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;
CREATE FUNCTION private.has_role(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;
REVOKE ALL ON FUNCTION private.has_role(uuid, public.app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated, service_role;

DROP POLICY "Published catalog is public" ON public.plant_catalog;
DROP POLICY "Admins manage catalog" ON public.plant_catalog;
CREATE POLICY "Anon reads published catalog" ON public.plant_catalog FOR SELECT TO anon USING (publication_status = 'published');
CREATE POLICY "Authenticated reads published or admin reads all catalog" ON public.plant_catalog FOR SELECT TO authenticated USING (publication_status = 'published' OR private.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Admins insert catalog" ON public.plant_catalog FOR INSERT TO authenticated WITH CHECK (private.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Admins update catalog" ON public.plant_catalog FOR UPDATE TO authenticated USING (private.has_role((SELECT auth.uid()), 'admin')) WITH CHECK (private.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Admins delete catalog" ON public.plant_catalog FOR DELETE TO authenticated USING (private.has_role((SELECT auth.uid()), 'admin'));

DROP POLICY "Published catalog sources are public" ON public.catalog_sources;
DROP POLICY "Admins manage catalog sources" ON public.catalog_sources;
CREATE POLICY "Anon reads published catalog sources" ON public.catalog_sources FOR SELECT TO anon USING (EXISTS (SELECT 1 FROM public.plant_catalog c WHERE c.id = catalog_id AND c.publication_status = 'published'));
CREATE POLICY "Authenticated reads published or admin reads all catalog sources" ON public.catalog_sources FOR SELECT TO authenticated USING (private.has_role((SELECT auth.uid()), 'admin') OR EXISTS (SELECT 1 FROM public.plant_catalog c WHERE c.id = catalog_id AND c.publication_status = 'published'));
CREATE POLICY "Admins insert catalog sources" ON public.catalog_sources FOR INSERT TO authenticated WITH CHECK (private.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Admins update catalog sources" ON public.catalog_sources FOR UPDATE TO authenticated USING (private.has_role((SELECT auth.uid()), 'admin')) WITH CHECK (private.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Admins delete catalog sources" ON public.catalog_sources FOR DELETE TO authenticated USING (private.has_role((SELECT auth.uid()), 'admin'));

DROP POLICY "Published catalog verification is public" ON public.catalog_verifications;
DROP POLICY "Admins manage catalog verification" ON public.catalog_verifications;
CREATE POLICY "Anon reads published catalog verifications" ON public.catalog_verifications FOR SELECT TO anon USING (EXISTS (SELECT 1 FROM public.plant_catalog c WHERE c.id = catalog_id AND c.publication_status = 'published'));
CREATE POLICY "Authenticated reads published or admin reads all catalog verifications" ON public.catalog_verifications FOR SELECT TO authenticated USING (private.has_role((SELECT auth.uid()), 'admin') OR EXISTS (SELECT 1 FROM public.plant_catalog c WHERE c.id = catalog_id AND c.publication_status = 'published'));
CREATE POLICY "Admins insert catalog verifications" ON public.catalog_verifications FOR INSERT TO authenticated WITH CHECK (private.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Admins update catalog verifications" ON public.catalog_verifications FOR UPDATE TO authenticated USING (private.has_role((SELECT auth.uid()), 'admin')) WITH CHECK (private.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY "Admins delete catalog verifications" ON public.catalog_verifications FOR DELETE TO authenticated USING (private.has_role((SELECT auth.uid()), 'admin'));

DROP FUNCTION public.has_role(uuid, public.app_role);
CREATE INDEX catalog_verifications_catalog_source_idx ON public.catalog_verifications(catalog_id, source_id) WHERE source_id IS NOT NULL;