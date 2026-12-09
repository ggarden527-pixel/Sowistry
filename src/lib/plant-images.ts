import monstera from "@/assets/plants/monstera.jpg";
import tomato from "@/assets/plants/tomato.jpg";
import basil from "@/assets/plants/basil.jpg";
import snakePlant from "@/assets/plants/snake-plant.jpg";
import lavender from "@/assets/plants/lavender.jpg";
import strawberry from "@/assets/plants/strawberry.jpg";
import fiddle from "@/assets/plants/fiddle-leaf-fig.jpg";
import rosemary from "@/assets/plants/rosemary.jpg";
import pepper from "@/assets/plants/pepper.jpg";
import lettuce from "@/assets/plants/lettuce.jpg";
import marigold from "@/assets/plants/marigold.jpg";
import pothos from "@/assets/plants/pothos.jpg";
import img_potato from "@/assets/plants/potato.jpg";
import img_carrot from "@/assets/plants/carrot.jpg";
import img_cucumber from "@/assets/plants/cucumber.jpg";
import img_broccoli from "@/assets/plants/broccoli.jpg";
import img_mint from "@/assets/plants/mint.jpg";
import img_parsley from "@/assets/plants/parsley.jpg";
import img_cilantro from "@/assets/plants/cilantro.jpg";
import img_thyme from "@/assets/plants/thyme.jpg";
import img_apple from "@/assets/plants/apple.jpg";
import img_lemon from "@/assets/plants/lemon.jpg";
import img_blueberry from "@/assets/plants/blueberry.jpg";
import img_raspberry from "@/assets/plants/raspberry.jpg";
import img_peace_lily from "@/assets/plants/peace-lily.jpg";
import img_spider_plant from "@/assets/plants/spider-plant.jpg";
import img_zz_plant from "@/assets/plants/zz-plant.jpg";
import img_aloe_vera from "@/assets/plants/aloe-vera.jpg";
import img_rose from "@/assets/plants/rose.jpg";
import img_sunflower from "@/assets/plants/sunflower.jpg";
import img_tulip from "@/assets/plants/tulip.jpg";
import img_dahlia from "@/assets/plants/dahlia.jpg";
import placeholder from "@/assets/plants/plant-placeholder.svg";

export const plantImages = {
  monstera,
  tomato,
  basil,
  "snake-plant": snakePlant,
  lavender,
  strawberry,
  fiddle,
  rosemary,
  pepper,
  lettuce,
  marigold,
  pothos,
  "potato": img_potato,
  "carrot": img_carrot,
  "cucumber": img_cucumber,
  "broccoli": img_broccoli,
  "mint": img_mint,
  "parsley": img_parsley,
  "cilantro": img_cilantro,
  "thyme": img_thyme,
  "apple": img_apple,
  "lemon": img_lemon,
  "blueberry": img_blueberry,
  "raspberry": img_raspberry,
  "peace-lily": img_peace_lily,
  "spider-plant": img_spider_plant,
  "zz-plant": img_zz_plant,
  "aloe-vera": img_aloe_vera,
  "rose": img_rose,
  "sunflower": img_sunflower,
  "tulip": img_tulip,
  "dahlia": img_dahlia,
} as const;

export type PlantImageKey = keyof typeof plantImages;
export const plantImageKeys = Object.keys(plantImages) as PlantImageKey[];
export const plantImage = (key: string) => plantImages[key as PlantImageKey] ?? placeholder;

export function handlePlantImageError(event: { currentTarget: HTMLImageElement }) {
  event.currentTarget.onerror = null;
  event.currentTarget.src = placeholder;
}
