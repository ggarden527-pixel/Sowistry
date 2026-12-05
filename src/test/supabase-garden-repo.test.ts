import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import type { Database } from "@/integrations/supabase/types";
import type { Plant } from "@/lib/inventory";
import { createSupabasePlantCatalogRepo } from "@/lib/repo/plant-catalog";
import { createSupabaseGardenRepo, createSupabaseNewsletterRepo } from "@/lib/repo/supabase";
import type { Task } from "@/lib/tasks";

const basil: Plant = {
  id: "plant-1",
  libraryPlantId: "l4",
  name: "Basil",
  species: "Ocimum basilicum",
  imageKey: "basil",
  location: "Kitchen",
  lastWatered: "2026-11-12",
  waterEveryDays: 2,
  sunlight: "Full Sun",
  lastFertilized: "2026-11-01",
  fertilizeEveryDays: 21,
  health: "Healthy",
};

const basilRow = {
  user_id: "user-1",
  id: "plant-1",
  catalog_id: "l4",
  name: "Basil",
  species: "Ocimum basilicum",
  image_key: "basil",
  location: "Kitchen",
  last_watered: "2026-11-12",
  water_every_days: 2,
  sunlight: "Full Sun",
  last_fertilized: "2026-11-01",
  fertilize_every_days: 21,
  health: "Healthy",
};

type Req = { method: string; url: URL; body: unknown };

