import type { City } from "../lib/types";
import { getDiscovered } from "../lib/discovery";

const CITY_ART: Record<string, { emoji: string; gradient: string }> = {
  mumbai: { emoji: "🌊", gradient: "linear-gradient(160deg, #0ea5e9 0%, #1e3a8a 100%)" },
  pune: { emoji: "⛰️", gradient: "linear-gradient(160deg, #f59e0b 0%, #7c2d12 100%)" },
  bangalore: { emoji: "🌳", gradient: "linear-gradient(160deg, #22c55e 0%, #14532d 100%)" },
  hyderabad: { emoji: "🕌", gradient: "linear-gradient(160deg, #c084fc 0%, #4c1d95 100%)" },
};

interface Props {
  cities: City[];
  onSelect: (city: City) => void;
}

export default function StartScreen({ cities, onSelect }: Props) {
  return (
    <div className="start-screen">
      <div className="start-inner">
        <p className="start-kicker">🧭 EXPLORE · DISCOVER · COLLECT</p>
        <h1 className="start-title">Society Safari</h1>
        <p className="start-sub">
          Every Indian metro hides hundreds of gated worlds. Discover them, collect their cards,
          and rise from Visitor at the Gate to Chairman Uncle. 👑
        </p>
        <div className="how-to">
          <div className="how-step">
            <span className="how-num">1</span>
            <span className="how-emoji">🏙</span>
            <span>Pick a city</span>
          </div>
          <div className="how-arrow">→</div>
          <div className="how-step">
            <span className="how-num">2</span>
            <span className="how-emoji">🟢</span>
            <span>Click the pulsing beacons</span>
          </div>
          <div className="how-arrow">→</div>
          <div className="how-step">
            <span className="how-num">3</span>
            <span className="how-emoji">🃏</span>
            <span>Collect cards & earn XP</span>
          </div>
        </div>
        <div className="city-grid">
          {cities.map((c) => {
            const found = getDiscovered(c.id).size;
            const art = CITY_ART[c.id] ?? CITY_ART.pune;
            return (
              <button
                key={c.id}
                className="city-poster"
                style={{ background: art.gradient }}
                onClick={() => onSelect(c)}
              >
                <span className="city-emoji">{art.emoji}</span>
                <span className="city-name">{c.name}</span>
                <span className="city-tagline">{c.tagline}</span>
                <span className="city-progress">
                  {found > 0 ? `🏆 ${found} discovered` : "Unexplored"}
                </span>
              </button>
            );
          })}
        </div>
        <p className="start-footer">
          Built on © OpenStreetMap data · resident numbers are playful estimates
        </p>
      </div>
    </div>
  );
}
