import type { Polygon } from "geojson";

export interface City {
  id: string;
  name: string;
  tagline: string;
  center: [number, number];
  zoom: number;
  bbox: [number, number, number, number];
}

export type Rarity = "common" | "rare" | "epic" | "legendary";

export interface SocietyProps {
  id: string; // OSM id, e.g. "way/123"
  name: string;
  kind: "hirise" | "villas";
  towers: number; // apartment towers for hirise, independent homes for villas
  houses: number;
  maxLevels: number;
  avgLevels: number;
  levelsKnown: boolean;
  estUnits: number;
  estResidents: number;
  areaHa: number;
  gated: boolean;
  // added client-side
  rarity: Rarity;
  discovered: boolean;
  // curated (optional)
  builder?: string;
  year?: number;
  amenities?: string[];
  blurb?: string;
  curated?: boolean;
}

export interface SocietyFeature {
  type: "Feature";
  id: number;
  geometry: Polygon;
  properties: SocietyProps;
}

export interface SocietyCollection {
  type: "FeatureCollection";
  features: SocietyFeature[];
}

export interface CuratedSociety {
  builder?: string;
  year?: number;
  units?: number;
  amenities?: string[];
  blurb?: string;
}

export interface CuratedCity {
  excludeIds?: string[];
  societies?: Record<string, CuratedSociety>;
}
