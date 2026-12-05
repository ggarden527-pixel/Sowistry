import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Json } from "@/integrations/supabase/types";
import {
  LIBRARY,
  type CatalogVerification,
  type CatalogVerificationStatus,
  type LibraryPlant,
  type LibraryPlantCare,
  type PlantDataSource,
  type PlantTaxonomicOption,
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

function requiredString(
  source: Record<string, Json | undefined>,
  key: string,
  label: string,
): string {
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

function optionalBoolean(
  source: Record<string, Json | undefined>,
  key: string,
): boolean | undefined {
  const value = source[key];
  return typeof value === "boolean" ? value : undefined;
}

function requiredEnum<const Values extends readonly string[]>(
  value: string,
  allowed: Values,
  label: string,
): Values[number] {
  if (!allowed.includes(value))
    throw new Error(`Plant catalog record has unsupported ${label}: ${value}.`);
  return value as Values[number];
}

function optionalStringArray(
  source: Record<string, Json | undefined>,
  key: string,
): string[] | undefined {
  const value = source[key];
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string")) {
    throw new Error(`Plant catalog record has invalid ${key} data.`);
  }
  return value.filter((entry): entry is string => typeof entry === "string");
}

function optionalTaxonomicOptions(
  source: Record<string, Json | undefined>,
): PlantTaxonomicOption[] | undefined {
  const value = source["taxonomic_options"];
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) throw new Error("Plant catalog taxonomic options must be an array.");

  const ranks = [
    "genus",
    "species",
    "subspecies",
    "botanical_variety",
    "cultivar",
    "hybrid",
  ] as const;
  return value.map((entry, index) => {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      throw new Error(`Plant catalog taxonomic option ${index + 1} is invalid.`);
    }
    const option = entry as Record<string, Json | undefined>;
    const rank = requiredEnum(
      requiredString(option, "rank", "taxonomic rank"),
      ranks,
      "taxonomic rank",
    );
    const name = requiredString(option, "name", "taxonomic name");
    const synonyms = optionalStringArray(option, "synonyms");
    const accepted = optionalBoolean(option, "accepted");
    const rawExternalIds = option["external_identifiers"];
    let externalIdentifiers: Record<string, string> | undefined;
    if (rawExternalIds !== undefined && rawExternalIds !== null) {
      if (typeof rawExternalIds !== "object" || Array.isArray(rawExternalIds)) {
        throw new Error(
          `Plant catalog taxonomic option ${index + 1} has invalid external identifiers.`,
        );
      }
      externalIdentifiers = {};
      for (const [key, identifier] of Object.entries(rawExternalIds)) {
        if (typeof identifier !== "string") {
          throw new Error(
            `Plant catalog taxonomic option ${index + 1} has an invalid ${key} identifier.`,
          );
        }
        externalIdentifiers[key] = identifier;
      }
    }
    const id = optionalString(option, "id");
    const parentId = optionalString(option, "parent_id");
    return {
      rank,
      name,
      ...(id ? { id } : {}),
      ...(parentId ? { parentId } : {}),
      ...(accepted !== undefined ? { accepted } : {}),
      ...(synonyms ? { synonyms } : {}),
      ...(externalIdentifiers ? { externalIdentifiers } : {}),
    };
  });
}

const categories = ["Vegetables", "Herbs", "Fruits", "Houseplants", "Flowers"] as const;
const difficulties = ["Easy", "Moderate", "Expert"] as const;
const waterNeeds: readonly WaterNeed[] = ["Low", "Moderate", "High"];
const plantTypes = ["Annual", "Perennial", "Shrub", "Vine", "Tree"] as const;
const environments = ["Indoor", "Outdoor", "Indoor & Outdoor"] as const;
const verificationStatuses: readonly CatalogVerificationStatus[] = [
  "unverified",
  "verified",
  "disputed",
];
const verificationSubjects: readonly CatalogVerification["subject"][] = [
  "taxonomy",
  "care",
  "image_attribution",
];

