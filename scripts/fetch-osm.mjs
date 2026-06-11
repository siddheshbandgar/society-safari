#!/usr/bin/env node
/**
 * Fetch gated communities / housing societies for a city from OpenStreetMap
 * (Overpass API) and write an enriched GeoJSON to public/data/<city>.geojson.
 *
 * Usage: node scripts/fetch-osm.mjs <cityId|all>
 *
 * Pipeline:
 *  1. Named landuse=residential polygons (ways + multipolygon relations)
 *  2. Apartment/residential building centroids with building:levels
 *  3. Point-in-polygon: assign buildings to communities, derive stats
 *  4. Keep plausible "society" polygons, estimate units/residents
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

const FLATS_PER_FLOOR = 4;
const PEOPLE_PER_FLAT = 4;
const DEFAULT_LEVELS = 8; // assumed floors when OSM has no building:levels
const MIN_AREA_HA = 0.2;
const MAX_AREA_HA = 200; // Magarpatta City is ~174 ha; beyond this it's a neighbourhood

async function overpass(query, attempt = 1) {
  const endpoint = OVERPASS_ENDPOINTS[(attempt - 1) % OVERPASS_ENDPOINTS.length];
  let res;
  try {
    res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "society-safari/0.1 (learning project; bandgarsiddhesh1@gmail.com)",
      },
      body: "data=" + encodeURIComponent(query),
    });
  } catch (err) {
    if (attempt >= 5) throw err;
    console.log(`  network error (${err.cause?.code ?? err.message}), retrying in 15s...`);
    await new Promise((r) => setTimeout(r, 15_000));
    return overpass(query, attempt + 1);
  }
  if (!res.ok) {
    if (attempt < 4) {
      const wait = res.status === 429 ? attempt * 30_000 : 5_000;
      console.log(`  overpass ${res.status} from ${new URL(endpoint).host}, retrying in ${wait / 1000}s...`);
      await new Promise((r) => setTimeout(r, wait));
      return overpass(query, attempt + 1);
    }
    throw new Error(`Overpass ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  return res.json();
}

// ---------- geometry helpers ----------

function ringArea(ring) {
  // planar shoelace on lng/lat scaled to metres (good enough at city scale)
  const lat0 = (ring[0][1] * Math.PI) / 180;
  const mPerLng = 111_320 * Math.cos(lat0);
  const mPerLat = 110_540;
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[i + 1];
    sum += x1 * mPerLng * (y2 * mPerLat) - x2 * mPerLng * (y1 * mPerLat);
  }
  return Math.abs(sum / 2); // m²
}

function pointInRing(pt, ring) {
  const [x, y] = pt;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function ringBbox(ring) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of ring) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

/** Stitch unordered relation member ways into closed rings. */
function stitchRings(ways) {
  const segs = ways.map((w) => w.map(([lng, lat]) => [lng, lat]));
  const rings = [];
  while (segs.length) {
    let ring = segs.pop();
    let extended = true;
    while (extended && !samePt(ring[0], ring[ring.length - 1])) {
      extended = false;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        if (samePt(ring[ring.length - 1], s[0])) ring = ring.concat(s.slice(1));
        else if (samePt(ring[ring.length - 1], s[s.length - 1])) ring = ring.concat(s.slice(0, -1).reverse());
        else if (samePt(ring[0], s[s.length - 1])) ring = s.slice(0, -1).concat(ring);
        else if (samePt(ring[0], s[0])) ring = s.slice(1).reverse().concat(ring);
        else continue;
        segs.splice(i, 1);
        extended = true;
        break;
      }
    }
    if (ring.length >= 4 && samePt(ring[0], ring[ring.length - 1])) rings.push(ring);
  }
  return rings;
}
const samePt = (a, b) => Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7;

// ---------- main pipeline ----------

