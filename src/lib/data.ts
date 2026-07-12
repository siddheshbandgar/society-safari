import type { Polygon } from "geojson";
import type { City, CuratedCity, SocietyCollection } from "./types";
import { rarityOf } from "./funFacts";
import { getDiscovered } from "./discovery";

const BASE = import.meta.env.BASE_URL;

export async function loadCities(): Promise<City[]> {
  const res = await fetch(`${BASE}data/cities.json`);
  const json = await res.json();
  return json.cities;
}

const PEOPLE_PER_FLAT = 4;

/** Load a city's societies, apply curated overrides, rarity and discovery state. */
export async function loadCity(cityId: string): Promise<SocietyCollection> {
  const [geoRes, curRes] = await Promise.all([
    fetch(`${BASE}data/${cityId}.geojson`),
    fetch(`${BASE}data/curated/${cityId}.json`).catch(() => null),
  ]);
  const fc: SocietyCollection = await geoRes.json();
  const curated: CuratedCity = curRes?.ok ? await curRes.json() : {};

  const exclude = new Set(curated.excludeIds ?? []);
  const discovered = getDiscovered(cityId);

  fc.features = fc.features.filter((f) => !exclude.has(f.properties.id));
  for (const f of fc.features) {
    const p = f.properties;
    const cur = curated.societies?.[p.id];
    if (cur) {
      p.curated = true;
      if (cur.units) {
        p.estUnits = cur.units;
        p.estResidents = cur.units * PEOPLE_PER_FLAT;
      }
      if (cur.builder) p.builder = cur.builder;
      if (cur.year) p.year = cur.year;
      if (cur.amenities) p.amenities = cur.amenities;
      if (cur.blurb) p.blurb = cur.blurb;
    }
    p.rarity = rarityOf(p);
    p.discovered = discovered.has(p.id);
  }
  return fc;
}

/** Padded [w, s, e, n] bbox of a polygon, for aerial imagery requests. */
export function bboxOf(feature: { geometry: Polygon }, padRatio = 0.25): [number, number, number, number] {
  const ring = feature.geometry.coordinates[0];
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const [x, y] of ring) {
    if (x < w) w = x;
    if (x > e) e = x;
    if (y < s) s = y;
    if (y > n) n = y;
  }
  const padX = (e - w) * padRatio || 0.002;
  const padY = (n - s) * padRatio || 0.002;
  return [w - padX, s - padY, e + padX, n + padY];
}

export function centroidOf(feature: { geometry: Polygon }): [number, number] {
  const ring = feature.geometry.coordinates[0];
  let x = 0,
    y = 0;
  for (const [px, py] of ring) {
    x += px;
    y += py;
  }
  return [x / ring.length, y / ring.length];
}
