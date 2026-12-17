import type { GameState, TypeId, Variant, Rarity, Droid, StoredDroid } from "./types";
import { ALL_DROIDS, ICONIC_DROIDS, findDroidDef, SHOP_ODDS, SHOP_OFFERS, rarityBuildTime } from "./catalog";

export function createGame(seed: number, company = "Helix Yard"): GameState {
  const s: GameState = {
    version: 4,
    company,
    seed,
    rng: seed,
    serial: 1,
    seenIntro: false,
    credits: 120,
    shards: 0,
    archive: 0,
    rebirth: 0,
    tick: 0,
    speed: 1,
    sound: true,
    droids: [],
    storage: [],
    shop: { offers: [], nextRefresh: 30 },
    builds: [],
    fusionBuilds: [],
    upgrades: { tap: 0, money: 0, shop: 0, slots: 3, fusionSlots: 1 },
    tapLevel: 0,
    seen: {},
    daily: { day: "", done: false, streak: 0, cycle: 0 },
    jobs: [],
    goals: [
      { id: "g1", text: "Own 3 droids", met: false },
      { id: "g2", text: "Reach 500 credits", met: false },
    ],
    offlineCap: 6 * 3600,
    comeBack: 0,
    offlineEarned: 0,
    event: null,
    combo: 0,
    comboTimer: 0,
    milestones: [],
    challenge: { text: "", progress: 0, goal: 0, done: false },
    maxDroids: 10,
    rebirthNeed: [],
    lastWall: Date.now(),
    lesson: 0,
    notifiedRebirth: false,
    notifiedIconic: false,
    feedback: [],
    eventCooldown: 600 + Math.floor(Math.random() * 300),
  };
  addDroid(s, "battle", 1);
  fillShop(s);
  return s;
}

function rand(s: GameState) {
  s.rng = (s.rng * 1664525 + 1013904223) >>> 0;
  return s.rng / 2 ** 32;
}

function markSeen(s: GameState, type: TypeId, name: string, variant: Variant) {
  const key = `${type}:${name}`;
  if (!s.seen[key]) s.seen[key] = [];
  if (!s.seen[key].includes(variant)) s.seen[key].push(variant);
}

function addDroid(s: GameState, type: TypeId, variant: Variant, name?: string, iconic = false, boost?: string) {
  const def = findDroidDef(type, variant);
  const d: Droid = {
    id: `d${s.serial++}`,
    name: name ?? def?.name ?? "Frame",
    type,
    variant,
    rarity: def?.rarity ?? "common",
    condition: 100,
    duty: "floor",
    jobId: null,
    iconic,
    boost,
  };
  s.droids.push(d);
  markSeen(s, type, d.name, variant);
}

export function lineRates(s: GameState) {
  let c = 0;
  for (const d of s.droids) {
    if (d.duty !== "floor") continue;
    const def = findDroidDef(d.type, d.variant);
    let out = (def?.output ?? 2) * 0.18;
    if (d.boost === "credits") out *= 1.4;
    c += out;
  }
  c *= 1 + (s.upgrades?.money ?? 0) * 0.06;
  c *= 1 + (s.archive ?? 0) * 0.04;
  if (s.event?.kind === "credits") c *= s.event.multiplier;
  return c;
}

