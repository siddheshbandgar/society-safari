import { useEffect, useState } from "react";
import type { SocietyFeature } from "../lib/types";
import { centroidOf, bboxOf } from "../lib/data";
import { funFacts, RARITY_COLORS, RARITY_LABELS } from "../lib/funFacts";
import { share, societyShareText } from "../lib/share";

const fmt = (n: number) => new Intl.NumberFormat("en-IN").format(Math.round(n));

interface Photo {
  thumb: string;
  page: string;
}

// real photos taken near the society, via Wikimedia Commons geosearch (free, no key)
const photoCache = new Map<string, Photo[]>();

/** Words too generic to count as a name match. */
const STOP_WORDS = new Set(["the", "and", "of", "society", "co", "op", "chs", "apartment", "apartments", "complex", "towers", "tower", "residency", "park", "phase", "block", "wing", "housing", "nagar", "colony"]);

async function fetchNearbyPhotos(id: string, name: string, lng: number, lat: number): Promise<Photo[]> {
  const cached = photoCache.get(id);
  if (cached) return cached;
  const url =
    "https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*" +
    `&generator=geosearch&ggscoord=${lat}%7C${lng}&ggsradius=500&ggslimit=20&ggsnamespace=6` +
    "&prop=imageinfo&iiprop=url&iiurlwidth=480";
  const res = await fetch(url);
  const json = await res.json();
  const pages = Object.values((json?.query?.pages ?? {}) as Record<string, { title?: string; imageinfo?: Array<{ url: string; thumburl: string; descriptionurl: string }> }>);
  // rank photos whose filename mentions the society name first
  const nameTokens = name.toLowerCase().split(/[^a-z]+/).filter((t) => t.length > 2 && !STOP_WORDS.has(t));
  const scored = pages
    .map((p) => ({ ii: p.imageinfo?.[0], title: (p.title ?? "").toLowerCase() }))
    .filter((x): x is { ii: NonNullable<typeof x.ii>; title: string } => !!x.ii && /\.(jpe?g|png)$/i.test(x.ii.url))
    .map((x) => ({ ...x, score: nameTokens.filter((t) => x.title.includes(t)).length }))
    .sort((a, b) => b.score - a.score);
  const photos = scored.slice(0, 4).map((x) => ({ thumb: x.ii.thumburl, page: x.ii.descriptionurl }));
  photoCache.set(id, photos);
  return photos;
}

const CONFETTI_COLORS = ["#34d399", "#38bdf8", "#c084fc", "#fbbf24", "#f87171"];

function Confetti() {
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 26 }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
            animationDelay: `${(i % 7) * 0.09}s`,
            animationDuration: `${1.4 + ((i * 13) % 10) / 10}s`,
            transform: `rotate(${(i * 47) % 360}deg)`,
          }}
        />
      ))}
    </div>
  );
}

interface Props {
  feature: SocietyFeature;
  isNew: boolean;
  onClose: () => void;
}

