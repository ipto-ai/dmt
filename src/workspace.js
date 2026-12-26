import { offer } from "./profile.js";

export const key = "dmt.workspace.v1";

const number = (n) => typeof n === "number" && Number.isFinite(n);
const profile = (f) =>
  f !== null &&
  typeof f === "object" &&
  typeof f.name === "string" &&
  typeof f.hash === "string" &&
  number(f.bytes) &&
  (f.scores == null ||
    (Array.isArray(f.scores) &&
      f.scores.length === 3 &&
      [
        ...f.scores,
        f.score,
        f.count,
        f.columns,
        f.missing,
        f.duplicates,
        f.irregular,
      ].every(number)));
const listing = (o) => {
  try {
    return Boolean(offer(o));
  } catch {
    return false;
  }
};

// Reads the workspace without changing it. `problem` never quotes stored values.
export function load(storage = () => localStorage) {
  let raw;
  try {
    raw = storage().getItem(key);
  } catch {
    return { problem: "unavailable" };
  }
  if (raw === null) return { store: { files: [], offers: [] } };
  let store;
  try {
    store = JSON.parse(raw);
  } catch {
    return { problem: "damaged", raw };
  }
  if (store?.version !== undefined && store.version !== 1)
    return { problem: "version", raw };
  if (
    !Array.isArray(store?.files) ||
    !Array.isArray(store.offers) ||
    !store.files.every(profile) ||
    !store.offers.every(listing)
  )
    return { problem: "damaged", raw };
  return { store };
}