function addShopOffer(s: GameState) {
  const r = rand(s);
  let rarity: Rarity = "common";
  let acc = 0;
  const odds = { ...SHOP_ODDS };
  if (s.event?.kind === "shop") {
    odds.rare *= 1.6;
    odds.epic *= 1.8;
    odds.legendary *= 2.2;
  }
  for (const [rar, o] of Object.entries(odds) as [Rarity, number][]) {
    acc += o;
    if (r <= acc) { rarity = rar; break; }
  }
  const pool = ALL_DROIDS.filter((d) => d.rarity === rarity);
  const def = pool[Math.floor(rand(s) * pool.length)]!;
  s.shop.offers.push({
    id: `o${s.serial++}`,
    type: def.type,
    variant: def.variant,
    rarity: def.rarity,
    price: def.price,
  });
  // 1% chance this new offer is a needed rebirth droid
  if (s.rebirthNeed.length && rand(s) < 0.01) {
    const neededName = s.rebirthNeed[Math.floor(rand(s) * s.rebirthNeed.length)]!;
    const needDef = ALL_DROIDS.find((d) => d.name === neededName);
    if (needDef) {
      s.shop.offers[s.shop.offers.length - 1] = {
        id: `o${s.serial++}`,
        type: needDef.type,
        variant: needDef.variant,
        rarity: needDef.rarity,
        price: needDef.price,
      };
    }
  }
  // occasional iconic
  if (rand(s) < 0.06) {
    const ic = ICONIC_DROIDS[Math.floor(rand(s) * ICONIC_DROIDS.length)]!;
    s.shop.offers.push({
      id: `o${s.serial++}`,
      type: ic.type,
      variant: ic.variant,
      rarity: ic.rarity,
      price: 12 + s.rebirth * 3,
      iconic: true,
      boost: ic.boost,
    });
  }
}

function fillShop(s: GameState) {
  while (s.shop.offers.length < 8) addShopOffer(s);
}

export function buyOffer(prev: GameState, offerId: string): GameState {
  const s = structuredClone(prev);
  const offer = s.shop.offers.find((o) => o.id === offerId);
  if (!offer) return prev;
  const cost = offer.iconic ? offer.price : offer.price;
  if (offer.iconic) {
    if (s.shards < cost) return prev;
    s.shards -= cost;
  } else {
    if (s.credits < cost) return prev;
    s.credits -= cost;
  }
  if (offer.iconic) {
    addDroid(s, offer.type, offer.variant, undefined, true, offer.boost);
  } else {
    s.storage.push({ ...offer, boughtAt: Date.now() });
  }
  s.shop.offers = s.shop.offers.filter((o) => o.id !== offerId);
  fillShop(s);
  return s;
}

export function startBuild(prev: GameState, storageId: string, station: number): GameState {
  const s = structuredClone(prev);
  const item = s.storage.find((x) => x.id === storageId);
  if (!item) return prev;
  const maxSlots = s.upgrades.slots ?? 3;
  if (s.builds.length >= maxSlots) return prev;
  const total = rarityBuildTime(item.rarity, item.variant, findDroidDef(item.type, item.variant)?.output ?? 5);
  let speed = 1;
  if (s.event?.kind === "build") speed *= s.event.multiplier;
  for (const d of s.droids) if (d.boost === "build_speed") speed *= 1.25;
  s.builds.push({
    type: item.type,
    variant: item.variant,
    rarity: item.rarity,
    name: findDroidDef(item.type, item.variant)?.name ?? "Frame",
    left: total / speed,
    total: total / speed,
    section: item.type.includes("battle") || item.type === "striker" ? "battle" : item.type.includes("astro") || item.type === "assembler" ? "astro" : "building",
  });
  s.storage = s.storage.filter((x) => x.id !== storageId);
  return s;
}

export function scrapStorage(prev: GameState, id: string): GameState {
  const s = structuredClone(prev);
  const item = s.storage.find((x) => x.id === id);
  if (!item || item.iconic) return prev;
  const def = findDroidDef(item.type, item.variant);
  s.credits += Math.floor((def?.price ?? item.price) * 0.35);
  s.storage = s.storage.filter((x) => x.id !== id);
  return s;
}

export function tapBuild(prev: GameState): GameState {
  const s = structuredClone(prev);
  if (s.builds.length === 0 && s.fusionBuilds.length === 0) return prev;
  const gain = 1.8 + s.tapLevel * 0.4;
  for (const b of s.builds) b.left = Math.max(0, b.left - gain);
  for (const b of s.fusionBuilds) b.left = Math.max(0, b.left - gain * 0.7);
  s.feedback.push({ text: "Build", amount: Math.round(gain), at: Date.now() });
  return s;
}

