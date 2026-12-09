import { plantImageKeys } from "@/lib/plant-images";
import { describe, expect, it } from "vitest";

import {
  filterLibraryPlants,
  findLibraryPlant,
  getLibraryPlantCare,
  LIBRARY,
  searchLibraryPlants,
} from "@/lib/data";
import { handlePlantImageError, plantImage } from "@/lib/plant-images";

describe("central plant library", () => {
  it("searches common names, scientific names and alternate names", () => {
    expect(searchLibraryPlants("basil").map((plant) => plant.id)).toContain("l4");
    expect(searchLibraryPlants("Ocimum").map((plant) => plant.id)).toContain("l4");
    expect(searchLibraryPlants("devil").map((plant) => plant.id)).toContain("l11");
    expect(searchLibraryPlants("Ficus lyrata").map((plant) => plant.id)).toContain("l9");
    expect(searchLibraryPlants("Fragaria").map((plant) => plant.id)).toContain("l7");
  });

  it("searches structured taxonomic options and their synonyms", () => {
    const plant = LIBRARY.find((entry) => entry.id === "l7");
    if (!plant) throw new Error("Alpine Strawberry catalog record is missing.");
    const withTaxonomy = [
      {
        ...plant,
        taxonomicOptions: [
          {
            rank: "cultivar" as const,
            name: "Fragaria vesca 'Alexandria'",
            synonyms: ["Alexandria strawberry"],
          },
        ],
      },
    ];

    expect(
      searchLibraryPlants("Alexandria strawberry", withTaxonomy).map((entry) => entry.id),
    ).toEqual(["l7"]);
  });

  it("returns the same library record for library and garden selection", () => {
    const plant = findLibraryPlant("l10");
    expect(plant?.name).toBe("Snake Plant");
    expect(plant?.latin).toBe("Dracaena trifasciata");
    expect(plant?.imageKey).toBe("snake-plant");
    expect(plant?.sunlight).toBe("Bright Indirect");
    expect(plant?.sunlightSummary).toContain("tolerates lower light");
  });

  it("combines category, environment and care filters", () => {
    const filtered = filterLibraryPlants(searchLibraryPlants(""), {
      category: "Houseplants",
      environment: "Indoor",
      waterNeed: "Low",
    });

    expect(filtered.map((plant) => plant.id)).toEqual(expect.arrayContaining(["l10", "l11", "l54", "l58", "l59"]));
    expect(filtered.every((plant) => plant.category === "Houseplants" && plant.waterNeed === "Low")).toBe(true);
  });

  it("does not invent plant-specific care for fields absent from the catalog record", () => {
    const plant = findLibraryPlant("l10");
    if (!plant) throw new Error("Snake Plant catalog record is missing.");
    const care = getLibraryPlantCare(plant);

    expect(care.watering).toBe(plant?.wateringSummary);
    expect(care.soil).toBeUndefined();
    expect(care.fertilizing).toBeUndefined();
    expect(care.temperature).toBeUndefined();
    expect(care.problems).toBeUndefined();
  });

  it("contains 72 total records after adding 60 core plants without replacing the original 12", () => {
    expect(LIBRARY).toHaveLength(72);
    expect(new Set(LIBRARY.map((plant) => plant.id)).size).toBe(72);
    expect(LIBRARY.slice(0, 12).map((plant) => plant.id)).toEqual(
      Array.from({ length: 12 }, (_, index) => `l${index + 1}`),
    );
    expect(LIBRARY.slice(12).map((plant) => plant.id)).toEqual(
      Array.from({ length: 60 }, (_, index) => `l${index + 13}`),
    );
  });

  it("keeps every new plant's taxonomy, care and image attribution unverified", () => {
    const additions = LIBRARY.filter((plant) => Number(plant.id.slice(1)) >= 13);
    expect(additions).toHaveLength(60);
    for (const plant of additions) {
      expect(plant.verifications?.map((entry) => entry.subject).sort()).toEqual([
        "care",
        "image_attribution",
        "taxonomy",
      ]);
      expect(plant.verifications?.every((entry) => entry.status === "unverified")).toBe(true);
      expect(plant.imageAttribution?.verificationStatus).toBe("unverified");
      if (plant.imageKey) expect(plantImageKeys).toContain(plant.imageKey);
    }
  });

  it("uses a neutral image placeholder instead of an unrelated plant image", () => {
    expect(plantImage("unknown-catalog-key")).not.toBe(plantImage("monstera"));
  });

  it("replaces a failed plant image with the neutral placeholder", () => {
    const image = document.createElement("img");
    image.src = "/missing-plant.jpg";

    handlePlantImageError({ currentTarget: image });

    expect(image.src).toBe(new URL(plantImage("unknown-catalog-key"), window.location.href).href);
    expect(image.onerror).toBeNull();
  });
});