/** A fake Supabase REST endpoint: GETs return the given rows per table, writes succeed. */
function createTestClient(tables: Record<string, unknown[]> = {}, status = 200) {
  const requests: Req[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    const method = init?.method ?? "GET";
    requests.push({ method, url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (status >= 400) {
      return new Response(JSON.stringify({ message: "failed", code: "XX000" }), {
        status,
        headers: { "content-type": "application/json" },
      });
    }
    if (method === "GET") {
      const rows = tables[url.pathname.replace("/rest/v1/", "")] ?? [];
      const single =
        (init?.headers as Record<string, string> | undefined)?.["Accept"] ===
        "application/vnd.pgrst.object+json";
      return new Response(JSON.stringify(single ? (rows[0] ?? null) : rows), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (method === "PATCH") {
      const body = JSON.parse(String(init?.body)) as { catalog_id: string };
      return new Response(JSON.stringify({ catalog_id: body.catalog_id }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return new Response(null, { status: 201 });
  };
  const client = createClient<Database>("https://example.supabase.co", "test-publishable-key", {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { fetch: fetcher },
  });
  return { client, requests };
}

describe("Supabase garden repository", () => {
  it("loads only the signed-in user's plants, tasks and profile", async () => {
    const { client, requests } = createTestClient({ plants: [basilRow] });
    const garden = await createSupabaseGardenRepo(client).load("user-1");

    expect(garden.plants).toEqual([basil]);
    const paths = requests.map(
      (r) =>
        `${r.url.pathname}?${r.url.searchParams.get("user_id") ?? r.url.searchParams.get("id")}`,
    );
    expect(paths).toEqual(
      expect.arrayContaining([
        "/rest/v1/profiles?eq.user-1",
        "/rest/v1/plants?eq.user-1",
        "/rest/v1/tasks?eq.user-1",
      ]),
    );
  });

  it("keeps custom user plants without a catalog link intact", async () => {
    const { libraryPlantId: _, ...basilWithoutCatalog } = basil;
    const customPlant: Plant = {
      ...basilWithoutCatalog,
      id: "custom-1",
      name: "Grandma's Heirloom",
      species: "Unknown cultivar",
    };
    const customRow = {
      ...basilRow,
      id: "custom-1",
      catalog_id: null,
      name: "Grandma's Heirloom",
      species: "Unknown cultivar",
    };
    const { client, requests } = createTestClient({ plants: [customRow] });
    const repo = createSupabaseGardenRepo(client);

    const loaded = await repo.load("user-1");
    expect(loaded.plants).toEqual([customPlant]);

    await repo.savePlants("user-1", [customPlant]);
    const write = requests.find((r) => r.method === "POST");
    expect(write?.body).toEqual([customRow]);
  });

  it("links legacy plants by exact scientific name without changing personal care settings", async () => {
    const legacyRow = {
      ...basilRow,
      catalog_id: null,
      water_every_days: 5,
      fertilize_every_days: 42,
    };
    const { client, requests } = createTestClient({
      plants: [legacyRow],
      plant_catalog: [{ id: "l4", scientific_name: "Ocimum basilicum" }],
    });

    const garden = await createSupabaseGardenRepo(client).load("user-1");

    expect(garden.plants[0]).toMatchObject({
      libraryPlantId: "l4",
      waterEveryDays: 5,
      fertilizeEveryDays: 42,
    });
    const backfill = requests.find((request) => request.method === "PATCH");
    expect(backfill?.body).toEqual({ catalog_id: "l4" });
    expect(backfill?.url.searchParams.get("user_id")).toBe("eq.user-1");
    expect(backfill?.url.searchParams.get("id")).toBe("eq.plant-1");
    expect(backfill?.url.searchParams.get("catalog_id")).toBe("is.null");
  });

  it("saves one plant as a single-row upsert, leaving the user's other plants alone", async () => {
    const { client, requests } = createTestClient();
    await createSupabaseGardenRepo(client).savePlants("user-1", [basil]);

    expect(requests).toHaveLength(1);
    expect(requests[0]?.method).toBe("POST");
    expect(requests[0]?.url.searchParams.get("on_conflict")).toBe("user_id,id");
    expect(requests[0]?.body).toEqual([basilRow]);
  });

  describe("Supabase plant catalog repository", () => {
    it("loads the published catalog with source verification and care records", async () => {
      const { client, requests } = createTestClient({
        plant_catalog: [
          {
            id: "l4",
            common_name: "Sweet Basil",
            scientific_name: "Ocimum basilicum",
            taxonomy: {
              genus: "Ocimum",
              specific_epithet: "basilicum",
              family: "Lamiaceae",
              alternate_names: ["Basil"],
              taxonomic_options: [
                {
                  id: "l4:variety",
                  rank: "botanical_variety",
                  name: "Ocimum basilicum var. minimum",
                  parent_id: "l4",
                  synonyms: ["Greek basil"],
                  external_identifiers: { gbif: "123" },
                },
              ],
            },
            care: {
              sunlight: "Full Sun",
              sunlight_summary: "Sunny site.",
              water_need: "Moderate",
              watering_summary: "Check soil moisture first.",
              water_reminder_days: 2,
              fertilize_reminder_days: 21,
              season: "Summer",
              blurb: "An aromatic herb.",
            },
            traits: {
              category: "Herbs",
              difficulty: "Easy",
              plant_type: "Annual",
              edible: true,
              flowering: true,
            },
            image_key: "basil",
            image_attribution: { origin: "ai_generated", verification_status: "unverified" },
            publication_status: "published",
            created_at: "2026-12-02T00:00:00Z",
            updated_at: "2026-12-02T00:00:00Z",
          },
        ],
        catalog_sources: [
          {
            id: "l4:import",
            catalog_id: "l4",
            title: "Existing Sowistry plant library",
            url: null,
            publisher: "Sowistry",
            source_kind: "internal_import",
            notes: "Not externally verified.",
            accessed_at: null,
            created_at: "2026-12-02T00:00:00Z",
            updated_at: "2026-12-02T00:00:00Z",
          },
        ],
        catalog_verifications: [
          {
            id: "l4:care",
            catalog_id: "l4",
            subject: "care",
            content_snapshot: {},
            status: "unverified",
            source_id: "l4:import",
            reviewer: "Data team",
            verified_at: "2026-12-01T00:00:00Z",
            notes: "Imported; no external horticultural citation.",
            created_at: "2026-12-02T00:00:00Z",
            updated_at: "2026-12-02T00:00:00Z",
          },
        ],
      });

      const [plant] = await createSupabasePlantCatalogRepo(client).listPublished();

      expect(plant).toMatchObject({
        id: "l4",
        name: "Sweet Basil",
        genus: "Ocimum",
        specificEpithet: "basilicum",
        taxonomicOptions: [
          {
            rank: "botanical_variety",
            name: "Ocimum basilicum var. minimum",
            id: "l4:variety",
            parentId: "l4",
            synonyms: ["Greek basil"],
            externalIdentifiers: { gbif: "123" },
          },
        ],
        waterEveryDays: 2,
        sources: [
          {
            id: "l4:import",
            title: "Existing Sowistry plant library",
            kind: "internal_import",
            publisher: "Sowistry",
            notes: "Not externally verified.",
          },
        ],
        verifications: [
          {
            subject: "care",
            status: "unverified",
            sourceTitle: "Existing Sowistry plant library",
            reviewer: "Data team",
            verifiedAt: "2026-12-01T00:00:00Z",
          },
        ],
        care: {
          watering: "Check soil moisture first.",
          sunlight: "Full Sun",
        },
      });
      expect(plant?.care?.soil).toBeUndefined();
      expect(requests.map((request) => request.url.pathname)).toEqual([
        "/rest/v1/plant_catalog",
        "/rest/v1/catalog_sources",
        "/rest/v1/catalog_verifications",
      ]);
    });

    it("loads published plants when optional care data and reminder estimates are absent", async () => {
      const { client } = createTestClient({
        plant_catalog: [
          {
            id: "l-sparse",
            common_name: "Unenriched Plant",
            scientific_name: "Plantus example",
            taxonomy: { genus: "Plantus", specific_epithet: "example" },
            care: {},
            traits: { category: "Flowers", difficulty: "Easy" },
            image_key: "marigold",
            image_attribution: {},
            publication_status: "published",
            created_at: "2026-12-02T00:00:00Z",
            updated_at: "2026-12-02T00:00:00Z",
          },
        ],
      });

      const [plant] = await createSupabasePlantCatalogRepo(client).listPublished();

      expect(plant).toMatchObject({
        id: "l-sparse",
        name: "Unenriched Plant",
        latin: "Plantus example",
        category: "Flowers",
        difficulty: "Easy",
      });
      expect(plant?.sunlight).toBeUndefined();
      expect(plant?.waterNeed).toBeUndefined();
      expect(plant?.waterEveryDays).toBeUndefined();
      expect(plant?.fertilizeEveryDays).toBeUndefined();
      expect(plant?.care?.watering).toBeUndefined();
      expect(plant?.care?.soil).toBeUndefined();
    });
  });

  it("deletes exactly one plant belonging to that user", async () => {
    const { client, requests } = createTestClient();
    await createSupabaseGardenRepo(client).deletePlant("user-1", "plant-1");

    expect(requests[0]?.method).toBe("DELETE");
    expect(requests[0]?.url.searchParams.get("user_id")).toBe("eq.user-1");
    expect(requests[0]?.url.searchParams.get("id")).toBe("eq.plant-1");
  });

  it("stores optional task fields as empty values rather than dropping the task", async () => {
    const task: Task = {
      id: "t1",
      title: "Water basil",
      type: "water",
      due: "2026-11-13",
      done: false,
    };
    const { client, requests } = createTestClient();
    await createSupabaseGardenRepo(client).saveTasks("user-1", [task]);

    expect(requests[0]?.body).toEqual([
      {
        user_id: "user-1",
        id: "t1",
        title: "Water basil",
        type: "water",
        due: "2026-11-13",
        time: null,
        image_key: null,
        plant_id: null,
        done: false,
      },
    ]);
  });

  it("moves a preview-mode garden on this device into the account on first load", async () => {
    const userId = `migration-${crypto.randomUUID()}`;
    window.localStorage.setItem(
      `sowistry:garden:${userId}`,
      JSON.stringify({ plants: [basil], tasks: [], profile: null }),
    );
    const { client, requests } = createTestClient();
    try {
      const garden = await createSupabaseGardenRepo(client).load(userId);
      expect(garden.plants).toEqual([basil]);
      const write = requests.find((r) => r.method === "POST");
      expect(write?.url.pathname).toBe("/rest/v1/plants");
      expect(write?.body).toEqual([{ ...basilRow, user_id: userId }]);
    } finally {
      window.localStorage.removeItem(`sowistry:garden:${userId}`);
    }
  });

  it("surfaces database errors instead of claiming writes succeeded", async () => {
    const { client } = createTestClient({}, 500);
    await expect(createSupabaseGardenRepo(client).savePlants("user-1", [basil])).rejects.toThrow();
  });
});

describe("Supabase newsletter sign-ups", () => {
  it("adds the email to the list", async () => {
    const { client, requests } = createTestClient();
    await expect(createSupabaseNewsletterRepo(client).subscribe("grow@example.com")).resolves.toBe(
      "subscribed",
    );
    expect(requests[0]?.url.pathname).toBe("/rest/v1/newsletter_subscribers");
    expect(requests[0]?.body).toEqual({ email: "grow@example.com" });
  });
});