export function tapAction(prev: GameState): GameState {
  const s = structuredClone(prev);
  const base = 1 + Math.floor(s.droids.length * 0.15);
  const bonus = s.tapLevel * 3;
  const amount = base + bonus;
  s.credits += amount;
  s.combo = Math.min(20, (s.combo || 0) + 1);
  s.comboTimer = 2.5;
  // also speed up any active builds
  const gain = 2.2 + s.tapLevel * 0.5;
  for (const b of s.builds) b.left = Math.max(0, b.left - gain);
  for (const b of s.fusionBuilds) b.left = Math.max(0, b.left - gain * 0.75);
  const buildNote = (s.builds.length + s.fusionBuilds.length) > 0 ? " +build" : "";
  s.feedback.push({ text: "+" + amount + buildNote, amount, at: Date.now() });
  return s;
}

export function sellDroid(prev: GameState, id: string): GameState {
  const s = structuredClone(prev);
  const d = s.droids.find((x) => x.id === id);
  if (!d || d.iconic) return prev;
  const def = findDroidDef(d.type, d.variant);
  s.credits += Math.floor((def?.price ?? 50) * 0.35);
  s.droids = s.droids.filter((x) => x.id !== id);
  return s;
}

export function fuseDroids(prev: GameState, idA: string, idB: string): GameState {
  const s = structuredClone(prev);
  const a = s.droids.find((d) => d.id === idA);
  const b = s.droids.find((d) => d.id === idB);
  if (!a || !b || a.variant !== b.variant || a.variant >= 5) return prev;
  const cost = 40 * a.variant;
  if (s.credits < cost) return prev;
  const maxF = s.upgrades.fusionSlots ?? 1;
  if (s.fusionBuilds.length >= maxF) return prev;
  s.credits -= cost;
  const nextVariant = (a.variant + 1) as Variant;
  let nextType = a.type;
  if (a.type !== b.type) {
    const map: Record<string, TypeId> = { "battle+astro": "striker", "battle+building": "breacher", "astro+building": "assembler" };
    nextType = map[[a.type, b.type].sort().join("+")] ?? a.type;
  }
  s.droids = s.droids.filter((d) => d.id !== a.id && d.id !== b.id);
  const def = findDroidDef(nextType, nextVariant);
  const total = rarityBuildTime(def?.rarity ?? "common", nextVariant, def?.output ?? 5) * 0.7;
  s.fusionBuilds.push({
    type: nextType,
    variant: nextVariant,
    rarity: def?.rarity ?? "common",
    name: def?.name ?? "Frame",
    left: total,
    total,
  });
  return s;
}

export function buyTapLevel(prev: GameState): GameState {
  const s = structuredClone(prev);
  const cost = Math.floor(80 * Math.pow(1.55, s.tapLevel));
  if (s.credits < cost) return prev;
  s.credits -= cost;
  s.tapLevel += 1;
  return s;
}

export function buyFusionSlots(prev: GameState): GameState {
  const s = structuredClone(prev);
  const cost = 8 + (s.upgrades.fusionSlots ?? 1) * 6;
  if (s.shards < cost) return prev;
  s.shards -= cost;
  s.upgrades.fusionSlots = (s.upgrades.fusionSlots ?? 1) + 1;
  return s;
}

export function buyUpgrade(prev: GameState, kind: "tap" | "money" | "shop" | "slots"): GameState {
  const s = structuredClone(prev);
  const level = s.upgrades[kind] ?? 0;
  const cost = 4 + level * 5;
  if (s.shards < cost) return prev;
  s.shards -= cost;
  s.upgrades[kind] = level + 1;
  return s;
}

export function claimDaily(prev: GameState): GameState {
  const s = structuredClone(prev);
  const today = new Date().toISOString().slice(0, 10);
  if (s.daily.day === today && s.daily.done) return prev;
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (s.daily.day === yesterday) {
    s.daily.streak = Math.min(30, s.daily.streak + 1);
  } else if (s.daily.day !== today) {
    s.daily.streak = 1;
    if (s.daily.streak === 1 && s.daily.cycle > 0) s.daily.cycle = 0;
  }
  s.daily.day = today;
  s.daily.done = true;
  const reward = 2 + Math.floor(s.daily.streak * 0.8) + (s.daily.streak >= 30 ? 10 : 0);
  s.shards += reward;
  if (s.daily.streak >= 30) {
    s.daily.streak = 0;
    s.daily.cycle += 1;
  }
  return s;
}

