CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');
CREATE TABLE public.user_roles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 role public.app_role NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own role assignments" ON public.user_roles FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
CREATE TRIGGER user_roles_updated_at BEFORE UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.plant_catalog (
 id text PRIMARY KEY,
 common_name text NOT NULL,
 scientific_name text NOT NULL,
 taxonomy jsonb NOT NULL DEFAULT '{}'::jsonb,
 care jsonb NOT NULL DEFAULT '{}'::jsonb,
 traits jsonb NOT NULL DEFAULT '{}'::jsonb,
 image_key text NOT NULL DEFAULT '',
 image_attribution jsonb NOT NULL DEFAULT '{}'::jsonb,
 publication_status text NOT NULL DEFAULT 'draft' CHECK(publication_status IN ('draft','published','archived')),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.plant_catalog TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plant_catalog TO authenticated;
GRANT ALL ON public.plant_catalog TO service_role;
ALTER TABLE public.plant_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Published catalog is public" ON public.plant_catalog FOR SELECT TO anon, authenticated USING (publication_status = 'published');
CREATE POLICY "Admins manage catalog" ON public.plant_catalog FOR ALL TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin')) WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));
CREATE TRIGGER plant_catalog_updated_at BEFORE UPDATE ON public.plant_catalog FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.catalog_sources (
 id text PRIMARY KEY,
 catalog_id text NOT NULL REFERENCES public.plant_catalog(id) ON DELETE CASCADE,
 title text NOT NULL,
 url text,
 publisher text,
 source_kind text NOT NULL DEFAULT 'external' CHECK(source_kind IN ('external','internal_import','generated_asset')),
 notes text NOT NULL DEFAULT '',
 accessed_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(catalog_id,id)
);
GRANT SELECT ON public.catalog_sources TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.catalog_sources TO authenticated;
GRANT ALL ON public.catalog_sources TO service_role;
ALTER TABLE public.catalog_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Published catalog sources are public" ON public.catalog_sources FOR SELECT TO anon, authenticated USING (EXISTS (SELECT 1 FROM public.plant_catalog c WHERE c.id = catalog_id AND c.publication_status = 'published'));
CREATE POLICY "Admins manage catalog sources" ON public.catalog_sources FOR ALL TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin')) WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));
CREATE TRIGGER catalog_sources_updated_at BEFORE UPDATE ON public.catalog_sources FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.catalog_verifications (
 id text PRIMARY KEY,
 catalog_id text NOT NULL REFERENCES public.plant_catalog(id) ON DELETE CASCADE,
 subject text NOT NULL CHECK(subject IN ('taxonomy','care','image_attribution')),
 content_snapshot jsonb NOT NULL,
 status text NOT NULL DEFAULT 'unverified' CHECK(status IN ('unverified','verified','disputed')),
 source_id text,
 reviewer text,
 verified_at timestamptz,
 notes text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(catalog_id,source_id) REFERENCES public.catalog_sources(catalog_id,id) ON DELETE RESTRICT
);
GRANT SELECT ON public.catalog_verifications TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.catalog_verifications TO authenticated;
GRANT ALL ON public.catalog_verifications TO service_role;
ALTER TABLE public.catalog_verifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Published catalog verification is public" ON public.catalog_verifications FOR SELECT TO anon, authenticated USING (EXISTS (SELECT 1 FROM public.plant_catalog c WHERE c.id = catalog_id AND c.publication_status = 'published'));
CREATE POLICY "Admins manage catalog verification" ON public.catalog_verifications FOR ALL TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin')) WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));
CREATE TRIGGER catalog_verifications_updated_at BEFORE UPDATE ON public.catalog_verifications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE INDEX catalog_sources_catalog_id_idx ON public.catalog_sources(catalog_id);
CREATE INDEX catalog_verifications_catalog_id_idx ON public.catalog_verifications(catalog_id);

CREATE FUNCTION public.validate_catalog_verification() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.status = 'verified' THEN
  IF NEW.source_id IS NULL OR NEW.verified_at IS NULL OR coalesce(btrim(NEW.reviewer),'') = '' THEN
   RAISE EXCEPTION 'Verified records require a source, reviewer and review date';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.catalog_sources s WHERE s.id=NEW.source_id AND s.catalog_id=NEW.catalog_id AND s.source_kind='external' AND s.url ~ '^https?://[^[:space:]]+$') THEN
   RAISE EXCEPTION 'Verified records require a cited external source URL';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.plant_catalog c WHERE c.id=NEW.catalog_id AND NEW.content_snapshot = CASE NEW.subject WHEN 'care' THEN c.care WHEN 'taxonomy' THEN c.taxonomy ELSE c.image_attribution END) THEN
   RAISE EXCEPTION 'Verification must match current catalog content';
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_catalog_verification BEFORE INSERT OR UPDATE ON public.catalog_verifications FOR EACH ROW EXECUTE FUNCTION public.validate_catalog_verification();

