import type { SocietyCollection } from "./types";

export interface Objective {
  text: string;
  current?: number;
  target?: number;
}

/** The single next goal shown in the HUD — always tells the player what to do. */
export function currentObjective(societies: SocietyCollection): Objective {
  const found = societies.features.filter((f) => f.properties.discovered);
  const has = (r: string) => found.some((f) => f.properties.rarity === r);
  const total = societies.features.length;

  if (found.length === 0) {
    return { text: "Click a pulsing beacon to discover your first society" };
  }
  if (found.length < 5) {
    return { text: "Discover 5 societies", current: found.length, target: 5 };
  }
  if (!has("epic") && !has("legendary")) {
    return { text: "Find an Epic 💜 society — big ones glow brighter" };
  }
  if (!has("legendary")) {
    return { text: "Hunt down a Legendary 🏆 — check the gold beacons or the leaderboard" };
  }
  if (found.length < 25) {
    return { text: "Reach 25 discoveries", current: found.length, target: 25 };
  }
  return { text: "Complete the set!", current: found.length, target: total };
}
