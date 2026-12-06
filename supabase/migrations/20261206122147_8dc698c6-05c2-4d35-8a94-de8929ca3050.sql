WITH affected AS (
  SELECT id
  FROM public.plant_catalog
  WHERE id ~ '^l[0-9]+$'
    AND substring(id from 2)::integer BETWEEN 13 AND 72
    AND image_attribution ? 'verificationStatus'
), catalog_update AS (
  UPDATE public.plant_catalog AS catalog
  SET image_attribution =
    (catalog.image_attribution - 'verificationStatus') ||
    jsonb_build_object('verification_status', catalog.image_attribution->>'verificationStatus')
  FROM affected
  WHERE catalog.id = affected.id
  RETURNING catalog.id
)
UPDATE public.catalog_verifications AS verification
SET content_snapshot =
  (verification.content_snapshot - 'verificationStatus') ||
  jsonb_build_object('verification_status', verification.content_snapshot->>'verificationStatus')
FROM affected
WHERE verification.catalog_id = affected.id
  AND verification.subject = 'image_attribution'
  AND verification.content_snapshot ? 'verificationStatus';