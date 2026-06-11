import { useEffect, useRef, useState } from "react";
import type { City, SocietyCollection } from "./lib/types";
import { loadCities, loadCity, centroidOf } from "./lib/data";
import { discover } from "./lib/discovery";
import { playPop } from "./lib/sound";
import { addXp, getXp, rankFor, XP_BY_RARITY } from "./lib/progress";
import { RARITY_LABELS } from "./lib/funFacts";
import MapView, { type MapApi } from "./components/MapView";
import StartScreen from "./components/StartScreen";
import CityHUD from "./components/CityHUD";
import SocietyCard from "./components/SocietyCard";
import VersusMode from "./components/VersusMode";

const RARITY_BOOST = { common: 0, rare: 1, epic: 2, legendary: 3 };

interface Toast {
  text: string;
  kind: "xp" | "rank" | "hint";
}

export default function App() {
  const [cities, setCities] = useState<City[]>([]);
  const [city, setCity] = useState<City | null>(null);
  const [societies, setSocieties] = useState<SocietyCollection | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [justDiscovered, setJustDiscovered] = useState(false);
  const [versusOpen, setVersusOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem("societySafari.sound") === "1");
  const [satellite, setSatellite] = useState(false);
  const [xp, setXp] = useState(getXp);
  const [toast, setToast] = useState<Toast | null>(null);
  const [loading, setLoading] = useState(false);
  const mapApi = useRef<MapApi | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    loadCities().then(setCities).catch(console.error);
  }, []);

  const showToast = (t: Toast, ms = 2600) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(t);
    toastTimer.current = setTimeout(() => setToast(null), ms);
  };

  const selectCity = async (c: City) => {
    setCity(c);
    setLoading(true);
    setSelectedId(null);
    mapApi.current?.flyToCity(c);
    try {
      const fc = await loadCity(c.id);
      setSocieties(fc);
      if (!fc.features.some((f) => f.properties.discovered)) {
        showToast({ kind: "hint", text: "🟢 Those pulsing dots are societies — click one!" }, 6000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSocietyClick = (featureId: number, fly = false) => {
    if (!societies || !city) return;
    const feature = societies.features.find((f) => f.id === featureId);
    if (!feature) return;

    let isNew = false;
    if (!feature.properties.discovered) {
      isNew = true;
      feature.properties.discovered = true;
      discover(city.id, feature.properties.id);
      if (soundOn) playPop(RARITY_BOOST[feature.properties.rarity]);
      setSocieties({ ...societies, features: [...societies.features] });

      const gain = XP_BY_RARITY[feature.properties.rarity];
      const result = addXp(gain);
      setXp(result.xp);
      if (result.rankedUp) {
        const { rank } = rankFor(result.xp);
        showToast({ kind: "rank", text: `🎉 Promoted: ${rank.emoji} ${rank.title}!` }, 4200);
      } else {
        showToast({
          kind: "xp",
          text: `+${gain} XP · ${RARITY_LABELS[feature.properties.rarity]} find!`,
        });
      }
    }
    setJustDiscovered(isNew);
    setSelectedId(featureId);
    if (fly || isNew) mapApi.current?.flyToSociety(feature);
  };

  // fly the player to the nearest undiscovered society
  const guideMe = () => {
    if (!societies || !mapApi.current) return;
    const [cx, cy] = mapApi.current.getCenter();
    const candidates = societies.features.filter((f) => !f.properties.discovered);
    if (!candidates.length) {
      showToast({ kind: "rank", text: "🏆 You've discovered everything here!" });
      return;
    }
    const nearest = candidates.reduce((best, f) => {
      const d = (g: typeof f) => {
        const [x, y] = centroidOf(g);
        return (x - cx) ** 2 + (y - cy) ** 2;
      };
      return d(f) < d(best) ? f : best;
    });
    mapApi.current.flyToSociety(nearest);
    showToast({ kind: "hint", text: "🧭 There's one right here — click the glowing zone!" }, 4500);
  };

  const toggleSound = () => {
    setSoundOn((s) => {
      localStorage.setItem("societySafari.sound", s ? "0" : "1");
      return !s;
    });
  };

  const toggleSatellite = () => {
    setSatellite((s) => {
      mapApi.current?.setSatellite(!s);
      return !s;
    });
  };

  const backToCities = () => {
    setCity(null);
    setSocieties(null);
    setSelectedId(null);
    setVersusOpen(false);
  };

  const selected = societies?.features.find((f) => f.id === selectedId) ?? null;

  return (
    <div className="app">
      <MapView societies={societies} onSocietyClick={handleSocietyClick} mapApi={mapApi} />

      {!city && cities.length > 0 && <StartScreen cities={cities} onSelect={selectCity} />}

      {city && societies && (
        <CityHUD
          city={city}
          societies={societies}
          xp={xp}
          soundOn={soundOn}
          satellite={satellite}
          onToggleSound={toggleSound}
          onToggleSatellite={toggleSatellite}
          onBack={backToCities}
          onFlyTo={(f) => mapApi.current?.flyToSociety(f)}
          onGuide={guideMe}
          onVersus={() => setVersusOpen(true)}
        />
      )}

      {toast && <div className={`toast toast-${toast.kind}`}>{toast.text}</div>}

      {loading && <div className="loading-toast">🛰 Scanning {city?.name} for societies…</div>}

      {selected && (
        <SocietyCard feature={selected} isNew={justDiscovered} onClose={() => setSelectedId(null)} />
      )}

      {versusOpen && societies && (
        <VersusMode societies={societies} onClose={() => setVersusOpen(false)} />
      )}
    </div>
  );
}
