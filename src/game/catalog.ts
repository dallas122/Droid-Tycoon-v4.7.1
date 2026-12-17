import type { TypeId, Variant, Rarity } from "./types";

export type DroidDef = {
  name: string;
  type: TypeId;
  variant: Variant;
  rarity: Rarity;
  price: number;
  output: number;
  iconic?: boolean;
  boost?: string;
};

export const TYPES: Record<TypeId, { name: string }> = {
  battle: { name: "Battle" },
  astro: { name: "Astromech" },
  building: { name: "Worker" },
  striker: { name: "Striker" },
  breacher: { name: "Breacher" },
  assembler: { name: "Assembler" },
};

export const VARIANT_LABELS = ["", "Default", "Quartz", "Gold", "Sapphire", "Diamond", "Rainbow", "Obsidian"];

export const ALL_DROIDS: DroidDef[] = [
  // Battle commons
  { name: "B1 Scout", type: "battle", variant: 1, rarity: "common", price: 80, output: 3 },
  { name: "B1 Trooper", type: "battle", variant: 1, rarity: "common", price: 140, output: 6 },
  { name: "B1 Spotter", type: "battle", variant: 1, rarity: "common", price: 200, output: 10 },
  { name: "B1 Guard", type: "battle", variant: 1, rarity: "common", price: 280, output: 16 },
  // Battle uncommons
  { name: "B2 Heavy", type: "battle", variant: 2, rarity: "uncommon", price: 700, output: 40 },
  { name: "BX Commando", type: "battle", variant: 2, rarity: "uncommon", price: 1200, output: 65 },
  // Battle rares
  { name: "Super Battle", type: "battle", variant: 3, rarity: "rare", price: 4000, output: 140 },
  { name: "MagnaGuard", type: "battle", variant: 3, rarity: "rare", price: 6000, output: 200 },
  // Battle epics
  { name: "IG Assassin", type: "battle", variant: 4, rarity: "epic", price: 16000, output: 420 },
  // Battle legendaries
  { name: "Grievous Frame", type: "battle", variant: 5, rarity: "legendary", price: 70000, output: 1200 },
  // Astromech
  { name: "R2 Unit", type: "astro", variant: 1, rarity: "common", price: 100, output: 4 },
  { name: "R3 Pilot", type: "astro", variant: 1, rarity: "common", price: 180, output: 8 },
  { name: "R4 Navigator", type: "astro", variant: 2, rarity: "uncommon", price: 800, output: 45 },
  { name: "BB Pathfinder", type: "astro", variant: 3, rarity: "rare", price: 4500, output: 160 },
  { name: "R2 Super", type: "astro", variant: 4, rarity: "epic", price: 18000, output: 480 },
  { name: "R2 Master", type: "astro", variant: 5, rarity: "legendary", price: 80000, output: 1500 },
  // Worker
  { name: "Gonk", type: "building", variant: 1, rarity: "common", price: 50, output: 2 },
  { name: "Pit Droid", type: "building", variant: 1, rarity: "common", price: 120, output: 5 },
  { name: "Loadlifter", type: "building", variant: 2, rarity: "uncommon", price: 650, output: 35 },
  { name: "Foreman", type: "building", variant: 3, rarity: "rare", price: 3800, output: 130 },
  { name: "Master Builder", type: "building", variant: 4, rarity: "epic", price: 15000, output: 380 },
  { name: "Titan Prime", type: "building", variant: 5, rarity: "legendary", price: 65000, output: 1100 },
  // Hybrids
  { name: "Spark", type: "striker", variant: 1, rarity: "common", price: 160, output: 5 },
  { name: "Blaze", type: "striker", variant: 2, rarity: "uncommon", price: 900, output: 50 },
  { name: "Pulse", type: "striker", variant: 3, rarity: "rare", price: 4200, output: 150 },
  { name: "Ram", type: "breacher", variant: 1, rarity: "common", price: 140, output: 4 },
  { name: "Siege", type: "breacher", variant: 2, rarity: "uncommon", price: 850, output: 42 },
  { name: "Bastion", type: "breacher", variant: 3, rarity: "rare", price: 3900, output: 140 },
  { name: "Joiner", type: "assembler", variant: 1, rarity: "common", price: 110, output: 3 },
  { name: "Weaver", type: "assembler", variant: 2, rarity: "uncommon", price: 750, output: 38 },
  { name: "Orbit", type: "assembler", variant: 3, rarity: "rare", price: 3600, output: 125 },
];

export const ICONIC_DROIDS: DroidDef[] = [
  { name: "R2-D2", type: "astro", variant: 1, rarity: "legendary", price: 0, output: 25, iconic: true, boost: "shop_odds" },
  { name: "BB-8", type: "astro", variant: 1, rarity: "epic", price: 0, output: 15, iconic: true, boost: "build_speed" },
  { name: "C-3PO", type: "astro", variant: 1, rarity: "epic", price: 0, output: 12, iconic: true, boost: "credits" },
  { name: "IG-11", type: "battle", variant: 1, rarity: "legendary", price: 0, output: 30, iconic: true, boost: "shards" },
];

export function findDroidDef(type: TypeId, variant: Variant): DroidDef | undefined {
  return ALL_DROIDS.find((d) => d.type === type && d.variant === variant) || ICONIC_DROIDS.find((d) => d.type === type && d.variant === variant);
}

export const SHOP_ODDS: Record<Rarity, number> = {
  common: 0.68,
  uncommon: 0.22,
  rare: 0.07,
  epic: 0.025,
  legendary: 0.005,
};

export const SHOP_OFFERS = 6;
export const SHOP_REFRESH_SECONDS = 45;
export const SHOP_REROLL_PRICE = 40;

export function rarityBuildTime(rarity: Rarity, variant: Variant, output = 5): number {
  const base: Record<Rarity, number> = {
    common: 90,
    uncommon: 240,
    rare: 720,
    epic: 1800,
    legendary: 3600,
  };
  const variantMult = 1 + (variant - 1) * 1.2;
  const outputMult = 1 + Math.log10(Math.max(1, output)) * 0.85;
  return Math.floor((base[rarity] ?? 120) * variantMult * outputMult);
}
