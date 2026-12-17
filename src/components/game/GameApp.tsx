import React, { useState, useEffect } from "react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { TYPES, VARIANT_LABELS, findDroidDef, ALL_DROIDS, ICONIC_DROIDS } from "@/game/catalog";
import {
  assignJob, buyOffer, buyUpgrade, buyTapLevel, buyFusionSlots, claimDaily, clearOfflineNotice,
  fuseDroids, reforge, reforgeRequirements, sellDroid, scrapStorage, startBuild, superRebirth,
  tapAction,
} from "@/game/sim";
import { commit, getGame, subscribe } from "@/game/store";
import type { GameState, TypeId } from "@/game/types";

const VARIANT_COLORS: Record<number, string> = {
  1: "#b7b6ae",
  2: "#f3f1ec",
  3: "#e2a14a",
  4: "#60a5fa",
  5: "#67e8f9",
  6: "#e879f9",
  7: "#a1a1aa",
};

const VARIANT_GLOW: Record<number, string> = {
  1: "none",
  2: "0 0 8px #f3f1ec55",
  3: "0 0 12px #e2a14a88",
  4: "0 0 14px #60a5fa99",
  5: "0 0 16px #67e8f9aa",
  6: "0 0 18px #e879f9bb",
  7: "0 0 20px #a1a1aaccc",
};

const TYPE_ICONS: Record<string, string> = {
  battle: "/droids/battle.jpg",
  astro: "/droids/astro.jpg",
  building: "/droids/building.jpg",
  striker: "/droids/battle.jpg",
  breacher: "/droids/building.jpg",
  assembler: "/droids/astro.jpg",
};

function VariantTag({ v }: { v: number }) {
  return (
    <span style={{ color: VARIANT_COLORS[v] ?? "#b7b6ae", textShadow: VARIANT_GLOW[v] }}>
      {VARIANT_LABELS[v] ?? `v${v}`}
    </span>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-sm bg-panel p-4">
      <h2 className="mb-3 text-sm uppercase tracking-wider text-mute">{title}</h2>
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  );
}

export function GameApp() {
  const game = useSyncExternalStore(subscribe, getGame);
  const [tab, setTab] = useState<"yard" | "shop" | "fuse" | "book" | "index">("yard");
  const [toast, setToast] = useState<string | null>(null);
  const [iconicToast, setIconicToast] = useState<string | null>(null);

  useEffect(() => {
    if (game?.notifiedRebirth && game.rebirthNeed.length) {
      const names = game.rebirthNeed.join(", ");
      setToast(`Rebirth droid in shop: ${names}`);
      const t = setTimeout(() => setToast(null), 6000);
      return () => clearTimeout(t);
    }
  }, [game?.notifiedRebirth, game?.rebirthNeed]);

  useEffect(() => {
    if (game?.notifiedIconic) {
      const names = game.shop.offers.filter((o) => o.iconic).map((o) => findDroidDef(o.type, o.variant)?.name ?? "Iconic").join(", ");
      setIconicToast(`Iconic in shop: ${names}`);
      const t = setTimeout(() => setIconicToast(null), 6000);
      return () => clearTimeout(t);
    }
  }, [game?.notifiedIconic, game?.shop.offers]);

  if (!game) return <div className="flex h-dvh items-center justify-center bg-ink text-paper">Loading...</div>;

  return (
    <div className="flex h-dvh flex-col bg-ink text-paper">
      <header className="flex items-center justify-between border-b border-line px-4 py-3" style={{ paddingTop: "calc(0.75rem + env(safe-area-inset-top))" }}>
        <span className="font-display text-lg">{game.company}</span>
        <span className="tabular text-sm">{Math.floor(game.credits)} · {game.shards}</span>
      </header>
      {game.offlineEarned > 0 && (
        <div className="absolute left-1/2 top-28 z-40 -translate-x-1/2 rounded-sm bg-steel px-4 py-2 text-sm text-ink">
          Offline: +{game.offlineEarned} credits
          <button className="ml-2 text-xs underline" onClick={() => commit(clearOfflineNotice(getGame()))}>ok</button>
        </div>
      )}
      {game.feedback.map((f, i) => (
        <div
          key={i}
          className="pointer-events-none absolute left-1/2 z-40 -translate-x-1/2 text-lg font-bold text-brass"
          style={{ top: 180 + i * 28, animation: "floatUp 1.6s ease-out forwards" }}
        >
          {f.text}
        </div>
      ))}
      <style>{`
        @keyframes floatUp { 0% { opacity: 1; transform: translateX(-50%) translateY(0); } 100% { opacity: 0; transform: translateX(-50%) translateY(-40px); } }
        @keyframes conveyor { 0% { transform: translateY(0); } 100% { transform: translateY(-50%); } }
      `}</style>
      {game.event && (
        <div className="sticky top-0 z-50 mx-4 mt-2 rounded-sm bg-steel px-4 py-2 text-center text-sm text-ink">
          Event active: {game.event.kind} ×{game.event.multiplier.toFixed(1)} · {Math.ceil(game.event.left)}s left
        </div>
      )}
      {toast && (
        <div className={`sticky z-40 mx-4 rounded-sm bg-brass px-4 py-2 text-center text-sm text-ink ${game.event ? "mt-1" : "mt-2"}`}>
          {toast}
        </div>
      )}
      {iconicToast && (
        <div className={`sticky z-30 mx-4 rounded-sm bg-rust px-4 py-2 text-center text-sm text-paper ${game.event || toast ? "mt-1" : "mt-2"}`}>
          {iconicToast}
        </div>
      )}
      <main className="flex-1 overflow-y-auto p-4 pb-44">
        {tab === "yard" && <Yard game={game} />}
        {tab === "shop" && <Shop game={game} />}
        {tab === "fuse" && <Fuse game={game} />}
        {tab === "book" && <Book game={game} />}
        {tab === "index" && <Index game={game} />}
      </main>
      <button
        type="button"
        onClick={() => commit(tapAction(getGame()))}
        className="fixed bottom-24 left-1/2 z-30 -translate-x-1/2 rounded-full bg-steel px-14 py-5 text-lg font-medium text-ink shadow-lg active:scale-95"
        style={{ bottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}
      >
        TAP
      </button>
      <nav className="fixed bottom-0 left-0 right-0 flex border-t border-line bg-panel" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        {(["yard", "shop", "fuse", "index", "book"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`flex-1 py-4 text-xs capitalize ${tab === t ? "text-steel" : "text-mute"}`}
          >
            {t}
          </button>
        ))}
      </nav>
    </div>
  );
}