ALTER TABLE public.plants ADD COLUMN catalog_id text REFERENCES public.plant_catalog(id) ON DELETE SET NULL;
CREATE INDEX plants_catalog_id_idx ON public.plants(catalog_id) WHERE catalog_id IS NOT NULL;

INSERT INTO public.plant_catalog (id,common_name,scientific_name,taxonomy,care,traits,image_key,image_attribution,publication_status) VALUES
('l1','Cherry Tomato','Solanum lycopersicum','{"genus":"Solanum","specific_epithet":"lycopersicum","family":"Solanaceae","alternate_names":["Tomato","Sungold tomato"],"native_region":"Western South America"}', '{"sunlight":"Full Sun","sunlight_summary":"Best fruiting in a sunny position; protect from prolonged extreme heat.","water_need":"High","watering_summary":"Keep root-zone moisture steady; check soil daily in hot weather and water deeply when the surface begins to dry.","water_reminder_days":2,"fertilize_reminder_days":14,"season":"Spring – Summer","blurb":"Sweet, prolific and perfect for containers. Stake early and pinch side shoots."}', '{"category":"Vegetables","difficulty":"Moderate","plant_type":"Annual","environment":"Outdoor","edible":true,"pet_safe":false,"mature_size":"1–3 m with support","growth_habit":"Vining, indeterminate or determinate","flowering":true}', 'tomato','{}','published'),
('l2','Bell Pepper','Capsicum annuum','{"genus":"Capsicum","specific_epithet":"annuum","family":"Solanaceae","alternate_names":["Sweet pepper","Capsicum"],"native_region":"Central and South America"}', '{"sunlight":"Full Sun","sunlight_summary":"Needs a warm, sunny growing site; shelter from cold winds and prolonged heat stress.","water_need":"Moderate","watering_summary":"Water when the upper soil starts to dry; avoid cycles of severe drying and waterlogging while flowering and fruiting.","water_reminder_days":2,"fertilize_reminder_days":14,"season":"Spring – Summer","blurb":"Loves heat. Start indoors early and transplant once nights stay warm."}', '{"category":"Vegetables","difficulty":"Moderate","plant_type":"Annual","environment":"Outdoor","edible":true,"pet_safe":false,"mature_size":"45–90 cm","growth_habit":"Bushy upright","flowering":true}', 'pepper','{}','published'),
('l3','Butterhead Lettuce','Lactuca sativa','{"genus":"Lactuca","specific_epithet":"sativa","family":"Asteraceae","alternate_names":["Bibb lettuce","Boston lettuce"],"native_region":"Mediterranean region"}', '{"sunlight":"Partial Sun","sunlight_summary":"Prefers cool conditions and sun to partial shade; some afternoon shade helps in warm weather.","water_need":"High","watering_summary":"Keep the shallow root zone evenly moist, checking more often in warm or windy weather.","water_reminder_days":2,"fertilize_reminder_days":21,"season":"Spring & Autumn","blurb":"Tender cool-season leaves. Sow every two weeks for a steady harvest."}', '{"category":"Vegetables","difficulty":"Easy","plant_type":"Annual","environment":"Outdoor","edible":true,"pet_safe":true,"mature_size":"15–30 cm","growth_habit":"Compact rosette","flowering":true}', 'lettuce','{}','published'),
('l4','Sweet Basil','Ocimum basilicum','{"genus":"Ocimum","specific_epithet":"basilicum","family":"Lamiaceae","alternate_names":["Common basil","Basil"],"native_region":"Tropical regions of Asia"}', '{"sunlight":"Full Sun","sunlight_summary":"Grows best warm with several hours of sun; give light afternoon shade in very hot climates.","water_need":"Moderate","watering_summary":"Water when the top of the mix begins to dry; containers and hot weather need more frequent checks.","water_reminder_days":2,"fertilize_reminder_days":21,"season":"Summer","blurb":"Pinch flower buds to keep leaves coming. Grows beautifully beside tomatoes."}', '{"category":"Herbs","difficulty":"Easy","plant_type":"Annual","environment":"Outdoor","edible":true,"pet_safe":true,"mature_size":"30–60 cm","growth_habit":"Bushy upright","flowering":true}', 'basil','{}','published'),
('l5','Rosemary','Salvia rosmarinus','{"genus":"Salvia","specific_epithet":"rosmarinus","family":"Lamiaceae","alternate_names":["Rosemary","Rosmarinus officinalis"],"native_region":"Mediterranean region"}', '{"sunlight":"Full Sun","sunlight_summary":"Best in full sun and airy conditions; tolerates some light shade but may grow less densely.","water_need":"Low","watering_summary":"Allow the upper soil to dry between deep waterings; pots dry faster than established garden plants.","water_reminder_days":10,"fertilize_reminder_days":60,"season":"Year-round","blurb":"Drought-tolerant Mediterranean shrub. Prefers lean, fast-draining soil."}', '{"category":"Herbs","difficulty":"Easy","plant_type":"Shrub","environment":"Outdoor","edible":true,"pet_safe":true,"mature_size":"60–150 cm","growth_habit":"Woody evergreen shrub","flowering":true}', 'rosemary','{}','published'),
('l6','English Lavender','Lavandula angustifolia','{"genus":"Lavandula","specific_epithet":"angustifolia","family":"Lamiaceae","alternate_names":["True lavender","Common lavender"],"native_region":"Western Mediterranean"}', '{"sunlight":"Full Sun","sunlight_summary":"Requires a sunny, open position for compact growth and good flowering.","water_need":"Low","watering_summary":"Water new plants while establishing; established plants prefer soil to dry between waterings.","water_reminder_days":7,"fertilize_reminder_days":45,"season":"Summer","blurb":"Fragrant, pollinator-friendly and happiest when slightly neglected."}', '{"category":"Herbs","difficulty":"Moderate","plant_type":"Shrub","environment":"Outdoor","edible":true,"pet_safe":false,"mature_size":"45–90 cm","growth_habit":"Compact woody mound","flowering":true}', 'lavender','{}','published'),
('l7','Alpine Strawberry','Fragaria vesca','{"genus":"Fragaria","specific_epithet":"vesca","family":"Rosaceae","alternate_names":["Wild strawberry","Woodland strawberry"],"native_region":"Europe and temperate Asia"}', '{"sunlight":"Partial Sun","sunlight_summary":"Fruits best with sun, but tolerates partial shade; protect from hot afternoon sun in warm climates.","water_need":"Moderate","watering_summary":"Keep soil lightly and consistently moist while flowering and fruiting, without leaving roots waterlogged.","water_reminder_days":3,"fertilize_reminder_days":14,"season":"Late Spring – Autumn","blurb":"Small, intensely flavoured berries all season. Great for edging and pots."}', '{"category":"Fruits","difficulty":"Easy","plant_type":"Perennial","environment":"Outdoor","edible":true,"pet_safe":true,"mature_size":"15–25 cm","growth_habit":"Low spreading perennial","flowering":true}', 'strawberry','{}','published'),
('l8','Monstera Deliciosa','Monstera deliciosa','{"genus":"Monstera","specific_epithet":"deliciosa","family":"Araceae","alternate_names":["Swiss cheese plant","Mexican breadfruit"],"native_region":"Southern Mexico to Panama"}', '{"sunlight":"Bright Indirect","sunlight_summary":"Bright indirect light is ideal indoors; tolerates lower light but growth slows and leaves may stay less divided.","water_need":"Moderate","watering_summary":"Check the upper couple of inches of potting mix; water thoroughly when dry and let excess drain.","water_reminder_days":7,"fertilize_reminder_days":30,"season":"Year-round","blurb":"Iconic split leaves. Water when the top two inches of soil are dry."}', '{"category":"Houseplants","difficulty":"Easy","plant_type":"Vine","environment":"Indoor & Outdoor","edible":true,"pet_safe":false,"mature_size":"1–3 m indoors","growth_habit":"Climbing evergreen vine","flowering":true}', 'monstera','{}','published'),
('l9','Fiddle Leaf Fig','Ficus lyrata','{"genus":"Ficus","specific_epithet":"lyrata","family":"Moraceae","alternate_names":["Fiddle-leaf fig","Banjo fig"],"native_region":"West and Central Africa"}', '{"sunlight":"Bright Indirect","sunlight_summary":"Needs bright indirect light; can take some gentle direct morning sun after gradual acclimation.","water_need":"Moderate","watering_summary":"Check the mix before watering and water when the upper layer has dried; avoid leaving the pot standing in water.","water_reminder_days":7,"fertilize_reminder_days":30,"season":"Year-round","blurb":"Dramatic and a little fussy. Bright light and a consistent spot are key."}', '{"category":"Houseplants","difficulty":"Expert","plant_type":"Tree","environment":"Indoor","edible":false,"pet_safe":false,"mature_size":"2–3 m indoors","growth_habit":"Single-stem upright tree","flowering":false}', 'fiddle','{}','published'),
('l10','Snake Plant','Dracaena trifasciata','{"genus":"Dracaena","specific_epithet":"trifasciata","family":"Asparagaceae","alternate_names":["Mother-in-law''s tongue","Saint George''s sword"],"native_region":"West Africa"}', '{"sunlight":"Bright Indirect","sunlight_summary":"Bright indirect light is ideal; it tolerates lower light, but growth is slower. Avoid harsh midday sun.","water_need":"Low","watering_summary":"Let the potting mix dry fully before watering; reduce checks and watering in cool, low-light months.","water_reminder_days":14,"fertilize_reminder_days":60,"season":"Year-round","blurb":"Nearly indestructible. Let the soil dry out completely between waterings."}', '{"category":"Houseplants","difficulty":"Easy","plant_type":"Perennial","environment":"Indoor","edible":false,"pet_safe":false,"mature_size":"30–120 cm","growth_habit":"Clumping, upright evergreen","flowering":false}', 'snake-plant','{}','published'),
('l11','Golden Pothos','Epipremnum aureum','{"genus":"Epipremnum","specific_epithet":"aureum","family":"Araceae","alternate_names":["Devil''s ivy","Money plant"],"native_region":"Society Islands, French Polynesia"}', '{"sunlight":"Bright Indirect","sunlight_summary":"Bright indirect light supports strongest growth and variegation; it tolerates lower light with slower growth.","water_need":"Low","watering_summary":"Water when the upper soil has dried; allow excess to drain and check less often in winter.","water_reminder_days":8,"fertilize_reminder_days":30,"season":"Year-round","blurb":"Trailing vines that forgive almost anything. Perfect for shelves."}', '{"category":"Houseplants","difficulty":"Easy","plant_type":"Vine","environment":"Indoor","edible":false,"pet_safe":false,"mature_size":"Trailing 1–3 m","growth_habit":"Fast trailing or climbing vine","flowering":false}', 'pothos','{}','published'),
('l12','French Marigold','Tagetes patula','{"genus":"Tagetes","specific_epithet":"patula","family":"Asteraceae","alternate_names":["Marigold","Dwarf marigold"],"native_region":"Mexico and Guatemala"}', '{"sunlight":"Full Sun","sunlight_summary":"Flowers most freely in full sun; tolerates some light shade.","water_need":"Low","watering_summary":"Water young plants as they establish; established plants prefer the surface to dry slightly between watering.","water_reminder_days":4,"fertilize_reminder_days":30,"season":"Summer – Autumn","blurb":"Cheerful companion plant that helps deter pests around vegetables."}', '{"category":"Flowers","difficulty":"Easy","plant_type":"Annual","environment":"Outdoor","edible":true,"pet_safe":false,"mature_size":"20–50 cm","growth_habit":"Compact branching annual","flowering":true}', 'marigold','{}','published');

