import { useMemo, useState } from "react";
import type { City, SocietyCollection, SocietyFeature } from "../lib/types";
import { RARITY_COLORS } from "../lib/funFacts";
import { rankFor } from "../lib/progress";
import { currentObjective } from "../lib/objectives";
import { share, progressShareText } from "../lib/share";

const fmt = (n: number) => new Intl.NumberFormat("en-IN").format(Math.round(n));

type Tab = "tallest" | "towers" | "crowded" | "largest";

const TABS: Array<{ id: Tab; label: string; icon: string; key: keyof SocietyFeature["properties"]; unit: string }> = [
  { id: "tallest", label: "Tallest", icon: "🏙", key: "maxLevels", unit: " fl" },
  { id: "towers", label: "Towers", icon: "🏢", key: "towers", unit: "" },
  { id: "crowded", label: "Crowded", icon: "👥", key: "estResidents", unit: "" },
  { id: "largest", label: "Largest", icon: "📏", key: "areaHa", unit: "ha" },
];

interface Props {
  city: City;
  societies: SocietyCollection;
  xp: number;
  soundOn: boolean;
  satellite: boolean;
  onToggleSound: () => void;
  onToggleSatellite: () => void;
  onBack: () => void;
  onFlyTo: (f: SocietyFeature) => void;
  onGuide: () => void;
  onVersus: () => void;
}

export default function CityHUD({
  city,
  societies,
  xp,
  soundOn,
  satellite,
  onToggleSound,
  onToggleSatellite,
  onBack,
  onFlyTo,
  onGuide,
  onVersus,
}: Props) {
  const [tab, setTab] = useState<Tab>("crowded");
  const [boardOpen, setBoardOpen] = useState(false);

  const total = societies.features.length;
  const found = societies.features.filter((f) => f.properties.discovered).length;
  const pct = total ? found / total : 0;
  const { rank, next, progress } = rankFor(xp);
  const objective = currentObjective(societies);

  const top = useMemo(() => {
    const key = TABS.find((t) => t.id === tab)!.key;
    return [...societies.features]
      .sort((a, b) => (b.properties[key] as number) - (a.properties[key] as number))
      .slice(0, 7);
  }, [societies, tab]);

  const tabDef = TABS.find((t) => t.id === tab)!;
  const R = 17;
  const C = 2 * Math.PI * R;

  return (
    <>
      <div className="hud-top">
        <button className="hud-btn" onClick={onBack}>
          ← Cities
        </button>
        <div className="hud-city">
          <h1>{city.name}</h1>
          <span>{city.tagline}</span>
        </div>
        <div className="rank-chip" title={next ? `${xp} XP — ${next.xp - xp} XP to ${next.title}` : `${xp} XP — max rank!`}>
          <span className="rank-emoji">{rank.emoji}</span>
          <div className="rank-info">
            <strong>{rank.title}</strong>
            <div className="xp-bar">
              <div className="xp-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          </div>
        </div>
        <div className="hud-progress" title={`${found}/${total} societies discovered`}>
          <svg viewBox="0 0 44 44" width="44" height="44">
            <circle cx="22" cy="22" r={R} fill="none" stroke="#1e293b" strokeWidth="4" />
            <circle
              cx="22"
              cy="22"
              r={R}
              fill="none"
              stroke="#34d399"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - pct)}
              transform="rotate(-90 22 22)"
              style={{ transition: "stroke-dashoffset 0.6s ease" }}
            />
            <text x="22" y="26" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700">
              {found}
            </text>
          </svg>
          <div className="progress-text">
            <strong>
              {found}/{total}
            </strong>
            <span>discovered</span>
          </div>
        </div>
        <div className="hud-actions">
          <button className="hud-btn hud-btn-primary" onClick={onGuide} title="Fly me to an undiscovered society">
            🧭 Guide me
          </button>
          <button
            className={`hud-btn ${satellite ? "hud-btn-active" : ""}`}
            onClick={onToggleSatellite}
            title="Toggle satellite imagery"
          >
            🛰
          </button>
          <button
            className="hud-btn"
            onClick={onVersus}
            disabled={found < 2}
            title={found < 2 ? "Discover 2 societies first" : "Society battle!"}
          >
            ⚔️
          </button>
          <button className="hud-btn" onClick={onToggleSound} title="Toggle sound">
            {soundOn ? "🔊" : "🔇"}
          </button>
          <button
            className="hud-btn"
            onClick={() => share(progressShareText(city.name, found, total, rank.title, rank.emoji))}
            title="Share your progress on X"
          >
            𝕏
          </button>
        </div>
      </div>

      <div className="objective-banner" key={objective.text}>
        <span className="objective-tag">🎯 GOAL</span>
        <span className="objective-text">
          {objective.text}
          {objective.target != null && (
            <strong>
              {" "}
              {objective.current}/{objective.target}
            </strong>
          )}
        </span>
      </div>

      <div className={`leaderboard ${boardOpen ? "" : "collapsed"}`}>
        <button className="board-toggle" onClick={() => setBoardOpen(!boardOpen)}>
          🏆 Leaderboard {boardOpen ? "▾" : "▸"}
        </button>
        {boardOpen && (
          <>
            <div className="board-tabs">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  className={`board-tab ${tab === t.id ? "active" : ""}`}
                  onClick={() => setTab(t.id)}
                >
                  {t.icon} {t.label}
                </button>
              ))}
            </div>
            <ol className="board-list">
              {top.map((f, i) => {
                const p = f.properties;
                const val = p[tabDef.key] as number;
                return (
                  <li key={f.id}>
                    <button className="board-row" onClick={() => onFlyTo(f)}>
                      <span className="board-rank">{["🥇", "🥈", "🥉"][i] ?? `${i + 1}`}</span>
                      <span
                        className={`board-name ${p.discovered ? "" : "mystery"}`}
                        style={p.discovered ? { color: RARITY_COLORS[p.rarity] } : undefined}
                      >
                        {p.discovered ? p.name : "? ? ? — fly there to find out"}
                      </span>
                      <span className="board-val">
                        {fmt(val)}
                        {tabDef.unit}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
    </>
  );
}
