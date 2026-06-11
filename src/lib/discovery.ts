const KEY = "societySafari.discovered.v2";

type Store = Record<string, string[]>; // cityId -> OSM ids ("way/123")

function load(): Store {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

function save(store: Store) {
  localStorage.setItem(KEY, JSON.stringify(store));
}

export function getDiscovered(cityId: string): Set<string> {
  return new Set(load()[cityId] ?? []);
}

export function discover(cityId: string, osmId: string): void {
  const store = load();
  const set = new Set(store[cityId] ?? []);
  set.add(osmId);
  store[cityId] = [...set];
  save(store);
}
