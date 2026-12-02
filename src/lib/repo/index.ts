import { supabaseClient } from "../auth/supabase";
import { localGardenRepo, localNewsletterRepo, localPlantCatalogRepo } from "./local";
import { createSupabasePlantCatalogRepo } from "./plant-catalog";
import { createSupabaseGardenRepo, createSupabaseNewsletterRepo } from "./supabase";
import type { GardenRepository, NewsletterRepository, PlantCatalogRepository } from "./types";

export * from "./types";
export { mapPlantCatalogRecord } from "./plant-catalog";
export const PLANT_CATALOG_QUERY_KEY = ["plant-catalog"] as const;

/** The single switch between storage backends: Supabase when connected, this device otherwise. */
export const gardenRepo: GardenRepository = supabaseClient
  ? createSupabaseGardenRepo(supabaseClient)
  : localGardenRepo;
export const newsletterRepo: NewsletterRepository = supabaseClient
  ? createSupabaseNewsletterRepo(supabaseClient)
  : localNewsletterRepo;
export const plantCatalogRepo: PlantCatalogRepository = supabaseClient
  ? createSupabasePlantCatalogRepo(supabaseClient)
  : localPlantCatalogRepo;