export function assignJob(prev: GameState, droidId: string): GameState {
  const s = structuredClone(prev);
  const d = s.droids.find((x) => x.id === droidId);
  if (!d || d.duty !== "floor" || s.jobs.length >= 2) return prev;
  d.duty = "job";
  const roles: Record<string, { title: string; base: number; shard: number }> = {
    battle: { title: "Patrol", base: 35, shard: 0.15 },
    striker: { title: "Strike", base: 45, shard: 0.2 },
    astro: { title: "Navigate", base: 30, shard: 0.25 },
    assembler: { title: "Repair", base: 40, shard: 0.3 },
    building: { title: "Construct", base: 28, shard: 0.12 },
    breacher: { title: "Breach", base: 50, shard: 0.35 },
  };
  const role = roles[d.type] ?? { title: "Contract", base: 30, shard: 0.15 };
  const pay = role.base + Math.floor(rand(s) * 25);
  s.jobs.push({
    id: `j${s.serial++}`,
    title: role.title,
    left: 28,
    pay,
    assigned: [droidId],
    shardChance: role.shard,
    failChance: 0.12 + (d.variant === 1 ? 0.08 : 0),
  });
  return s;
}

function rollRebirthNeed(s: GameState) {
  const steps = [
    ["common", "common", "common"],
    ["common", "common", "uncommon"],
    ["common", "uncommon", "uncommon"],
    ["uncommon", "uncommon", "uncommon"],
    ["uncommon", "uncommon", "rare"],
    ["uncommon", "rare", "rare"],
    ["rare", "rare", "rare"],
    ["rare", "rare", "epic"],
    ["rare", "epic", "epic"],
    ["epic", "epic", "epic"],
    ["epic", "epic", "legendary"],
  ];
  const step = steps[Math.min(s.rebirth, steps.length - 1)];
  const need: string[] = [];
  for (const rar of step) {
    const pool = ALL_DROIDS.filter((d) => d.rarity === rar && !need.includes(d.name));
    if (pool.length) need.push(pool[Math.floor(rand(s) * pool.length)]!.name);
  }
  s.rebirthNeed = need;
  s.notifiedRebirth = false;
}

export function reforgeRequirements(s: GameState) {
  if (!s.rebirthNeed || s.rebirthNeed.length === 0) rollRebirthNeed(s);
  const need = s.rebirthNeed;
  const have = need.filter((name) => s.droids.some((d) => d.name === name));
  const creditNeed = Math.floor(400 * Math.pow(4.2, s.rebirth));
  const met = have.length === need.length && need.length > 0 && s.credits >= creditNeed;
  return { need, have, met, creditNeed, text: `Need: ${need.join(", ")} and ${creditNeed} credits` };
}

export function reforge(prev: GameState): GameState {
  const req = reforgeRequirements(prev);
  if (!req.met) return prev;
  const s = createGame(prev.seed, prev.company);
  s.rebirth = prev.rebirth + 1;
  rollRebirthNeed(s);
  s.maxDroids = (prev.maxDroids ?? 10) + 2;
  s.shards = prev.shards + 6 + prev.rebirth * 2;
  s.upgrades = { ...prev.upgrades, slots: (prev.upgrades?.slots ?? 3) + 1 };
  s.tapLevel = 0;
  s.seenIntro = true;
  return s;
}

export function superRebirth(prev: GameState): GameState {
  if (prev.rebirth < 10 || prev.credits < 500000) return prev;
  const s = createGame(prev.seed, prev.company);
  s.archive = prev.archive + 1;
  s.rebirth = 0;
  s.shards = prev.shards + 25;
  s.upgrades = prev.upgrades;
  s.seenIntro = true;
  return s;
}