async function fetchCity(city) {
  const [s, w, n, e] = city.bbox;
  const bbox = `${s},${w},${n},${e}`;
  console.log(`\n=== ${city.name} (${bbox}) ===`);

  console.log("  fetching residential areas...");
  const areas = await overpass(`
    [out:json][timeout:240];
    (
      way["landuse"="residential"]["name"](${bbox});
      relation["landuse"="residential"]["name"](${bbox});
      way["residential"~"gated|apartments"]["name"](${bbox});
      way["place"="quarter"]["gated"="yes"]["name"](${bbox});
    );
    out body geom;
  `);
  console.log(`  ${areas.elements.length} candidate areas`);

  console.log("  fetching apartment buildings...");
  const bldgs = await overpass(`
    [out:json][timeout:240];
    (
      way["building"~"^(apartments|residential)$"](${bbox});
    );
    out tags center qt;
  `);
  console.log(`  ${bldgs.elements.length} apartment buildings`);

  // building centroids
  const buildings = bldgs.elements
    .filter((b) => b.center)
    .map((b) => ({
      pt: [b.center.lon, b.center.lat],
      levels: parseInt(b.tags?.["building:levels"], 10) || null,
      apt: b.tags?.building === "apartments",
    }));

  // grid-bucket buildings for fast lookup (~0.005° ≈ 500 m cells)
  const CELL = 0.005;
  const grid = new Map();
  buildings.forEach((b, i) => {
    const key = `${Math.floor(b.pt[0] / CELL)}:${Math.floor(b.pt[1] / CELL)}`;
    (grid.get(key) ?? grid.set(key, []).get(key)).push(i);
  });

  const features = [];
  const seenNames = new Set();

  for (const el of areas.elements) {
    let ring = null;
    if (el.type === "way" && el.geometry) {
      ring = el.geometry.map((g) => [g.lon, g.lat]);
      if (!samePt(ring[0], ring[ring.length - 1])) ring.push(ring[0]);
    } else if (el.type === "relation" && el.members) {
      const outers = el.members
        .filter((m) => m.role === "outer" && m.geometry)
        .map((m) => m.geometry.map((g) => [g.lon, g.lat]));
      const rings = stitchRings(outers);
      // use the largest outer ring as the community footprint
      ring = rings.sort((a, b) => ringArea(b) - ringArea(a))[0] ?? null;
    }
    if (!ring || ring.length < 4) continue;

    const name = el.tags.name.trim();
    const areaHa = ringArea(ring) / 10_000;
    if (areaHa < MIN_AREA_HA || areaHa > MAX_AREA_HA) continue;

    const bbx = ringBbox(ring);
    const inside = [];
    for (let cx = Math.floor(bbx[0] / CELL); cx <= Math.floor(bbx[2] / CELL); cx++) {
      for (let cy = Math.floor(bbx[1] / CELL); cy <= Math.floor(bbx[3] / CELL); cy++) {
        for (const i of grid.get(`${cx}:${cy}`) ?? []) {
          const b = buildings[i];
          if (
            b.pt[0] >= bbx[0] && b.pt[0] <= bbx[2] &&
            b.pt[1] >= bbx[1] && b.pt[1] <= bbx[3] &&
            pointInRing(b.pt, ring)
          ) {
            inside.push(b);
          }
        }
      }
    }

    const gated = el.tags.residential === "gated" || el.tags.gated === "yes" || el.tags.barrier != null;
    const apts = inside.filter((b) => b.apt);
    const houses = inside.length - apts.length;

    // a "society" must look like one: real apartment towers, or a gated villa layout
    let kind, towers, levelsKnown, avgLevels, maxLevels, estUnits;
    if (apts.length >= 2) {
      kind = "hirise";
      towers = apts.length;
      levelsKnown = apts.map((b) => b.levels).filter(Boolean);
      avgLevels = levelsKnown.length
        ? Math.round(levelsKnown.reduce((a, v) => a + v, 0) / levelsKnown.length)
        : DEFAULT_LEVELS;
      maxLevels = levelsKnown.length ? Math.max(...levelsKnown) : avgLevels;
      estUnits = towers * avgLevels * FLATS_PER_FLOOR;
    } else if (gated && inside.length >= 3) {
      kind = "villas";
      towers = inside.length; // independent homes
      levelsKnown = inside.map((b) => b.levels).filter(Boolean);
      maxLevels = levelsKnown.length ? Math.max(...levelsKnown) : 2;
      avgLevels = 2;
      estUnits = towers;
    } else {
      continue;
    }

    const dedupeKey = name.toLowerCase() + "|" + Math.round(bbx[0] * 200);
    if (seenNames.has(dedupeKey)) continue;
    seenNames.add(dedupeKey);

    const estResidents = estUnits * PEOPLE_PER_FLAT;

    features.push({
      type: "Feature",
      id: features.length + 1,
      geometry: { type: "Polygon", coordinates: [ring.map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)])] },
      properties: {
        id: `${el.type}/${el.id}`,
        name,
        kind,
        towers,
        maxLevels,
        avgLevels,
        levelsKnown: levelsKnown.length > 0,
        estUnits,
        estResidents,
        areaHa: +areaHa.toFixed(1),
        gated,
        houses,
      },
    });
  }

  features.sort((a, b) => b.properties.estResidents - a.properties.estResidents);
  const out = { type: "FeatureCollection", features };
  const path = join(ROOT, "public", "data", `${city.id}.geojson`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(out));
  console.log(`  -> ${features.length} societies written to public/data/${city.id}.geojson`);
  console.log(
    `  top 5: ${features.slice(0, 5).map((f) => `${f.properties.name} (${f.properties.towers}T)`).join(", ")}`
  );
  return features.length;
}

const { cities } = JSON.parse(readFileSync(join(ROOT, "public", "data", "cities.json"), "utf8"));
const arg = process.argv[2] ?? "all";
const targets = arg === "all" ? cities : cities.filter((c) => c.id === arg);
if (!targets.length) {
  console.error(`Unknown city "${arg}". Options: all, ${cities.map((c) => c.id).join(", ")}`);
  process.exit(1);
}
for (const city of targets) {
  await fetchCity(city);
  if (targets.length > 1) await new Promise((r) => setTimeout(r, 10_000)); // be polite to Overpass
}
console.log("\nDone.");
