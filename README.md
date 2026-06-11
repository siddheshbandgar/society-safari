# 🧭 Society Safari

**Play it: https://siddheshbandgar.github.io/society-safari/**

A fun 3D explorer for India's gated communities. Pick a city — Mumbai, Pune, Bangalore or Hyderabad — fly in on a 3D map, and discover housing societies like locations in a game: click to collect their trading cards, climb the leaderboards, and battle societies head-to-head.

## Features

- **3D city map** — MapLibre GL + OpenFreeMap tiles, building extrusion, cinematic fly-to camera, 🛰 satellite toggle (Esri World Imagery)
- **Discovery mechanic** — undiscovered societies pulse as beacons (gold = legendary); click to discover, with confetti (progress persisted in `localStorage`)
- **XP & ranks** — earn XP per discovery and climb from Visitor at the Gate 🚶 to Chairman Uncle 👑
- **Objectives & guidance** — an always-visible 🎯 goal banner plus a "🧭 Guide me" button that flies you to the nearest undiscovered society
- **Society cards** — rarity tiers (Common → Legendary) from real size/height, fun facts (chai consumption, lift wait index…), and real nearby photos via Wikimedia Commons geosearch
- **Leaderboards** — Tallest / Most Towers / Most Crowded / Largest, with fly-to
- **Versus mode** — pit two discovered societies against each other, stat by stat

## Data

- Geometry + tower counts derived from **OpenStreetMap** via the Overpass API
  (`scripts/fetch-osm.mjs` — output committed in `public/data/`, no live API at runtime)
- Tower count = apartment-building footprints inside each named residential polygon;
  flats ≈ towers × floors × 4; residents ≈ flats × 4 (clearly labeled estimates)
- Famous societies hand-enriched in `public/data/curated/<city>.json` (builder, year, units, blurbs)

Re-fetch data: `node scripts/fetch-osm.mjs all` (or one city id).

## Run

```sh
npm install
npm run dev
```

Data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. Resident numbers are playful estimates, not census data.