function maybeStartEvent(s: GameState) {
  if (s.event) return;
  s.eventCooldown = (s.eventCooldown ?? 600) - 0.016;
  if (s.eventCooldown > 0) return;
  const kinds: Array<"credits" | "shop" | "build" | "shards"> = ["credits", "shop", "build", "shards"];
  const kind = kinds[Math.floor(rand(s) * kinds.length)]!;
  const mult = kind === "credits" ? 1.8 : kind === "shop" ? 1 : kind === "build" ? 1.6 : 1;
  s.event = { kind, left: 50 + Math.floor(rand(s) * 40), multiplier: mult };
  s.eventCooldown = 600 + Math.floor(rand(s) * 300); // 10-15 min
}

export function step(prev: GameState, dt: number): GameState {
  const s = structuredClone(prev);
  s.tick += dt;
  s.credits += lineRates(s) * dt;
  if (s.comboTimer > 0) {
    s.comboTimer -= dt;
    if (s.comboTimer <= 0) s.combo = 0;
  }
  // builds
  for (const b of s.builds) {
    b.left = Math.max(0, b.left - dt);
    if (b.left <= 0) addDroid(s, b.type, b.variant, b.name);
  }
  s.builds = s.builds.filter((b) => b.left > 0);
  for (const b of s.fusionBuilds) {
    b.left = Math.max(0, b.left - dt);
    if (b.left <= 0) addDroid(s, b.type, b.variant, b.name);
  }
  s.fusionBuilds = s.fusionBuilds.filter((b) => b.left > 0);
  // jobs
  for (const j of s.jobs) {
    j.left = Math.max(0, j.left - dt);
    if (j.left <= 0) {
      const failed = rand(s) < (j.failChance ?? 0.12);
      if (!failed) {
        s.credits += j.pay ?? 0;
        if (rand(s) < (j.shardChance ?? 0.15)) s.shards += 1;
      }
      for (const id of j.assigned ?? []) {
        const d = s.droids.find((x) => x.id === id);
        if (d) d.duty = "floor";
      }
    }
  }
  s.jobs = s.jobs.filter((j) => j.left > 0);
  // goals
  if (s.goals[0]) s.goals[0].met = s.droids.length >= 3;
  if (s.goals[1]) s.goals[1].met = s.credits >= 500;
  // event
  if (s.event) {
    s.event.left -= dt;
    if (s.event.left <= 0) s.event = null;
  } else {
    maybeStartEvent(s);
  }
  // continuous conveyor — add new offers periodically, drop oldest once list is long
  s.shop.nextRefresh -= dt;
  if (s.shop.nextRefresh <= 0) {
    addShopOffer(s);
    if (s.shop.offers.length > 12) s.shop.offers.shift();
    s.shop.nextRefresh = 6;
  }
  if (s.shop.offers.length < 6) addShopOffer(s);
  // rebirth notify
  if (!s.notifiedRebirth && s.rebirthNeed.length) {
    const hit = s.shop.offers.some((o) => s.rebirthNeed.includes(findDroidDef(o.type, o.variant)?.name ?? ""));
    if (hit) s.notifiedRebirth = true;
  }
  // iconic notify
  if (!s.notifiedIconic) {
    const iconic = s.shop.offers.find((o) => o.iconic);
    if (iconic) s.notifiedIconic = true;
  } else if (!s.shop.offers.some((o) => o.iconic)) {
    s.notifiedIconic = false;
  }
  // clean old feedback
  s.feedback = s.feedback.filter((f) => Date.now() - f.at < 1800);
  return s;
}

export function applyOffline(prev: GameState, seconds: number): GameState {
  const s = structuredClone(prev);
  const capped = Math.min(seconds, s.offlineCap ?? 21600);
  const earned = lineRates(s) * capped * 0.55;
  if (capped > 8) {
    s.credits += earned;
    s.offlineEarned = Math.floor(earned);
  } else {
    s.offlineEarned = 0;
  }
  s.lastWall = Date.now();
  return s;
}

export function clearOfflineNotice(prev: GameState): GameState {
  const s = structuredClone(prev);
  s.offlineEarned = 0;
  return s;
}