function optionalEnum<const Values extends readonly string[]>(
  source: Record<string, Json | undefined>,
  key: string,
  allowed: Values,
  label: string,
): Values[number] | undefined {
  const value = optionalString(source, key);
  return value ? requiredEnum(value, allowed, label) : undefined;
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
    ...(row.reviewer ? { reviewer: row.reviewer } : {}),
    ...(row.verified_at ? { verifiedAt: row.verified_at } : {}),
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
  const sourceById = new Map(
    sources.filter((source) => source.catalog_id === row.id).map((source) => [source.id, source]),
  );
  const alternateNames = optionalStringArray(taxonomy, "alternate_names");
  const taxonomicOptions = optionalTaxonomicOptions(taxonomy);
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
  const sunlightSummary = optionalString(careFields, "sunlight_summary");
  const wateringSummary = optionalString(careFields, "watering_summary");
  const season = optionalString(careFields, "season");
  const blurb = optionalString(careFields, "blurb");
  const flowering = optionalBoolean(traits, "flowering");
  const origin = optionalString(imageAttribution, "origin");
  const credit = optionalString(imageAttribution, "credit");
  const sourceUrl = optionalString(imageAttribution, "source_url");
  const license = optionalString(imageAttribution, "license");
  const verificationStatus = optionalString(imageAttribution, "verification_status");
  const imageNotes = optionalString(imageAttribution, "notes");
  const introduction = optionalString(careFields, "introduction") ?? blurb;
  const watering = optionalString(careFields, "watering") ?? wateringSummary;
  const sunlightText = optionalString(careFields, "sunlight") ?? sunlightSummary;
  const soil = optionalString(careFields, "soil");
  const fertilizing = optionalString(careFields, "fertilizing");
  const temperature = optionalString(careFields, "temperature");
  const humidity = optionalString(careFields, "humidity");
  const seasonal = optionalString(careFields, "seasonal");
  const maintenance = optionalString(careFields, "maintenance");
  const propagation = optionalString(careFields, "propagation");
  const plantSources: PlantDataSource[] = sources
    .filter((source) => source.catalog_id === row.id)
    .map((source) => ({
      id: source.id,
      title: source.title,
      kind: requiredEnum(
        source.source_kind,
        ["external", "internal_import", "generated_asset"] as const,
        "source kind",
      ),
      ...(source.publisher ? { publisher: source.publisher } : {}),
      ...(source.url ? { url: source.url } : {}),
      ...(source.notes ? { notes: source.notes } : {}),
      ...(source.accessed_at ? { accessedAt: source.accessed_at } : {}),
    }));
  const sunlightValue = optionalString(careFields, "sunlight");
  const waterNeedValue = optionalString(careFields, "water_need");
  const sunlight = sunlightValue
    ? requiredEnum(sunlightValue, SUNLIGHT_LEVELS, "sunlight")
    : undefined;
  const waterNeed = waterNeedValue
    ? requiredEnum(waterNeedValue, waterNeeds, "water need")
    : undefined;
  const waterEveryDays = optionalNumber(careFields, "water_reminder_days");
  const fertilizeEveryDays = optionalNumber(careFields, "fertilize_reminder_days");
  if (waterEveryDays !== undefined && waterEveryDays < 1) {
    throw new Error("Plant catalog watering reminder estimate must be at least one day.");
  }
  if (fertilizeEveryDays !== undefined && fertilizeEveryDays < 1) {
    throw new Error("Plant catalog fertilizing reminder estimate must be at least one day.");
  }
  const care: LibraryPlantCare = {
    ...(introduction ? { introduction } : {}),
    ...(watering ? { watering } : {}),
    ...(soil ? { soil } : {}),
    ...(sunlightText ? { sunlight: sunlightText } : {}),
    ...(fertilizing ? { fertilizing } : {}),
    ...(temperature ? { temperature } : {}),
    ...(humidity ? { humidity } : {}),
    ...(seasonal ? { seasonal } : {}),
    ...(maintenance ? { maintenance } : {}),
    ...(propagation ? { propagation } : {}),
  };

  return {
    id: row.id,
    name: row.common_name,
    latin: row.scientific_name,
    ...(genus ? { genus } : {}),
    ...(specificEpithet ? { specificEpithet } : {}),
    ...(alternateNames ? { alternateNames } : {}),
    ...(taxonomicOptions ? { taxonomicOptions } : {}),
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
    difficulty: requiredEnum(
      requiredString(traits, "difficulty", "difficulty"),
      difficulties,
      "difficulty",
    ),
    ...(sunlight ? { sunlight } : {}),
    ...(sunlightSummary ? { sunlightSummary } : {}),
    ...(waterNeed ? { waterNeed } : {}),
    ...(wateringSummary ? { wateringSummary } : {}),
    ...(waterEveryDays !== undefined ? { waterEveryDays } : {}),
    ...(fertilizeEveryDays !== undefined ? { fertilizeEveryDays } : {}),
    ...(flowering !== undefined ? { flowering } : {}),
    ...(season ? { season } : {}),
    ...(blurb ? { blurb } : {}),
    care,
    sources: plantSources,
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