export default function SocietyCard({ feature, isNew, onClose }: Props) {
  const p = feature.properties;
  const color = RARITY_COLORS[p.rarity];
  const facts = funFacts(p);
  const [lng, lat] = centroidOf(feature);
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&destination_place_id=${encodeURIComponent(p.name)}`;

  // aerial close-up of the society itself — Esri World Imagery, free, no key
  const [w, s, e, n] = bboxOf(feature);
  const aerialUrl =
    "https://server.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/export" +
    `?bbox=${w},${s},${e},${n}&bboxSR=4326&imageSR=3857&size=600,300&format=jpg&f=image`;
  const [aerialOk, setAerialOk] = useState(true);
  useEffect(() => setAerialOk(true), [p.id]);

  const [photos, setPhotos] = useState<Photo[] | null>(null);
  useEffect(() => {
    let alive = true;
    setPhotos(photoCache.get(p.id) ?? null);
    fetchNearbyPhotos(p.id, p.name, lng, lat)
      .then((ph) => alive && setPhotos(ph))
      .catch(() => alive && setPhotos([]));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id]);

  return (
    <div
      className={`society-card rarity-${p.rarity} ${isNew ? "card-pop" : ""}`}
      style={{ "--rarity": color } as React.CSSProperties}
    >
      {p.rarity === "legendary" && <div className="card-shine" />}
      {isNew && <Confetti />}
      <div className="card-header">
        <span className="rarity-badge">{RARITY_LABELS[p.rarity]}</span>
        <button className="card-close" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </div>
      {isNew && <div className="discovered-banner">✨ NEW DISCOVERY ✨</div>}
      <h2 className="card-name">{p.name}</h2>
      <div className="card-meta">
        {p.gated && <span className="chip chip-gated">🔒 Gated</span>}
        {p.builder && <span className="chip">🏗 {p.builder}</span>}
        {p.year && <span className="chip">📅 {p.year}</span>}
      </div>

      {aerialOk && (
        <div className="card-hero">
          <img
            src={aerialUrl}
            alt={`Aerial view of ${p.name}`}
            loading="lazy"
            onError={() => setAerialOk(false)}
          />
          <span className="card-hero-tag">🛰 aerial view</span>
        </div>
      )}

      <div className="stat-grid">
        <div className="stat">
          <span className="stat-value">{p.towers}</span>
          <span className="stat-label">{p.kind === "villas" ? "Villas" : "Towers"}</span>
        </div>
        <div className="stat">
          <span className="stat-value">{p.maxLevels}{p.levelsKnown ? "" : "~"}</span>
          <span className="stat-label">Max floors</span>
        </div>
        <div className="stat">
          <span className="stat-value">{fmt(p.estUnits)}</span>
          <span className="stat-label">{p.kind === "villas" ? "Est. homes" : "Est. flats"}</span>
        </div>
        <div className="stat">
          <span className="stat-value">{fmt(p.estResidents)}</span>
          <span className="stat-label">Est. residents</span>
        </div>
        <div className="stat">
          <span className="stat-value">{p.areaHa}</span>
          <span className="stat-label">Hectares</span>
        </div>
      </div>

      {p.blurb && <p className="card-blurb">{p.blurb}</p>}

      {photos === null ? (
        <div className="photo-strip">
          <div className="photo-skeleton" />
          <div className="photo-skeleton" />
        </div>
      ) : photos.length > 0 ? (
        <>
          <div className="photo-strip">
            {photos.map((ph) => (
              <a key={ph.thumb} href={ph.page} target="_blank" rel="noreferrer" title="View on Wikimedia Commons">
                <img src={ph.thumb} alt={`Near ${p.name}`} loading="lazy" />
              </a>
            ))}
          </div>
          <div className="photo-credit">📷 around this area · Wikimedia Commons</div>
        </>
      ) : null}

      <div className="fun-facts">
        {facts.map((f, i) => (
          <div className="fun-fact" key={i} style={{ animationDelay: `${0.15 + i * 0.12}s` }}>
            <span className="fact-icon">{f.icon}</span>
            <span>{f.text}</span>
          </div>
        ))}
      </div>

      {p.amenities && p.amenities.length > 0 && (
        <div className="amenities">
          {p.amenities.map((a) => (
            <span className="chip" key={a}>
              {a}
            </span>
          ))}
        </div>
      )}

      <div className="card-actions">
        <a href={mapsUrl} target="_blank" rel="noreferrer" className="maps-link">
          📍 Navigate
        </a>
        <button
          className="maps-link brag-btn"
          onClick={() => share(societyShareText(p.name, RARITY_LABELS[p.rarity], p.towers, p.estResidents, p.kind))}
        >
          𝕏 Brag about it
        </button>
      </div>

      <div className="card-footer">
        Data: © OpenStreetMap contributors{p.curated ? " + curated" : ""} · numbers marked est. are
        playful estimates
      </div>
    </div>
  );
}
