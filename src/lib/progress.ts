import type { Rarity } from "./types";

export const XP_BY_RARITY: Record<Rarity, number> = {
  common: 10,
  rare: 25,
  epic: 60,
  legendary: 150,
};

export interface Rank {
  xp: number;
  title: string;
  emoji: string;
}

// society-flavored career ladder
export const RANKS: Rank[] = [
  { xp: 0, title: "Visitor at the Gate", emoji: "🚶" },
  { xp: 50, title: "Gate Crasher", emoji: "🚪" },
  { xp: 150, title: "Tenant", emoji: "🔑" },
  { xp: 350, title: "Flat Owner", emoji: "🏠" },
  { xp: 700, title: "Committee Member", emoji: "📋" },
  { xp: 1200, title: "Society Secretary", emoji: "🗂️" },
  { xp: 2000, title: "Chairman Uncle", emoji: "👑" },
];

const KEY = "societySafari.xp.v1";

export function getXp(): number {
  return Number(localStorage.getItem(KEY)) || 0;
}

export function addXp(amount: number): { xp: number; rankedUp: boolean } {
  const before = getXp();
  const xp = before + amount;
  localStorage.setItem(KEY, String(xp));
  return { xp, rankedUp: rankFor(xp).rank !== rankFor(before).rank };
}

export function rankFor(xp: number): { rank: Rank; next: Rank | null; progress: number } {
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) if (xp >= RANKS[i].xp) idx = i;
  const rank = RANKS[idx];
  const next = RANKS[idx + 1] ?? null;
  const progress = next ? (xp - rank.xp) / (next.xp - rank.xp) : 1;
  return { rank, next, progress };
}
