import { useState } from "react";
import type { SocietyCollection, SocietyFeature } from "../lib/types";
import { RARITY_COLORS, RARITY_LABELS } from "../lib/funFacts";

const fmt = (n: number) => new Intl.NumberFormat("en-IN").format(Math.round(n));

const STATS: Array<{ key: "towers" | "maxLevels" | "estUnits" | "estResidents" | "areaHa"; label: string; icon: string }> = [
  { key: "towers", label: "Towers", icon: "🏢" },
  { key: "maxLevels", label: "Max floors", icon: "🏙" },
  { key: "estUnits", label: "Est. flats", icon: "🚪" },
  { key: "estResidents", label: "Est. residents", icon: "👥" },
  { key: "areaHa", label: "Area (ha)", icon: "📏" },
];

interface Props {
  societies: SocietyCollection;
  onClose: () => void;
}

function Picker({
  options,
  value,
  onChange,
  exclude,
}: {
  options: SocietyFeature[];
  value: number | null;
  onChange: (id: number) => void;
  exclude: number | null;
}) {
  return (
    <select
      className="versus-select"
      value={value ?? ""}
      onChange={(e) => onChange(Number(e.target.value))}
    >
      <option value="" disabled>
        Pick a society…
      </option>
      {options
        .filter((f) => f.id !== exclude)
        .map((f) => (
          <option key={f.id} value={f.id}>
            {f.properties.name}
          </option>
        ))}
    </select>
  );
}

export default function VersusMode({ societies, onClose }: Props) {
  const discovered = societies.features.filter((f) => f.properties.discovered);
  const [aId, setAId] = useState<number | null>(null);
  const [bId, setBId] = useState<number | null>(null);
  const a = discovered.find((f) => f.id === aId) ?? null;
  const b = discovered.find((f) => f.id === bId) ?? null;

  let aWins = 0;
  let bWins = 0;
  if (a && b) {
    for (const s of STATS) {
      const av = a.properties[s.key];
      const bv = b.properties[s.key];
      if (av > bv) aWins++;
      else if (bv > av) bWins++;
    }
  }
  const champion = a && b ? (aWins === bWins ? null : aWins > bWins ? a : b) : null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="versus-modal" onClick={(e) => e.stopPropagation()}>
        <div className="versus-header">
          <h2>⚔️ Society Battle</h2>
          <button className="card-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="versus-pickers">
          <Picker options={discovered} value={aId} onChange={setAId} exclude={bId} />
          <span className="versus-vs">VS</span>
          <Picker options={discovered} value={bId} onChange={setBId} exclude={aId} />
        </div>

        {a && b ? (
          <>
            <div className="versus-names">
              <div className="versus-name" style={{ color: RARITY_COLORS[a.properties.rarity] }}>
                {champion === a && <span className="crown">👑</span>}
                {a.properties.name}
                <small>{RARITY_LABELS[a.properties.rarity]}</small>
              </div>
              <div className="versus-name" style={{ color: RARITY_COLORS[b.properties.rarity] }}>
                {champion === b && <span className="crown">👑</span>}
                {b.properties.name}
                <small>{RARITY_LABELS[b.properties.rarity]}</small>
              </div>
            </div>
            <div className="versus-stats">
              {STATS.map((s) => {
                const av = a.properties[s.key];
                const bv = b.properties[s.key];
                return (
                  <div className="versus-row" key={s.key}>
                    <span className={`versus-val ${av > bv ? "win" : ""}`}>{fmt(av)}</span>
                    <span className="versus-stat">
                      {s.icon} {s.label}
                    </span>
                    <span className={`versus-val ${bv > av ? "win" : ""}`}>{fmt(bv)}</span>
                  </div>
                );
              })}
            </div>
            <p className="versus-verdict">
              {champion
                ? `${champion.properties.name} takes the crown ${aWins > bWins ? aWins : bWins}–${Math.min(aWins, bWins)}!`
                : "Dead tie — settle it with a society cricket match. 🏏"}
            </p>
          </>
        ) : (
          <p className="versus-hint">Pick two societies you've discovered and let them fight it out.</p>
        )}
      </div>
    </div>
  );
}
