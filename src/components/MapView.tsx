import { useEffect, useMemo, useRef } from "react";
import type { FeatureCollection } from "geojson";
import maplibregl, { Map as MLMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { City, SocietyCollection, SocietyFeature } from "../lib/types";
import { centroidOf } from "../lib/data";
import { RARITY_COLORS } from "../lib/funFacts";

export interface MapApi {
  flyToCity: (city: City) => void;
  flyToSociety: (f: SocietyFeature) => void;
  getCenter: () => [number, number];
  setSatellite: (on: boolean) => void;
}

interface Props {
  societies: SocietyCollection | null;
  onSocietyClick: (featureId: number) => void;
  mapApi: React.MutableRefObject<MapApi | null>;
}

const UNDISCOVERED = "#64748b";
const BEACON = "#34d399";

const rarityColorExpr: maplibregl.ExpressionSpecification = [
  "case",
  ["==", ["get", "discovered"], true],
  [
    "match",
    ["get", "rarity"],
    "legendary", RARITY_COLORS.legendary,
    "epic", RARITY_COLORS.epic,
    "rare", RARITY_COLORS.rare,
    RARITY_COLORS.common,
  ],
  UNDISCOVERED,
];

// undiscovered beacons: legendary societies glow gold to bait the hunt
const beaconColorExpr: maplibregl.ExpressionSpecification = [
  "case",
  ["==", ["get", "rarity"], "legendary"],
  RARITY_COLORS.legendary,
  BEACON,
];

const undiscoveredFilter: maplibregl.ExpressionSpecification = ["!=", ["get", "discovered"], true];

export default function MapView({ societies, onSocietyClick, mapApi }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const loadedRef = useRef(false);
  const clickRef = useRef(onSocietyClick);
  clickRef.current = onSocietyClick;
  const pendingDataRef = useRef<SocietyCollection | null>(null);

  const beacons = useMemo(() => {
    if (!societies) return null;
    return {
      type: "FeatureCollection" as const,
      features: societies.features.map((f) => ({
        type: "Feature" as const,
        id: f.id,
        geometry: { type: "Point" as const, coordinates: centroidOf(f) },
        properties: {
          discovered: f.properties.discovered,
          rarity: f.properties.rarity,
        },
      })),
    };
  }, [societies]);
  const beaconsRef = useRef(beacons);
  beaconsRef.current = beacons;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: "https://tiles.openfreemap.org/styles/liberty",
      center: [78.5, 21.5],
      zoom: 4,
      pitch: 0,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    let raf = 0;

    map.on("load", () => {
      // satellite imagery (hidden until toggled)
      map.addSource("satellite", {
        type: "raster",
        tiles: [
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution: "Imagery © Esri, Maxar, Earthstar Geographics",
      });
      map.addLayer({
        id: "satellite",
        type: "raster",
        source: "satellite",
        layout: { visibility: "none" },
        paint: { "raster-opacity": 1 },
      });

      // 3D buildings from the basemap's vector source (openmaptiles schema)
      const vectorSource = Object.entries(map.getStyle().sources).find(
        ([, s]) => s.type === "vector"
      )?.[0];
      if (vectorSource && !map.getLayer("sf-buildings-3d")) {
        map.addLayer({
          id: "sf-buildings-3d",
          type: "fill-extrusion",
          source: vectorSource,
          "source-layer": "building",
          minzoom: 13,
          paint: {
            "fill-extrusion-color": "#c9d2e0",
            "fill-extrusion-height": ["coalesce", ["get", "render_height"], 10],
            "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
            "fill-extrusion-opacity": 0.75,
          },
        });
      }

      map.addSource("societies", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addSource("beacons", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });

      map.addLayer({
        id: "societies-fill",
        type: "fill",
        source: "societies",
        paint: {
          "fill-color": rarityColorExpr,
          "fill-opacity": [
            "case",
            ["boolean", ["feature-state", "hover"], false], 0.45,
            ["==", ["get", "discovered"], true], 0.28,
            0.14,
          ],
        },
      });
      map.addLayer({
        id: "societies-glow",
        type: "line",
        source: "societies",
        paint: {
          "line-color": rarityColorExpr,
          "line-width": ["case", ["==", ["get", "discovered"], true], 8, 0],
          "line-blur": 8,
          "line-opacity": 0.6,
        },
      });
      map.addLayer({
        id: "societies-outline",
        type: "line",
        source: "societies",
        paint: {
          "line-color": rarityColorExpr,
          "line-width": ["case", ["==", ["get", "discovered"], true], 2.2, 1.2],
          "line-opacity": ["case", ["==", ["get", "discovered"], true], 0.95, 0.5],
        },
      });
      map.addLayer({
        id: "societies-label",
        type: "symbol",
        source: "societies",
        minzoom: 12.8,
        layout: {
          "text-field": ["case", ["==", ["get", "discovered"], true], ["get", "name"], "? ? ?"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 13, 10, 16, 15],
          "text-font": ["Noto Sans Bold"],
        },
        paint: {
          "text-color": rarityColorExpr,
          "text-halo-color": "#0b1220",
          "text-halo-width": 1.6,
        },
      });

      // pulsing beacons mark undiscovered societies at city zoom
      map.addLayer({
        id: "beacons-halo",
        type: "circle",
        source: "beacons",
        filter: undiscoveredFilter,
        maxzoom: 15.5,
        paint: {
          "circle-color": beaconColorExpr,
          "circle-radius": 10,
          "circle-opacity": 0.3,
          "circle-blur": 0.4,
        },
      });
      map.addLayer({
        id: "beacons-core",
        type: "circle",
        source: "beacons",
        filter: undiscoveredFilter,
        maxzoom: 15.5,
        paint: {
          "circle-color": beaconColorExpr,
          "circle-radius": 4.5,
          "circle-stroke-color": "#0b1220",
          "circle-stroke-width": 1.5,
        },
      });

      // one click handler for polygons + beacons (topmost feature wins)
      const clickable = ["beacons-core", "beacons-halo", "societies-fill"];
      map.on("click", (e) => {
        const hit = map.queryRenderedFeatures(e.point, { layers: clickable })[0];
        if (hit?.id != null) clickRef.current(hit.id as number);
      });

      let hoverId: number | null = null;
      map.on("mousemove", (e) => {
        const hit = map.queryRenderedFeatures(e.point, { layers: clickable })[0];
        map.getCanvas().style.cursor = hit ? "pointer" : "";
        const id = hit && hit.source === "societies" ? (hit.id as number) : null;
        if (id === hoverId) return;
        if (hoverId != null) map.setFeatureState({ source: "societies", id: hoverId }, { hover: false });
        hoverId = id;
        if (hoverId != null) map.setFeatureState({ source: "societies", id: hoverId }, { hover: true });
      });

      // heartbeat pulse on the beacon halos
      const pulse = () => {
        if (!mapRef.current) return;
        const t = performance.now() / 1000;
        const s = (Math.sin(t * 2.4) + 1) / 2; // 0..1
        try {
          map.setPaintProperty("beacons-halo", "circle-radius", 9 + s * 7);
          map.setPaintProperty("beacons-halo", "circle-opacity", 0.18 + s * 0.3);
        } catch {
          return;
        }
        raf = requestAnimationFrame(pulse);
      };
      raf = requestAnimationFrame(pulse);

      loadedRef.current = true;
      if (pendingDataRef.current) {
        applyData(map, pendingDataRef.current, beaconsRef.current);
        pendingDataRef.current = null;
      }
    });

    mapApi.current = {
      flyToCity: (city) =>
        map.flyTo({
          center: city.center,
          zoom: city.zoom,
          pitch: 50,
          bearing: -12,
          duration: 3800,
          essential: true,
        }),
      flyToSociety: (f) =>
        map.flyTo({
          center: centroidOf(f),
          zoom: Math.max(map.getZoom(), 15.2),
          pitch: 58,
          bearing: map.getBearing() + 20,
          duration: 2200,
          essential: true,
        }),
      getCenter: () => {
        const c = map.getCenter();
        return [c.lng, c.lat];
      },
      setSatellite: (on) => {
        if (map.getLayer("satellite")) {
          map.setLayoutProperty("satellite", "visibility", on ? "visible" : "none");
        }
      },
    };

    return () => {
      cancelAnimationFrame(raf);
      map.remove();
      mapRef.current = null;
      mapApi.current = null;
      loadedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!societies) return;
    if (map && loadedRef.current) {
      applyData(map, societies, beacons);
    } else {
      pendingDataRef.current = societies;
    }
  }, [societies, beacons]);

  return <div ref={containerRef} className="map-container" />;
}

function applyData(map: MLMap, societies: SocietyCollection, beacons: FeatureCollection | null) {
  (map.getSource("societies") as maplibregl.GeoJSONSource | undefined)?.setData(societies);
  if (beacons) (map.getSource("beacons") as maplibregl.GeoJSONSource | undefined)?.setData(beacons);
}