UPDATE public.plant_catalog SET image_attribution = jsonb_build_object('origin','ai_generated','credit','AI-generated illustration for Sowistry','creator',NULL,'source_url',NULL,'license',NULL,'verification_status','unverified','asset_key',image_key,'notes','Existing project image; generator, original asset URL and license have not been verified. Not a botanical reference photograph.');
INSERT INTO public.catalog_sources(id,catalog_id,title,publisher,source_kind,notes) SELECT id || ':import',id,'Existing Sowistry plant library','Sowistry','internal_import','Imported from the existing LIBRARY in src/lib/data.ts. No external horticultural citation was supplied; taxonomy, care and safety claims remain unverified.' FROM public.plant_catalog;
INSERT INTO public.catalog_sources(id,catalog_id,title,publisher,source_kind,notes) SELECT id || ':image',id,'Existing generated plant image','Sowistry','generated_asset','Existing asset key: ' || image_key || '. AI-generated project image; exact model, creator and license are not verified.' FROM public.plant_catalog;
INSERT INTO public.catalog_verifications(id,catalog_id,subject,content_snapshot,status,source_id,notes) SELECT c.id || ':' || s.subject,c.id,s.subject,CASE s.subject WHEN 'taxonomy' THEN c.taxonomy WHEN 'care' THEN c.care ELSE c.image_attribution END,'unverified',c.id || CASE s.subject WHEN 'image_attribution' THEN ':image' ELSE ':import' END,'Imported content has not been independently verified. Care intervals are reminder defaults, not personal schedules or universal horticultural rules.' FROM public.plant_catalog c CROSS JOIN (VALUES ('taxonomy'),('care'),('image_attribution')) AS s(subject);