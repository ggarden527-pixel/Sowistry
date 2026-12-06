import { LIBRARY_ADDITIONS } from "./src/lib/library-expansion";
const rows = LIBRARY_ADDITIONS.map((plant) => ({
  id: plant.id, common_name: plant.name, scientific_name: plant.latin,
  taxonomy: { alternate_names: plant.alternateNames, family: plant.family, genus: plant.genus, specific_epithet: plant.specificEpithet, native_region: plant.nativeRegion },
  care: { blurb: plant.blurb, fertilize_reminder_days: plant.fertilizeEveryDays, season: plant.season, sunlight: plant.sunlight, sunlight_summary: plant.sunlightSummary, water_need: plant.waterNeed, water_reminder_days: plant.waterEveryDays, watering_summary: plant.wateringSummary },
  traits: { category: plant.category, difficulty: plant.difficulty, edible: plant.edible, environment: plant.environment, flowering: plant.flowering, growth_habit: plant.growthHabit, mature_size: plant.matureSize, plant_type: plant.plantType },
  image_key: "", image_attribution: { ...plant.imageAttribution, verification_status: plant.imageAttribution?.verificationStatus },
}));
const batch = Number(process.argv[2]);
if (!Number.isInteger(batch) || batch < 1 || batch > 6) throw new Error("Choose batch 1–6");
const chunk = rows.slice((batch - 1) * 10, batch * 10);
const json = `[${chunk.map((row) => JSON.stringify(row)).join(",\n")}]`;
const sql = `CREATE TEMP TABLE sowistry_main_plants AS
SELECT * FROM jsonb_to_recordset($sowistry_main_plants$${json}$sowistry_main_plants$) AS seed(
 id text, common_name text, scientific_name text, taxonomy jsonb, care jsonb, traits jsonb, image_key text, image_attribution jsonb
);
INSERT INTO public.plant_catalog (id, common_name, scientific_name, taxonomy, care, traits, image_key, image_attribution, publication_status)
SELECT id, common_name, scientific_name, taxonomy, care, traits, image_key, image_attribution, 'published'
FROM sowistry_main_plants ON CONFLICT (id) DO NOTHING;
INSERT INTO public.catalog_sources (id, catalog_id, title, source_kind, notes)
SELECT id || ':import', id, 'Sowistry core plant collection import', 'internal_import',
 'Added as a core gardening catalog record; taxonomy and care guidance await independent source review. Reminder intervals are starting estimates, not universal rules.'
FROM sowistry_main_plants ON CONFLICT (id) DO NOTHING;
INSERT INTO public.catalog_verifications (id, catalog_id, subject, content_snapshot, status, source_id, notes)
SELECT plant.id || ':' || verification.subject, plant.id, verification.subject, verification.content_snapshot, 'unverified', plant.id || ':import',
 'Added as a core gardening catalog record; taxonomy and care guidance await independent source review. Reminder intervals are starting estimates, not universal rules.'
FROM sowistry_main_plants AS plant
CROSS JOIN LATERAL (VALUES ('taxonomy', plant.taxonomy), ('care', plant.care), ('image_attribution', plant.image_attribution)) AS verification(subject, content_snapshot)
ON CONFLICT (id) DO NOTHING;
DROP TABLE sowistry_main_plants;`;
await Bun.write(`/tmp/main-plants-${batch}.sql`, sql);
console.log(`Prepared batch ${batch}: ${chunk[0]?.id}–${chunk.at(-1)?.id}`);