function Yard({ game }: { game: GameState }) {
  const maxSlots = game.upgrades.slots ?? 3;
  return (
    <Card title="Yard">
      {game.combo > 1 && <p className="text-sm text-brass">Combo x{game.combo}</p>}
      <p className="text-xs text-mute">Build stations ({game.builds.length}/{maxSlots})</p>
      <div className="grid grid-cols-1 gap-2">
        {Array.from({ length: maxSlots }).map((_, i) => {
          const b = game.builds[i];
          return (
            <div key={i} className="rounded-sm bg-raised p-3 text-sm">
              {b ? (
                <>
                  <p>Building {b.name}</p>
                  <p className="text-xs text-mute">{TYPES[b.type].name} · <VariantTag v={b.variant} /> · {Math.ceil(b.left)}s</p>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink">
                    <div className="h-full bg-steel" style={{ width: `${Math.max(0, 100 - (b.left / b.total) * 100)}%` }} />
                  </div>
                </>
              ) : (
                <p className="text-xs text-faint">Station {i + 1} idle</p>
              )}
            </div>
          );
        })}
      </div>
      {game.jobs.length > 0 && (
        <div>
          <p className="mb-1 text-xs text-mute">Active jobs</p>
          {game.jobs.map((j) => {
            const assigned = j.assigned.map((id) => game.droids.find((d) => d.id === id)?.name ?? "?").join(", ");
            return (
              <div key={j.id} className="mb-1 rounded-sm bg-raised px-3 py-2 text-sm">
                <p>{j.title} · {assigned}</p>
                <p className="text-xs text-mute">{Math.ceil(j.left)}s left · pays {j.pay}</p>
              </div>
            );
          })}
        </div>
      )}
      {game.storage.length > 0 && (
        <div>
          <p className="mb-1 text-xs text-mute">Storage ({game.storage.length})</p>
          {game.storage.map((item) => (
            <div key={item.id} className="mb-1 flex items-center justify-between rounded-sm bg-raised px-3 py-2 text-sm">
              <span>{findDroidDef(item.type, item.variant)?.name} · <VariantTag v={item.variant} /></span>
              <span className="flex gap-2">
                <button className="text-xs text-steel" onClick={() => commit(startBuild(getGame(), item.id, 0))}>build</button>
                {!item.iconic && <button className="text-xs text-rust" onClick={() => commit(scrapStorage(getGame(), item.id))}>scrap</button>}
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-col gap-4">
        {[
          { title: "Battle", types: ["battle", "striker"] as TypeId[] },
          { title: "Astromech", types: ["astro", "assembler"] as TypeId[] },
          { title: "Worker", types: ["building", "breacher"] as TypeId[] },
        ].map((section) => {
          const list = game.droids.filter((d) => section.types.includes(d.type));
          return (
            <div key={section.title} className="rounded-sm bg-raised p-3">
              <p className="mb-2 text-xs uppercase tracking-wider text-mute">{section.title} · {list.length}</p>
              {list.map((d) => (
                <div key={d.id} className="flex items-center justify-between py-1 text-sm" style={{ boxShadow: VARIANT_GLOW[d.variant] }}>
                  <span className="flex items-center gap-2">
                    <img src={TYPE_ICONS[d.type]} alt="" className="h-8 w-8 rounded-sm object-cover" />
                    <span>{d.name} · <VariantTag v={d.variant} /> {d.iconic && "★"}</span>
                  </span>
                  <span className="flex gap-2">
                    {d.duty === "floor" && <button className="text-xs text-steel" onClick={() => commit(assignJob(getGame(), d.id))}>job</button>}
                    {!d.iconic && <button className="text-xs text-rust" onClick={() => commit(sellDroid(getGame(), d.id))}>sell</button>}
                  </span>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function Shop({ game }: { game: GameState }) {
  return (
    <Card title="Shop">
      <p className="text-xs text-mute">Conveyor keeps moving · buy before it scrolls off</p>
      <div className="relative h-[55vh] overflow-hidden">
        <div className="flex flex-col gap-2" style={{ animation: "conveyor 22s linear infinite" }}>
          {game.shop.offers.map((offer) => {
            const def = findDroidDef(offer.type, offer.variant);
            const isRebirth = game.rebirthNeed.includes(def?.name ?? "");
            return (
              <div
                key={offer.id}
                className={`flex items-center gap-3 rounded-sm p-2 text-xs ${isRebirth ? "ring-2 ring-brass" : ""}`}
                style={{
                  background: "rgba(255,255,255,0.04)",
                  borderLeft: `4px solid ${VARIANT_COLORS[offer.variant]}`,
                  boxShadow: VARIANT_GLOW[offer.variant],
                }}
              >
                <img src={TYPE_ICONS[offer.type]} alt="" className="h-10 w-10 shrink-0 rounded-sm object-cover" />
                <div className="flex-1">
                  <div>{def?.name} {offer.iconic && "★"}</div>
                  <div><VariantTag v={offer.variant} /> · {offer.rarity}</div>
                  {offer.boost && <div className="text-brass">{offer.boost}</div>}
                </div>
                <Button size="sm" disabled={offer.iconic ? game.shards < offer.price : game.credits < offer.price} onClick={() => commit(buyOffer(getGame(), offer.id))}>
                  {offer.iconic ? `${offer.price} shards` : offer.price}
                </Button>
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}

function Fuse({ game }: { game: GameState }) {
  const [slotA, setSlotA] = useState<string | null>(null);
  const [slotB, setSlotB] = useState<string | null>(null);
  const a = game.droids.find((d) => d.id === slotA);
  const b = game.droids.find((d) => d.id === slotB);
  const cost = a ? 40 * a.variant : 0;
  const canFuse = a && b && a.variant === b.variant && a.variant < 5 && game.credits >= cost && game.fusionBuilds.length < (game.upgrades.fusionSlots ?? 1);

  const select = (id: string) => {
    if (!slotA) setSlotA(id);
    else if (!slotB && id !== slotA) setSlotB(id);
    else { setSlotA(id); setSlotB(null); }
  };

  return (
    <Card title="Fuse">
      <p className="text-sm text-mute">Tap two droids of the same variant. Fusion builds in its own chamber.</p>
      <div className="flex gap-3">
        <div className="flex-1 rounded-sm border border-dashed border-line bg-raised p-4 text-center text-sm" onClick={() => setSlotA(null)}>
          {a ? <>{a.name}<br /><VariantTag v={a.variant} /></> : "Slot A"}
        </div>
        <div className="flex-1 rounded-sm border border-dashed border-line bg-raised p-4 text-center text-sm" onClick={() => setSlotB(null)}>
          {b ? <>{b.name}<br /><VariantTag v={b.variant} /></> : "Slot B"}
        </div>
      </div>
      <Button variant="primary" disabled={!canFuse} onClick={() => {
        if (slotA && slotB) {
          commit(fuseDroids(getGame(), slotA, slotB));
          setSlotA(null);
          setSlotB(null);
        }
      }}>
        Fuse · {cost} credits
      </Button>
      <div>
        <p className="mb-1 text-xs text-mute">Fusion chambers ({game.fusionBuilds.length}/{game.upgrades.fusionSlots ?? 1})</p>
        {game.fusionBuilds.map((b, i) => (
          <div key={i} className="rounded-sm bg-raised p-2 text-sm">
            {b.name} · <VariantTag v={b.variant} /> · {Math.ceil(b.left)}s
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink">
              <div className="h-full bg-brass" style={{ width: `${Math.max(0, 100 - (b.left / b.total) * 100)}%` }} />
            </div>
          </div>
        ))}
        <Button size="sm" onClick={() => commit(buyFusionSlots(getGame()))}>
          + Fusion chamber · {8 + (game.upgrades.fusionSlots ?? 1) * 6} shards
        </Button>
      </div>
      <div className="flex flex-col gap-1">
        {game.droids.filter((d) => !d.iconic).map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => select(d.id)}
            className={`rounded-sm px-3 py-2 text-left text-sm ${slotA === d.id || slotB === d.id ? "bg-steel text-ink" : "bg-raised"}`}
          >
            {d.name} · <VariantTag v={d.variant} /> · {d.rarity}
          </button>
        ))}
      </div>
    </Card>
  );
}

function Index({ game }: { game: GameState }) {
  const all = [...ALL_DROIDS, ...ICONIC_DROIDS];
  const grouped = all.reduce((acc, d) => {
    const key = d.type;
    if (!acc[key]) acc[key] = [];
    acc[key].push(d);
    return acc;
  }, {} as Record<string, typeof all>);
  return (
    <Card title="Droid Index">
      {Object.entries(grouped).map(([type, list]) => (
        <div key={type}>
          <p className="mb-1 text-xs uppercase text-mute">{TYPES[type as TypeId].name}</p>
          {list.map((d) => {
            const key = `${d.type}:${d.name}`;
            const seen = game.seen[key] ?? [];
            return (
              <div key={d.name} className="flex justify-between py-1 text-sm">
                <span>{d.name} {d.iconic && "★"}</span>
                <span className="text-xs text-mute">
                  {seen.length ? seen.map((v) => VARIANT_LABELS[v]).join(", ") : "—"}
                </span>
              </div>
            );
          })}
        </div>
      ))}
    </Card>
  );
}

function Book({ game }: { game: GameState }) {
  const req = reforgeRequirements(game);
  const tapCost = Math.floor(80 * Math.pow(1.55, game.tapLevel));
  return (
    <Card title="Book">
      <p className="text-sm text-mute">{game.shards} shards · streak {game.daily.streak}/30 · rebirth {game.rebirth} · archive {game.archive}</p>
      <p className="text-sm text-paper">{req.text}</p>
      <p className="text-sm text-mute">Have {req.have.length}/{req.need.length} · {Math.floor(game.credits)}/{req.creditNeed} credits</p>
      <Button size="sm" disabled={game.daily.done} onClick={() => commit(claimDaily(getGame()))}>
        Daily · +{2 + Math.floor(game.daily.streak * 0.8)} shards
      </Button>
      <Button size="sm" disabled={game.credits < tapCost} onClick={() => commit(buyTapLevel(getGame()))}>
        Tap level {game.tapLevel} · +3/tap · {tapCost} credits
      </Button>
      {(["tap", "money", "shop", "slots"] as const).map((kind) => {
        const level = game.upgrades[kind];
        const cost = 4 + level * 5;
        return (
          <Button key={kind} size="sm" disabled={game.shards < cost} onClick={() => commit(buyUpgrade(getGame(), kind))}>
            {kind} lv{level} · {cost} shards
          </Button>
        );
      })}
      <Button variant="danger" onClick={() => commit(reforge(getGame()))}>Rebirth</Button>
      <div className="rounded-sm bg-raised p-3 text-sm">
        <p>Super Rebirth</p>
        <p className="text-xs text-mute">Requires rebirth ≥ 10 and 500,000 credits. Resets rebirth, grants archive + shards, keeps upgrades.</p>
        <Button variant="danger" disabled={game.rebirth < 10 || game.credits < 500000} onClick={() => commit(superRebirth(getGame()))}>
          Super Rebirth
        </Button>
      </div>
    </Card>
  );
}
