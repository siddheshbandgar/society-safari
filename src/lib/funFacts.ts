import type { Rarity, SocietyProps } from "./types";

export const RARITY_COLORS: Record<Rarity, string> = {
  common: "#94a3b8",
  rare: "#38bdf8",
  epic: "#c084fc",
  legendary: "#fbbf24",
};

export const RARITY_LABELS: Record<Rarity, string> = {
  common: "Common",
  rare: "Rare",
  epic: "Epic",
  legendary: "Legendary",
};

export function rarityOf(p: { estResidents: number; towers: number; areaHa: number }): Rarity {
  const score =
    p.estResidents / 1000 + p.towers * 0.6 + p.areaHa * 0.15;
  if (score >= 22) return "legendary";
  if (score >= 10) return "epic";
  if (score >= 4) return "rare";
  return "common";
}

// Real Indian places to compare populations against (approx. residents)
const PLACE_COMPARISONS: Array<[number, string]> = [
  [400, "a fully loaded Boeing 747"],
  [1200, "the hill village of Malana"],
  [3000, "the entire town of Matheran"],
  [6000, "Kasauli"],
  [12000, "Lonavala in the off-season"],
  [20000, "Panchgani"],
  [35000, "Mount Abu"],
  [60000, "Port Blair's old town"],
];

const FLOOR_HEIGHT_M = 3;
const BURJ_M = 828;
const QUTUB_M = 73;

// deterministic pseudo-random per society so cards don't reshuffle
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const fmt = (n: number) => new Intl.NumberFormat("en-IN").format(Math.round(n));

interface Fact {
  icon: string;
  text: string;
}

export function funFacts(p: SocietyProps): Fact[] {
  const h = hash(p.id);
  const facts: Fact[] = [];

  // population comparison
  const cmp = [...PLACE_COMPARISONS].reverse().find(([pop]) => p.estResidents >= pop * 0.8);
  if (cmp) {
    facts.push({
      icon: "🏘️",
      text: `Houses ~${fmt(p.estResidents)} people — about as many as ${cmp[1]}`,
    });
  } else {
    facts.push({
      icon: "🏘️",
      text: `A cozy ~${fmt(p.estResidents)} residents — everyone actually knows everyone`,
    });
  }

  // stacked height / villa sprawl
  if (p.kind === "villas") {
    facts.push({
      icon: "🏡",
      text: `${p.towers} independent homes — a kingdom of ${p.towers} lawns and zero lift queues`,
    });
  } else {
    const stackM = p.towers * p.avgLevels * FLOOR_HEIGHT_M;
    if (stackM >= BURJ_M * 0.5) {
      facts.push({
        icon: "🏗️",
        text: `Stack its towers end to end: ${(stackM / BURJ_M).toFixed(1)}× the Burj Khalifa`,
      });
    } else {
      facts.push({
        icon: "🏗️",
        text: `Towers stacked end to end would top ${Math.max(1, Math.round(stackM / QUTUB_M))}× the Qutub Minar`,
      });
    }
  }

  // chai
  facts.push({
    icon: "☕",
    text: `Est. ${fmt(p.estResidents * 0.45)} cups of chai brewed here every morning`,
  });

  // whatsapp groups
  const groups = Math.max(3, Math.round(p.estResidents / 45 + p.towers * 1.5));
  facts.push({
    icon: "📱",
    text: `Est. ${groups} society WhatsApp groups (${Math.round(groups * 0.6)} of them on mute)`,
  });

  // lift wait index
  if (p.maxLevels >= 6) {
    const lift = Math.min(9.9, 2 + p.maxLevels * 0.25 + p.towers * 0.05 + (h % 10) / 10);
    facts.push({
      icon: "🛗",
      text: `Lift Wait Index: ${lift.toFixed(1)}/10 — good luck at 9 AM`,
    });
  }

  // dogs named Bruno
  const brunos = Math.max(1, Math.round(p.estResidents / 550));
  facts.push({ icon: "🐶", text: `Est. ${brunos} dogs named Bruno on evening patrol` });

  // cricket
  const teams = Math.floor(p.estResidents / 250);
  if (teams >= 2) {
    facts.push({
      icon: "🏏",
      text: `Could field ${teams} full cricket teams for the society premier league`,
    });
  }

  // diwali
  facts.push({
    icon: "🪔",
    text: `Diwali sweet-box traffic: est. ${fmt(p.estUnits * 2.2)} boxes exchanged per season`,
  });

  // parking drama
  if (p.towers >= 3) {
    const drama = ["mild", "spicy", "extra spicy", "society-AGM-worthy"][h % 4];
    facts.push({ icon: "🚗", text: `Visitor parking drama level: ${drama}` });
  }

  // pick 4 facts deterministically: first two (grounded) + 2 rotated
  const fixed = facts.slice(0, 2);
  const pool = facts.slice(2);
  const rotated = [pool[h % pool.length], pool[(h >> 3) % pool.length]].filter(
    (f, i, a) => a.indexOf(f) === i
  );
  while (rotated.length < 2 && pool.length > rotated.length) {
    const next = pool.find((f) => !rotated.includes(f));
    if (next) rotated.push(next);
    else break;
  }
  return [...fixed, ...rotated];
}
