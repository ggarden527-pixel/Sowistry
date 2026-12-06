import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Droplets, Plus, Search, Sun, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/app/bits";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  LOCATIONS,
  filterLibraryPlants,
  getLibraryPlantCare,
  searchLibraryPlants,
  type CatalogVerification,
  type LibraryCategory,
  type LibraryPlant,
  type WaterNeed,
} from "@/lib/data";
import { getToday, toISO } from "@/lib/dates";
import { useAuth } from "@/lib/auth/context";
import { useGarden } from "@/lib/garden-store";
import { SUNLIGHT_LEVELS } from "@/lib/inventory";
import { handlePlantImageError, plantImage } from "@/lib/plant-images";
import { PLANT_CATALOG_QUERY_KEY, plantCatalogRepo } from "@/lib/repo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_site/library")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Plant Library — Sowistry" },
      {
        name: "description",
        content:
          "Browse vegetables, herbs, fruits, houseplants and flowers with care needs for each.",
      },
      { property: "og:title", content: "Plant Library — Sowistry" },
      {
        property: "og:description",
        content: "Browse plants with sunlight, watering and seasonal care needs.",
      },
    ],
  }),
  component: LibraryPage,
});

const CATEGORIES: ("All" | LibraryCategory)[] = [
  "All",
  "Vegetables",
  "Herbs",
  "Fruits",
  "Houseplants",
  "Flowers",
];
const SUNLIGHT_OPTIONS = SUNLIGHT_LEVELS;

const difficultyStyle = {
  Easy: "bg-leaf-soft text-primary",
  Moderate: "bg-warning-soft text-warning",
  Expert: "bg-destructive-soft text-destructive",
};

