import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/integrations/supabase/types";
import {
  LIBRARY,
  type CatalogVerification,
  type CatalogVerificationStatus,
  type LibraryPlant,
  type LibraryPlantCare,
  type WaterNeed,
} from "@/lib/data";
import { SUNLIGHT_LEVELS } from "@/lib/inventory";

import type { PlantCatalogRepository } from "./types";

type CatalogRow = Database["public"]["Tables"]["plant_catalog"]["Row"];
type SourceRow = Database["public"]["Tables"]["catalog_sources"]["Row"];
type VerificationRow = Database["public"]["Tables"]["catalog_verifications"]["Row"];

function object(value: Json, label: string): Record<string, Json | undefined> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`Plant catalog record has invalid ${label} data.`);
  }
  return value;
}

function requiredString(source: Record<string, Json | undefined>, key: string, label: string): string {
  const value = source[key];
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Plant catalog record is missing ${label}.`);
  }
  return value;
}

function optionalString(source: Record<string, Json | undefined>, key: string): string | undefined {
  const value = source[key];
  return typeof value === "string" && value.trim() ? value : undefined;
}

function optionalNumber(source: Record<string, Json | undefined>, key: string): number | undefined {
  const value = source[key];
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function optionalBoolean(source: Record<string, Json | undefined>, key: string): boolean | undefined {
  const value = source[key];
  return typeof value === "boolean" ? value : undefined;
}

function requiredEnum<const Values extends readonly string[]>(
  value: string,
  allowed: Values,
  label: string,
): Values[number] {
  if (!allowed.includes(value)) throw new Error(`Plant catalog record has unsupported ${label}: ${value}.`);
  return value as Values[number];
}

function optionalStringArray(source: Record<string, Json | undefined>, key: string): string[] | undefined {
  const value = source[key];
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string")) {
    throw new Error(`Plant catalog record has invalid ${key} data.`);
  }
  return value.filter((entry): entry is string => typeof entry === "string");
}

const categories = ["Vegetables", "Herbs", "Fruits", "Houseplants", "Flowers"] as const;
const difficulties = ["Easy", "Moderate", "Expert"] as const;
const waterNeeds: readonly WaterNeed[] = ["Low", "Moderate", "High"];
const plantTypes = ["Annual", "Perennial", "Shrub", "Vine", "Tree"] as const;
const environments = ["Indoor", "Outdoor", "Indoor & Outdoor"] as const;
const verificationStatuses: readonly CatalogVerificationStatus[] = ["unverified", "verified", "disputed"];
const verificationSubjects: readonly CatalogVerification["subject"][] = ["taxonomy", "care", "image_attribution"];

function optionalEnum<const Values extends readonly string[]>(
  source: Record<string, Json | undefined>,
  key: string,
  allowed: Values,
  label: string,
): Values[number] | undefined {
  const value = optionalString(source, key);
  return value ? requiredEnum(value, allowed, label) : undefined;
}

function requiredNumber(source: Record<string, Json | undefined>, key: string, label: string): number {
  const value = optionalNumber(source, key);
  if (value === undefined) throw new Error(`Plant catalog record is missing ${label}.`);
  return value;
}

function mapVerification(
  row: VerificationRow,
  sourceById: ReadonlyMap<string, SourceRow>,
): CatalogVerification {
  const subject = requiredEnum(row.subject, verificationSubjects, "verification subject");
  const status = requiredEnum(row.status, verificationStatuses, "verification status");
  const source = row.source_id ? sourceById.get(row.source_id) : undefined;
  return {
    subject,
    status,
    ...(source ? { sourceTitle: source.title } : {}),
    ...(source?.url ? { sourceUrl: source.url } : {}),
    ...(source?.publisher ? { publisher: source.publisher } : {}),
    ...(row.notes ? { notes: row.notes } : {}),
  };
}

export function mapPlantCatalogRecord(
  row: CatalogRow,
  sources: SourceRow[],
  verificationRows: VerificationRow[],
): LibraryPlant {
  if (row.publication_status !== "published") {
    throw new Error(`Plant catalog record ${row.id} is not published.`);
  }
  const taxonomy = object(row.taxonomy, "taxonomy");
  const careFields = object(row.care, "care");
  const traits = object(row.traits, "traits");
  const imageAttribution = object(row.image_attribution, "image attribution");
  const sourceById = new Map(sources.filter((source) => source.catalog_id === row.id).map((source) => [source.id, source]));
  const alternateNames = optionalStringArray(taxonomy, "alternate_names");
  const genus = optionalString(taxonomy, "genus");
  const specificEpithet = optionalString(taxonomy, "specific_epithet");
  const family = optionalString(taxonomy, "family");
  const nativeRegion = optionalString(taxonomy, "native_region");
  const plantType = optionalEnum(traits, "plant_type", plantTypes, "plant type");
  const environment = optionalEnum(traits, "environment", environments, "environment");
  const edible = optionalBoolean(traits, "edible");
  const petSafe = optionalBoolean(traits, "pet_safe");
  const matureSize = optionalString(traits, "mature_size");
  const growthHabit = optionalString(traits, "growth_habit");
  const sunlightSummary = requiredString(careFields, "sunlight_summary", "sunlight guidance");
  const wateringSummary = requiredString(careFields, "watering_summary", "watering guidance");
  const season = requiredString(careFields, "season", "growing season");
  const blurb = requiredString(careFields, "blurb", "description");
  const flowering = optionalBoolean(traits, "flowering");
  const origin = optionalString(imageAttribution, "origin");
  const credit = optionalString(imageAttribution, "credit");
  const sourceUrl = optionalString(imageAttribution, "source_url");
  const license = optionalString(imageAttribution, "license");
  const verificationStatus = optionalString(imageAttribution, "verification_status");
  const imageNotes = optionalString(imageAttribution, "notes");
  const sunlight = requiredEnum(requiredString(careFields, "sunlight", "sunlight"), SUNLIGHT_LEVELS, "sunlight");
  const waterNeed = requiredEnum(requiredString(careFields, "water_need", "water need"), waterNeeds, "water need");
  const care: LibraryPlantCare = {
    introduction: optionalString(careFields, "introduction") ?? blurb,
    watering: optionalString(careFields, "watering") ?? wateringSummary,
    soil: optionalString(careFields, "soil"),
    sunlight: optionalString(careFields, "sunlight") ?? sunlightSummary,
    fertilizing: optionalString(careFields, "fertilizing"),
    temperature: optionalString(careFields, "temperature"),
    humidity: optionalString(careFields, "humidity"),
    seasonal: optionalString(careFields, "seasonal"),
    maintenance: optionalString(careFields, "maintenance"),
    propagation: optionalString(careFields, "propagation"),
  };

  return {
    id: row.id,
    name: row.common_name,
    latin: row.scientific_name,
    ...(genus ? { genus } : {}),
    ...(specificEpithet ? { specificEpithet } : {}),
    ...(alternateNames ? { alternateNames } : {}),
    ...(family ? { family } : {}),
    ...(nativeRegion ? { nativeRegion } : {}),
    ...(plantType ? { plantType } : {}),
    ...(environment ? { environment } : {}),
    ...(edible !== undefined ? { edible } : {}),
    ...(petSafe !== undefined ? { petSafe } : {}),
    ...(matureSize ? { matureSize } : {}),
    ...(growthHabit ? { growthHabit } : {}),
    imageKey: row.image_key,
    category: requiredEnum(requiredString(traits, "category", "category"), categories, "category"),
    difficulty: requiredEnum(requiredString(traits, "difficulty", "difficulty"), difficulties, "difficulty"),
    sunlight,
    sunlightSummary,
    waterNeed,
    wateringSummary,
    waterEveryDays: requiredNumber(careFields, "water_reminder_days", "watering reminder estimate"),
    fertilizeEveryDays: requiredNumber(careFields, "fertilize_reminder_days", "fertilizing reminder estimate"),
    flowering: flowering ?? false,
    season,
    blurb,
    care,
    verifications: verificationRows
      .filter((verification) => verification.catalog_id === row.id)
      .map((verification) => mapVerification(verification, sourceById)),
    imageAttribution: {
      ...(origin ? { origin } : {}),
      ...(credit ? { credit } : {}),
      ...(sourceUrl ? { sourceUrl } : {}),
      ...(license ? { license } : {}),
      ...(verificationStatus ? { verificationStatus } : {}),
      ...(imageNotes ? { notes: imageNotes } : {}),
    },
  };
}

export function createSupabasePlantCatalogRepo(
  client: SupabaseClient<Database>,
): PlantCatalogRepository {
  async function loadPublished(): Promise<LibraryPlant[]> {
    const { data: plants, error: plantsError } = await client
      .from("plant_catalog")
      .select("*")
      .eq("publication_status", "published")
      .order("common_name");
    if (plantsError) throw plantsError;
    if (!plants.length) return [];

    const ids = plants.map((plant) => plant.id);
    const [sourcesResult, verificationsResult] = await Promise.all([
      client.from("catalog_sources").select("*").in("catalog_id", ids),
      client.from("catalog_verifications").select("*").in("catalog_id", ids),
    ]);
    if (sourcesResult.error) throw sourcesResult.error;
    if (verificationsResult.error) throw verificationsResult.error;

    return plants.map((plant) =>
      mapPlantCatalogRecord(plant, sourcesResult.data, verificationsResult.data),
    );
  }

  return {
    listPublished: loadPublished,
    async getPublished(id) {
      const { data, error } = await client
        .from("plant_catalog")
        .select("*")
        .eq("id", id)
        .eq("publication_status", "published")
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;

      const [sourcesResult, verificationsResult] = await Promise.all([
        client.from("catalog_sources").select("*").eq("catalog_id", id),
        client.from("catalog_verifications").select("*").eq("catalog_id", id),
      ]);
      if (sourcesResult.error) throw sourcesResult.error;
      if (verificationsResult.error) throw verificationsResult.error;
      return mapPlantCatalogRecord(data, sourcesResult.data, verificationsResult.data);
    },
  };
}

export const fallbackPlantCatalogRepo: PlantCatalogRepository = {
  listPublished: async () => LIBRARY,
  getPublished: async (id) => LIBRARY.find((plant) => plant.id === id) ?? null,
};
