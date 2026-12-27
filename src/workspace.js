import { offer, limit, kind, statistics } from "./profile.js";

export const key = "dmt.workspace.v1";
export const maxBytes = 32 * 1024 * 1024;
export const byteLength = (text) => new TextEncoder().encode(text).length;

const number = (n) => typeof n === "number" && Number.isFinite(n);
const profile = (f) =>
  f !== null &&
  typeof f === "object" &&
  typeof f.name === "string" &&
  f.name.length > 0 &&
  typeof f.hash === "string" &&
  /^[a-f0-9]{64}$/.test(f.hash) &&
  Number.isSafeInteger(f.bytes) &&
  f.bytes > 0 &&
  f.bytes <= limit &&
  ((f.scores == null &&
    f.score == null &&
    f.count == null &&
    f.columns == null &&
    (f.type == null ||
      ["Photo", "Text", "Audio", "Video", "File"].includes(f.type)) &&
    ["seconds", "width", "height", "lines", "characters"].every(
      (k) => f[k] == null || (number(f[k]) && f[k] >= 0),
    )) ||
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
      ].every(number) &&
      f.scores.every((s) => s >= 0 && s <= 100) &&
      Number.isInteger(f.score) &&
      f.score >= 0 &&
      f.score <= 100 &&
      Number.isInteger(f.count) &&
      f.count > 0 &&
      f.count <= 100000 &&
      Number.isInteger(f.columns) &&
      f.columns >= 2 &&
      f.columns <= 256 &&
      f.count * f.columns <= 1000000 &&
      f.bytes <= 8388608 &&
      [f.missing, f.duplicates, f.irregular].every(
        (n) => Number.isInteger(n) && n >= 0,
      ) &&
      f.missing <= f.count * f.columns &&
      f.duplicates <= f.count &&
      f.irregular <= f.count));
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
  return parseWorkspace(raw);
}

export function parseWorkspace(raw) {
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
    !store.offers.every(listing) ||
    new Set(store.files.map((f) => f.hash)).size !== store.files.length
  )
    return { problem: "damaged", raw };
  return { store };
}

// Never import arbitrary properties (such as settings, draft rights or file contents).
export function cleanWorkspace(store) {
  const files = store.files.map((f) => {
    const { type, ...stats } = statistics(f);
    const base = { name: f.name, hash: f.hash, ...stats };
    if (f.scores) return base;
    const media = {
      ...base,
      type: f.type ?? kind(f.name),
      score: null,
      count: null,
      columns: null,
    };
    if (f.seconds === null) media.seconds = null;
    return media;
  });
  return { version: 1, files, offers: store.offers.map(offer) };
}

export function restoreData(text) {
  if (byteLength(text) > maxBytes) throw Error("Backup exceeds 32 MiB.");
  const { store, problem } = parseWorkspace(text);
  if (!store)
    throw Error(
      problem === "version"
        ? "Unsupported workspace version."
        : "Invalid DMT workspace. Nothing changed.",
    );
  return cleanWorkspace(store);
}

// A desktop file always takes precedence. A failed migration must leave the old key intact.
export function repository(native, storage = () => localStorage) {
  let expected = null;
  let legacy = null;
  async function write(store) {
    const data = JSON.stringify({
      version: 1,
      files: store.files,
      offers: store.offers,
    });
    if (byteLength(data) > maxBytes)
      throw Error(
        "Workspace exceeds 32 MiB. Back up and remove records in Storage.",
      );
    if (native) {
      expected = await native("workspace_write", { data, expected });
      if (legacy !== null) {
        try {
          if (storage().getItem(key) === legacy) {
            storage().removeItem(key);
            legacy = null;
          }
        } catch {
          // The native copy is already committed. Do not report a failed write.
        }
      }
    } else {
      try {
        const local = storage();
        if (local.getItem(key) !== expected)
          throw Error("Workspace changed in another window. Reload DMT.");
        local.setItem(key, data);
        expected = data;
      } catch (e) {
        if (e.name === "QuotaExceededError")
          throw Error(
            "Browser storage full. Back up and remove records in Storage.",
          );
        throw e;
      }
    }
  }
  return {
    native: Boolean(native),
    get legacy() {
      return legacy !== null;
    },
    async open() {
      try {
        if (native) {
          const snapshot = await native("workspace_read");
          expected = snapshot.revision;
          if (snapshot.raw !== null) return parseWorkspace(snapshot.raw);
        }
        const raw = storage().getItem(key);
        const parsed = parseWorkspace(raw);
        if (!native) expected = raw;
        else if (raw !== null) {
          legacy = raw;
          if (parsed.store) await write(parsed.store);
        }
        return parsed;
      } catch (e) {
        return { problem: "unavailable", detail: e.message || String(e) };
      }
    },
    write,
    async reset() {
      if (native) await write({ files: [], offers: [] });
      else {
        if (storage().getItem(key) !== expected)
          throw Error("Workspace changed. Reload DMT.");
        storage().removeItem(key);
      }
    },
  };
}