function safeHttpUrl(value?: string): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function VerificationNote({ verification }: { verification: CatalogVerification | undefined }) {
  if (!verification) {
    return <p className="mt-2 text-xs text-muted-foreground">Verification status unavailable.</p>;
  }
  const sourceUrl = safeHttpUrl(verification.sourceUrl);
  const verifiedDate =
    verification.verifiedAt && Number.isFinite(Date.parse(verification.verifiedAt))
      ? new Date(verification.verifiedAt).toLocaleDateString()
      : undefined;
  return (
    <p className="mt-2 text-xs text-muted-foreground">
      {verification.status === "verified"
        ? "Verified"
        : verification.status === "disputed"
          ? "Disputed"
          : "Unverified"}
      {verifiedDate ? ` by ${verification.reviewer ?? "reviewer"} on ${verifiedDate}` : ""}
      {verification.notes ? ` — ${verification.notes}` : ""}
      {sourceUrl && (
        <>
          {" · "}
          <a
            href={sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            {verification.sourceTitle ?? verification.publisher ?? "Source"}
          </a>
        </>
      )}
    </p>
  );
}

function LibraryPage() {
  const { addPlant, ready } = useGarden();
  const { user } = useAuth();
  const navigate = useNavigate();
  const {
    data: libraryPlants = [],
    isLoading: catalogLoading,
    error: catalogError,
    refetch,
  } = useQuery({
    queryKey: PLANT_CATALOG_QUERY_KEY,
    queryFn: () => plantCatalogRepo.listPublished(),
    staleTime: 5 * 60 * 1000,
  });
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]>("All");
  const [q, setQ] = useState("");
  const [environment, setEnvironment] = useState<"All" | "Indoor" | "Outdoor">("All");
  const [difficulty, setDifficulty] = useState<"All" | "Easy" | "Moderate" | "Expert">("All");
  const [sunlight, setSunlight] = useState<"All" | (typeof SUNLIGHT_OPTIONS)[number]>("All");
  const [waterNeed, setWaterNeed] = useState<"All" | WaterNeed>("All");
  const [season, setSeason] = useState("All");
  const [edible, setEdible] = useState<"All" | "Yes" | "No">("All");
  const [flowering, setFlowering] = useState<"All" | "Yes" | "No">("All");
  const [sort, setSort] = useState<
    "name" | "easy" | "low-water" | "high-water" | "indoor" | "outdoor"
  >("name");
  const [selected, setSelected] = useState<LibraryPlant | null>(null);
  const [adding, setAdding] = useState<LibraryPlant | null>(null);
  const [location, setLocation] = useState("Living Room");
  const [waterDays, setWaterDays] = useState(7);
  const [fertilizeDays, setFertilizeDays] = useState(30);

  const seasons = useMemo(
    () => [...new Set(libraryPlants.map((plant) => plant.season).filter(Boolean))].sort(),
    [libraryPlants],
  );
  const suggestions = useMemo(
    () => searchLibraryPlants(q, libraryPlants).slice(0, 6),
    [q, libraryPlants],
  );
  const activeFilters =
    cat !== "All" ||
    environment !== "All" ||
    difficulty !== "All" ||
    sunlight !== "All" ||
    waterNeed !== "All" ||
    season !== "All" ||
    edible !== "All" ||
    flowering !== "All";

  const list = useMemo(() => {
    const matches = filterLibraryPlants(searchLibraryPlants(q, libraryPlants), {
      category: cat,
      environment,
      difficulty,
      sunlight,
      waterNeed,
      season,
      edible: edible === "All" ? "All" : edible === "Yes",
      flowering: flowering === "All" ? "All" : flowering === "Yes",
    });
    const difficultyRank = { Easy: 0, Moderate: 1, Expert: 2 };
    const waterRank = { Low: 0, Moderate: 1, High: 2 };
    const compareWaterNeed = (a: LibraryPlant, b: LibraryPlant, descending = false) => {
      if (!a.waterNeed && !b.waterNeed) return a.name.localeCompare(b.name);
      if (!a.waterNeed) return 1;
      if (!b.waterNeed) return -1;
      return descending
        ? waterRank[b.waterNeed] - waterRank[a.waterNeed]
        : waterRank[a.waterNeed] - waterRank[b.waterNeed];
    };
    return [...matches].sort((a, b) => {
      if (sort === "easy") return difficultyRank[a.difficulty] - difficultyRank[b.difficulty];
      if (sort === "low-water") return compareWaterNeed(a, b);
      if (sort === "high-water") return compareWaterNeed(a, b, true);
      if (sort === "indoor")
        return (
          Number(b.environment?.includes("Indoor")) - Number(a.environment?.includes("Indoor"))
        );
      if (sort === "outdoor")
        return (
          Number(b.environment?.includes("Outdoor")) - Number(a.environment?.includes("Outdoor"))
        );
      return a.name.localeCompare(b.name);
    });
  }, [
    cat,
    q,
    difficulty,
    environment,
    sunlight,
    waterNeed,
    season,
    edible,
    flowering,
    sort,
    libraryPlants,
  ]);

  const addFromLibrary = (p: LibraryPlant) => {
    if (!user) {
      toast("Sign in to start your garden", {
        description: `Create a free account to add ${p.name} and get watering reminders.`,
      });
      void navigate({ to: "/auth", search: { mode: "signup", redirect: "/library" } });
      return;
    }
    if (!ready) return;
    setLocation(p.category === "Houseplants" ? "Living Room" : "Raised Bed A");
    setWaterDays(p.waterEveryDays ?? 7);
    setFertilizeDays(p.fertilizeEveryDays ?? 30);
    setSelected(null);
    setAdding(p);
  };

  const confirmAdd = () => {
    if (!adding || !ready) return;
    const today = toISO(getToday());
    addPlant({
      libraryPlantId: adding.id,
      name: adding.name,
      species: adding.latin,
      imageKey: adding.imageKey,
      location,
      sunlight: adding.sunlight ?? "Indirect Light",
      waterEveryDays: Math.max(1, waterDays),
      fertilizeEveryDays: Math.max(1, fertilizeDays),
      health: "Healthy",
      lastWatered: today,
      lastFertilized: today,
    });
    toast.success(`${adding.name} added to My Garden`);
    setAdding(null);
  };

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Plant Library"
        subtitle="Explore shared plant records, practical care details, and estimates you can personalize for your garden."
      />

      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={cn(
                "shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors",
                cat === c
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-card text-muted-foreground hover:text-primary",
              )}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="flex gap-2 lg:w-auto">
          <div className="relative flex-1 lg:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name or scientific name…"
              aria-label="Search the library"
              className="h-10 w-full rounded-xl border border-border bg-card pl-10 pr-3 text-sm outline-none focus:border-leaf"
            />
            {q.trim() && suggestions.length > 0 && (
              <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-xl border border-border bg-card p-1 shadow-lift">
                {suggestions.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelected(p);
                      setQ(p.name);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg p-2 text-left hover:bg-secondary"
                  >
                    <img
                      src={plantImage(p.imageKey)}
                      onError={handlePlantImageError}
                      alt=""
                      className="h-9 w-9 rounded-md object-cover"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{p.name}</span>
                      <span className="block truncate text-xs italic text-muted-foreground">
                        {p.latin}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <SlidersHorizontal className="mr-1 h-4 w-4 text-muted-foreground" />
        <select
          aria-label="Growing environment"
          value={environment}
          onChange={(e) => setEnvironment(e.target.value as typeof environment)}
          className="h-9 rounded-lg border border-border bg-card px-3 text-xs font-semibold"
        >
          <option>All</option>
          <option>Indoor</option>
          <option>Outdoor</option>
        </select>
        <select
          aria-label="Difficulty"
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
          className="h-9 rounded-lg border border-border bg-card px-3 text-xs font-semibold"
        >
          <option>All</option>
          <option>Easy</option>
          <option>Moderate</option>
          <option>Expert</option>
        </select>
        <select
          aria-label="Sunlight requirement"
          value={sunlight}
          onChange={(e) => setSunlight(e.target.value as typeof sunlight)}
          className="h-9 rounded-lg border border-border bg-card px-3 text-xs font-semibold"
        >
          <option value="All">All light</option>
          {SUNLIGHT_OPTIONS.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
        <select
          aria-label="Water needs"
          value={waterNeed}
          onChange={(e) => setWaterNeed(e.target.value as typeof waterNeed)}
          className="h-9 rounded-lg border border-border bg-card px-3 text-xs font-semibold"
        >
          <option value="All">All water needs</option>
          <option>Low</option>
          <option>Moderate</option>
          <option>High</option>
        </select>
        <select
          aria-label="Growing season"
          value={season}
          onChange={(e) => setSeason(e.target.value)}
          className="h-9 rounded-lg border border-border bg-card px-3 text-xs font-semibold"
        >
          <option value="All">All seasons</option>
          {seasons.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
        <select
          aria-label="Edible plants"
          value={edible}
          onChange={(e) => setEdible(e.target.value as typeof edible)}
          className="h-9 rounded-lg border border-border bg-card px-3 text-xs font-semibold"
        >
          <option value="All">Edible: any</option>
          <option>Yes</option>
          <option>No</option>
        </select>
        <select
          aria-label="Flowering plants"
          value={flowering}
          onChange={(e) => setFlowering(e.target.value as typeof flowering)}
          className="h-9 rounded-lg border border-border bg-card px-3 text-xs font-semibold"
        >
          <option value="All">Flowering: any</option>
          <option>Yes</option>
          <option>No</option>
        </select>
        <select
          aria-label="Sort plants"
          value={sort}
          onChange={(e) => setSort(e.target.value as typeof sort)}
          className="h-9 rounded-lg border border-border bg-card px-3 text-xs font-semibold"
        >
          <option value="name">Alphabetical</option>
          <option value="easy">Easiest to grow</option>
          <option value="low-water">Lowest water needs</option>
          <option value="high-water">Highest water needs</option>
          <option value="indoor">Best indoors</option>
          <option value="outdoor">Best outdoors</option>
        </select>
        {activeFilters && (
          <button
            type="button"
            onClick={() => {
              setCat("All");
              setEnvironment("All");
              setDifficulty("All");
              setSunlight("All");
              setWaterNeed("All");
              setSeason("All");
              setEdible("All");
              setFlowering("All");
            }}
            className="h-9 rounded-lg px-3 text-xs font-semibold text-muted-foreground hover:text-primary"
          >
            Clear filters
          </button>
        )}
      </div>

      {!catalogLoading && !catalogError && libraryPlants.length > 0 && (
        <p className="mb-5 text-sm text-muted-foreground" role="status">
          Showing {list.length} of {libraryPlants.length} plants
        </p>
      )}

      {catalogLoading && (
        <p role="status" className="py-16 text-center text-sm text-muted-foreground">
          Loading plant records…
        </p>
      )}
      {!catalogLoading && catalogError && (
        <div role="alert" className="surface flex flex-col items-center gap-3 p-8 text-center">
          <p className="text-sm text-muted-foreground">
            The plant catalog couldn’t be loaded.{" "}
            {catalogError instanceof Error ? catalogError.message : "Please try again."}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-primary"
          >
            Try again
          </button>
        </div>
      )}
      {!catalogLoading && !catalogError && list.length === 0 && (
        <p className="py-16 text-center text-sm text-muted-foreground">
          {libraryPlants.length
            ? "No plants match those search and filter choices."
            : "No published plant records are available yet."}
        </p>
      )}

      {!catalogLoading && !catalogError && (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {list.map((p) => (
            <article
              key={p.id}
              className="surface group flex flex-col overflow-hidden transition-shadow hover:shadow-lift"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                <button
                  type="button"
                  onClick={() => setSelected(p)}
                  className="h-full w-full"
                  aria-label={`View ${p.name} profile`}
                >
                  <img
                    src={plantImage(p.imageKey)}
                    onError={handlePlantImageError}
                    alt={p.name}
                    loading="lazy"
                    width={816}
                    height={816}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </button>
                <span
                  className={cn(
                    "absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold",
                    difficultyStyle[p.difficulty],
                  )}
                >
                  {p.difficulty}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-5">
                <p className="eyebrow">{p.category}</p>
                <button
                  type="button"
                  onClick={() => setSelected(p)}
                  className="mt-1 text-left font-display text-lg font-semibold hover:text-primary"
                >
                  {p.name}
                </button>
                <p className="text-xs italic text-muted-foreground">{p.latin}</p>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {p.blurb ?? "No overview is stored for this plant yet."}
                </p>
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-md bg-background px-2 py-1 font-medium text-foreground">
                    <Sun className="h-3.5 w-3.5 text-sun" /> {p.sunlight ?? "Light not specified"}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-background px-2 py-1 font-medium text-foreground">
                    <Droplets className="h-3.5 w-3.5 text-water" />{" "}
                    {p.waterNeed ? `${p.waterNeed} water` : "Water needs not specified"}
                  </span>
                  <span className="rounded-md bg-background px-2 py-1 font-medium text-foreground">
                    {p.season ?? "Season not specified"}
                  </span>
                  <span className="rounded-md bg-background px-2 py-1 font-medium text-muted-foreground">
                    Feeding schedule unverified
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(p)}
                  className="mt-4 text-left text-sm font-semibold text-primary underline-offset-4 hover:underline"
                >
                  View details
                </button>
                <button
                  type="button"
                  onClick={() => addFromLibrary(p)}
                  className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-secondary text-sm font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  <Plus className="h-4 w-4" /> Add to my garden
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-3xl">
          {selected &&
            (() => {
              const care = getLibraryPlantCare(selected);
              const taxonomyVerification = selected.verifications?.find(
                (entry) => entry.subject === "taxonomy",
              );
              const careVerification = selected.verifications?.find(
                (entry) => entry.subject === "care",
              );
              const imageVerification = selected.verifications?.find(
                (entry) => entry.subject === "image_attribution",
              );
              const missingCareSections = [
                ["Watering", care.watering],
                ["Sunlight", care.sunlight],
                ["Soil", care.soil],
                ["Climate", care.temperature || care.humidity],
                ["Seasonal care", care.seasonal],
                ["Maintenance", care.maintenance],
                ["Propagation", care.propagation],
                ["Pests and diseases", care.problems?.length],
              ]
                .filter(([, value]) => !value)
                .map(([label]) => label);
              return (
                <>
                  <DialogHeader>
                    <DialogTitle className="font-display text-3xl text-primary">
                      {selected.name}
                    </DialogTitle>
                    <DialogDescription className="italic">{selected.latin}</DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-5 md:grid-cols-[220px_1fr]">
                    <img
                      src={plantImage(selected.imageKey)}
                      onError={handlePlantImageError}
                      alt={selected.name}
                      className="aspect-square w-full rounded-xl object-cover"
                    />
                    <div>
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {care.introduction ?? "No overview is stored for this plant yet."}
                      </p>
                      <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                        <span className="rounded-lg bg-secondary px-3 py-2">
                          <strong>Family:</strong> {selected.family ?? "Not specified"}
                        </span>
                        {selected.genus && (
                          <span className="rounded-lg bg-secondary px-3 py-2">
                            <strong>Genus:</strong> {selected.genus}
                          </span>
                        )}
                        {selected.specificEpithet && (
                          <span className="rounded-lg bg-secondary px-3 py-2">
                            <strong>Specific epithet:</strong> {selected.specificEpithet}
                          </span>
                        )}
                        <span className="rounded-lg bg-secondary px-3 py-2">
                          <strong>Plant type:</strong> {selected.plantType ?? "Not specified"}
                        </span>
                        <span className="rounded-lg bg-secondary px-3 py-2">
                          <strong>Difficulty:</strong> {selected.difficulty}
                        </span>
                        <span className="rounded-lg bg-secondary px-3 py-2">
                          <strong>Mature size:</strong> {selected.matureSize ?? "Not specified"}
                        </span>
                        <span className="rounded-lg bg-secondary px-3 py-2">
                          <strong>Environment:</strong> {selected.environment ?? "Not specified"}
                        </span>
                        <span className="rounded-lg bg-secondary px-3 py-2">
                          <strong>Native region:</strong> {selected.nativeRegion ?? "Not specified"}
                        </span>
                        <span className="rounded-lg bg-secondary px-3 py-2">
                          <strong>Growing season:</strong> {selected.season ?? "Not specified"}
                        </span>
                      </div>
                      {selected.alternateNames && selected.alternateNames.length > 0 && (
                        <p className="mt-3 text-xs text-muted-foreground">
                          Also known as: {selected.alternateNames.join(", ")}
                        </p>
                      )}
                      {selected.taxonomicOptions && selected.taxonomicOptions.length > 0 && (
                        <div className="mt-3 rounded-lg bg-secondary p-3 text-xs">
                          <strong>Taxonomic options</strong>
                          <ul className="mt-1 space-y-1">
                            {selected.taxonomicOptions.map((option) => (
                              <li key={option.id ?? `${option.rank}:${option.name}`}>
                                <span className="capitalize">{option.rank.replace("_", " ")}:</span>{" "}
                                <em>{option.name}</em>
                                {option.synonyms?.length
                                  ? ` · Synonyms: ${option.synonyms.join(", ")}`
                                  : ""}
                                {option.accepted === false ? " · synonym" : ""}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      <p className="mt-3 rounded-lg border border-border p-3 text-xs text-muted-foreground">
                        Care data is unverified unless marked otherwise. Missing fields are not
                        available in the catalog; reminder intervals are estimates, not verified
                        schedules.
                      </p>
                      {missingCareSections.length > 0 && (
                        <p className="mt-2 text-xs text-muted-foreground">
                          Care details not yet stored: {missingCareSections.join(", ")}.
                        </p>
                      )}
                      <VerificationNote verification={taxonomyVerification} />
                      {selected.imageAttribution && (
                        <p className="mt-2 text-xs text-muted-foreground">
                          Image:{" "}
                          {selected.imageAttribution.credit ??
                            selected.imageAttribution.origin ??
                            "Attribution unavailable"}
                          {selected.imageAttribution.license
                            ? ` · ${selected.imageAttribution.license}`
                            : ""}
                          {safeHttpUrl(selected.imageAttribution.sourceUrl) && (
                            <>
                              {" · "}
                              <a
                                href={safeHttpUrl(selected.imageAttribution.sourceUrl)}
                                target="_blank"
                                rel="noreferrer"
                                className="underline underline-offset-2"
                              >
                                Image source
                              </a>
                            </>
                          )}
                        </p>
                      )}
                      <VerificationNote verification={imageVerification} />
                      {selected.sources && selected.sources.length > 0 && (
                        <div className="mt-4 rounded-lg border border-border p-3">
                          <h3 className="text-sm font-semibold">Sources and attribution</h3>
                          <ul className="mt-2 space-y-2">
                            {selected.sources.map((source) => {
                              const sourceUrl = safeHttpUrl(source.url);
                              return (
                                <li key={source.id} className="text-xs text-muted-foreground">
                                  <span className="font-medium text-foreground">
                                    {sourceUrl ? (
                                      <a
                                        href={sourceUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="underline underline-offset-2"
                                      >
                                        {source.title}
                                      </a>
                                    ) : (
                                      source.title
                                    )}
                                  </span>
                                  {source.publisher ? ` · ${source.publisher}` : ""}
                                  {` · ${source.kind.replace("_", " ")}`}
                                  {source.accessedAt
                                    ? ` · Accessed ${new Date(source.accessedAt).toLocaleDateString()}`
                                    : ""}
                                  {source.notes ? (
                                    <span className="block">{source.notes}</span>
                                  ) : null}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>

                  <Accordion
                    type="multiple"
                    defaultValue={["watering"]}
                    className="mt-2 rounded-xl border border-border px-4"
                  >
                    {care.watering && (
                      <AccordionItem value="watering">
                        <AccordionTrigger className="font-display font-semibold text-primary">
                          Watering
                        </AccordionTrigger>
                        <AccordionContent>
                          <p className="text-sm leading-relaxed text-muted-foreground">
                            {care.watering}
                          </p>
                          <p className="mt-2 text-xs text-muted-foreground">
                            {selected.waterEveryDays !== undefined
                              ? `Reminder suggestion: every ${selected.waterEveryDays} days. It is an unverified estimate, not a universal schedule.`
                              : "No watering reminder estimate is stored. Choose a personal reminder based on your plant and conditions."}
                          </p>
                        </AccordionContent>
                      </AccordionItem>
                    )}
                    {care.sunlight && (
                      <AccordionItem value="sunlight">
                        <AccordionTrigger className="font-display font-semibold text-primary">
                          Sunlight
                        </AccordionTrigger>
                        <AccordionContent>
                          <p className="text-sm leading-relaxed text-muted-foreground">
                            {care.sunlight}
                          </p>
                          <VerificationNote verification={careVerification} />
                        </AccordionContent>
                      </AccordionItem>
                    )}
                    {(care.soil || care.fertilizing) && (
                      <AccordionItem value="soil">
                        <AccordionTrigger className="font-display font-semibold text-primary">
                          Soil and fertilizing
                        </AccordionTrigger>
                        <AccordionContent className="space-y-3">
                          {care.soil && (
                            <p className="text-sm leading-relaxed text-muted-foreground">
                              <strong>Soil:</strong> {care.soil}
                            </p>
                          )}
                          {care.fertilizing && (
                            <p className="text-sm leading-relaxed text-muted-foreground">
                              <strong>Fertilizing:</strong> {care.fertilizing}
                            </p>
                          )}
                          <VerificationNote verification={careVerification} />
                        </AccordionContent>
                      </AccordionItem>
                    )}
                    {!care.fertilizing && (
                      <AccordionItem value="fertilizing">
                        <AccordionTrigger className="font-display font-semibold text-primary">
                          Fertilizing
                        </AccordionTrigger>
                        <AccordionContent>
                          <p className="text-sm leading-relaxed text-muted-foreground">
                            {selected.fertilizeEveryDays !== undefined
                              ? `No plant-specific fertilizer recommendation is stored. The ${selected.fertilizeEveryDays}-day value is an unverified reminder estimate, not a feeding recommendation.`
                              : "No plant-specific fertilizer recommendation or reminder estimate is stored."}
                          </p>
                          <VerificationNote verification={careVerification} />
                        </AccordionContent>
                      </AccordionItem>
                    )}
                    {(care.temperature || care.humidity) && (
                      <AccordionItem value="climate">
                        <AccordionTrigger className="font-display font-semibold text-primary">
                          Temperature and humidity
                        </AccordionTrigger>
                        <AccordionContent className="space-y-2">
                          {care.temperature && (
                            <p className="text-sm leading-relaxed text-muted-foreground">
                              {care.temperature}
                            </p>
                          )}
                          {care.humidity && (
                            <p className="text-sm leading-relaxed text-muted-foreground">
                              {care.humidity}
                            </p>
                          )}
                          <VerificationNote verification={careVerification} />
                        </AccordionContent>
                      </AccordionItem>
                    )}
                    {care.seasonal && (
                      <AccordionItem value="seasonal">
                        <AccordionTrigger className="font-display font-semibold text-primary">
                          Seasonal care
                        </AccordionTrigger>
                        <AccordionContent>
                          <p className="text-sm leading-relaxed text-muted-foreground">
                            {care.seasonal}
                          </p>
                          <VerificationNote verification={careVerification} />
                        </AccordionContent>
                      </AccordionItem>
                    )}
                    {care.maintenance && (
                      <AccordionItem value="maintenance">
                        <AccordionTrigger className="font-display font-semibold text-primary">
                          Growth and maintenance
                        </AccordionTrigger>
                        <AccordionContent>
                          <p className="text-sm leading-relaxed text-muted-foreground">
                            {care.maintenance}
                          </p>
                          <VerificationNote verification={careVerification} />
                        </AccordionContent>
                      </AccordionItem>
                    )}
                    {care.propagation && (
                      <AccordionItem value="propagation">
                        <AccordionTrigger className="font-display font-semibold text-primary">
                          Propagation
                        </AccordionTrigger>
                        <AccordionContent>
                          <p className="text-sm leading-relaxed text-muted-foreground">
                            {care.propagation}
                          </p>
                          <VerificationNote verification={careVerification} />
                        </AccordionContent>
                      </AccordionItem>
                    )}
                    {care.problems && care.problems.length > 0 && (
                      <AccordionItem value="problems">
                        <AccordionTrigger className="font-display font-semibold text-primary">
                          Common problems
                        </AccordionTrigger>
                        <AccordionContent>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {care.problems.map((problem) => (
                              <div key={problem.symptom} className="rounded-lg bg-background p-3">
                                <p className="text-sm font-semibold">{problem.symptom}</p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  <strong>Likely cause:</strong> {problem.likelyCause}
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  <strong>Solution:</strong> {problem.solution}
                                </p>
                              </div>
                            ))}
                          </div>
                          <VerificationNote verification={careVerification} />
                        </AccordionContent>
                      </AccordionItem>
                    )}
                    {(selected.edible !== undefined || selected.petSafe !== undefined) && (
                      <AccordionItem value="safety">
                        <AccordionTrigger className="font-display font-semibold text-primary">
                          Safety
                        </AccordionTrigger>
                        <AccordionContent className="space-y-2">
                          {selected.edible !== undefined && (
                            <p className="text-sm leading-relaxed text-muted-foreground">
                              <strong>Edibility:</strong>{" "}
                              {selected.edible
                                ? "The catalog marks this plant as edible."
                                : "The catalog does not mark this plant as edible."}
                            </p>
                          )}
                          {selected.petSafe !== undefined && (
                            <p className="text-sm leading-relaxed text-muted-foreground">
                              <strong>Pet safety:</strong>{" "}
                              {selected.petSafe
                                ? "The catalog marks this plant as pet-safe."
                                : "The catalog does not mark this plant as pet-safe."}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            These catalog flags are unverified and are not a substitute for
                            professional safety guidance.
                          </p>
                        </AccordionContent>
                      </AccordionItem>
                    )}
                  </Accordion>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        addFromLibrary(selected);
                        setSelected(null);
                      }}
                      className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground"
                    >
                      <Plus className="h-4 w-4" /> Add to my garden
                    </button>
                  </div>
                </>
              );
            })()}
        </DialogContent>
      </Dialog>

      <Dialog open={!!adding} onOpenChange={(open) => !open && setAdding(null)}>
        <DialogContent className="rounded-2xl sm:max-w-lg">
          {adding && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-2xl text-primary">
                  Personalize {adding.name}
                </DialogTitle>
                <DialogDescription>
                  Catalog reminder estimates are unverified. If none are stored, the starting values
                  are general personal defaults. Adjust them for your plant and conditions; you can
                  change them later.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <label className="block space-y-1.5 text-sm font-medium">
                  Location
                  <select
                    value={location}
                    onChange={(event) => setLocation(event.target.value)}
                    className="h-10 w-full rounded-lg border border-border bg-card px-3"
                  >
                    {LOCATIONS.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1.5 text-sm font-medium">
                  Watering reminder interval (days)
                  <input
                    type="number"
                    min={1}
                    value={waterDays}
                    onChange={(event) => setWaterDays(Number(event.target.value))}
                    className="h-10 w-full rounded-lg border border-border bg-card px-3"
                  />
                  <span className="block text-xs font-normal text-muted-foreground">
                    {adding.wateringSummary ??
                      "No watering guidance is stored. Choose a reminder based on your plant and growing conditions."}
                  </span>
                </label>
                <label className="block space-y-1.5 text-sm font-medium">
                  Fertilizing reminder interval (days)
                  <input
                    type="number"
                    min={1}
                    value={fertilizeDays}
                    onChange={(event) => setFertilizeDays(Number(event.target.value))}
                    className="h-10 w-full rounded-lg border border-border bg-card px-3"
                  />
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAdding(null)}
                    className="h-10 rounded-lg px-4 text-sm font-semibold text-muted-foreground hover:bg-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={confirmAdd}
                    disabled={waterDays < 1 || fertilizeDays < 1}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" /> Add to my garden
                  </button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
