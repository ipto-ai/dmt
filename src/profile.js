import Papa from "papaparse";

export const limit = 64 * 1024 * 1024;
const tableLimit = 8 * 1024 * 1024;
export function kind(name) {
  const ext = name.toLowerCase().split(".").pop();
  if (["jpg", "jpeg", "heic", "png", "gif", "webp", "avif"].includes(ext))
    return "Photo";
  if (["mp4", "mov", "m4v", "webm", "avi"].includes(ext)) return "Video";
  if (["m4a", "wav", "ogg", "mp3"].includes(ext)) return "Audio";
  if (["txt", "md"].includes(ext)) return "Text";
  return "File";
}
export const licenses = ["Research only", "Commercial use", "Evaluation only"];
export const metrics = ["Completeness", "Unique rows", "Consistent width"];

async function inspect(file, bytes) {
  const type = kind(file.name);
  if (type === "Text" && file.size <= tableLimit) {
    const text = new TextDecoder().decode(bytes);
    return {
      type,
      lines: text.split(/\r\n?|\n/).length,
      characters: text.length,
    };
  }
  if (
    typeof document === "undefined" ||
    !["Photo", "Video", "Audio"].includes(type)
  )
    return { type };
  const element = document.createElement(
    type === "Photo" ? "img" : type.toLowerCase(),
  );
  // Media the webview cannot decode reports an unavailable duration instead of
  // omitting it; the fingerprint is computed from the bytes either way.
  const unavailable = type === "Photo" ? {} : { seconds: null };
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((resolve) => {
      const done = (metadata) => {
        clearTimeout(timer);
        resolve({ type, ...metadata });
      };
      const timer = setTimeout(() => done(unavailable), 4000);
      element.onerror = () => done(unavailable);
      element.onload = () =>
        done({ width: element.naturalWidth, height: element.naturalHeight });
      element.preload = "metadata";
      element.onloadedmetadata = () =>
        done({
          ...(element.videoWidth
            ? { width: element.videoWidth, height: element.videoHeight }
            : {}),
          seconds: Number.isFinite(element.duration)
            ? Math.round(element.duration * 10) / 10
            : null,
        });
      element.src = url;
    });
  } finally {
    element.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
}

// Messages never quote file contents. `cause` holds a code for diagnostics.
const csvError = (message, cause) => Error(message, { cause });
const notUtf8 = () =>
  csvError(
    "This CSV is not UTF-8 text. Export it again as “CSV UTF-8”, then import it.",
    "encoding",
  );
export function checkHeader(header, rows) {
  if (!header)
    throw csvError(
      "This CSV is empty. Add a row of column names and at least one record.",
      "empty",
    );
  if (header.length < 2)
    throw csvError(
      "Only one column was found. Separate at least two columns with commas; semicolons and tabs are not supported.",
      "columns",
    );
  const names = header.map((x) => x.trim());
  const blank = names.indexOf("");
  if (blank >= 0)
    throw csvError(
      `Column ${blank + 1} has no name. Name every column in the first row.`,
      "blank-header",
    );
  const repeat = names.findIndex((x, i) => names.indexOf(x) !== i);
  if (repeat >= 0)
    throw csvError(
      `Columns ${names.indexOf(names[repeat]) + 1} and ${repeat + 1} have the same name. Rename one of them.`,
      "repeated-header",
    );
  if (!rows.length)
    throw csvError(
      "This CSV has column names but no records. Add at least one row below them.",
      "no-records",
    );
}

// Shared by scoring and `dmt check`, so both read a table the same way.
export function readRows(bytes, { row: onRow = () => {} } = {}) {
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw notUtf8();
  }
  if (text.includes("\0")) throw notUtf8();
  const data = [];
  let cells = 0;
  Papa.parse(text, {
    delimiter: ",",
    skipEmptyLines: true,
    step({ data: row, errors }) {
      if (errors.length)
        throw csvError(
          "A quoted value is not closed correctly. Close each quoted value and double any quotation marks inside it.",
          errors[0].code,
        );
      cells += row.length;
      onRow(row.length, cells, data.length);
      data.push(row);
    },
  });
  return data;
}

export async function assess(
  file,
  table = file.name.toLowerCase().endsWith(".csv") && file.size <= tableLimit,
) {
  if (!file.size || file.size > limit)
    throw Error("Choose a nonempty file up to 64 MiB.");
  const bytes = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hash = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  if (!table)
    return {
      ...(await inspect(file, bytes)),
      name: file.name,
      hash,
      bytes: file.size,
      score: null,
      count: null,
      columns: null,
    };
  if (file.size > tableLimit) throw Error("CSV scoring is limited to 8 MiB.");
  const [header, ...rows] = readRows(bytes, {
    row(width, cells, count) {
      if (width > 256 || cells > 1000256 || count > 100000)
        throw Error("CSV exceeds scoring limits.");
    },
  });
  checkHeader(header, rows);
  if (
    rows.length > 100000 ||
    header.length > 256 ||
    rows.length * header.length > 1000000
  )
    throw Error("Limit: 100,000 rows, 256 columns and one million cells.");
  let filled = 0,
    regular = 0;
  const seen = new Set();
  for (const row of rows) {
    if (row.length === header.length) regular++;
    for (let i = 0; i < header.length; i++) if (row[i]?.trim()) filled++;
    seen.add(JSON.stringify(row));
  }
  const count = rows.length,
    columns = header.length;
  const stats = [
    filled / (count * columns),
    seen.size / count,
    regular / count,
  ];
  return {
    name: file.name,
    hash,
    bytes: file.size,
    count,
    columns,
    missing: count * columns - filled,
    duplicates: count - seen.size,
    irregular: count - regular,
    scores: stats.map((x) => Math.round(1000 * x) / 10),
    score: Math.round((100 * stats.reduce((a, b) => a + b)) / 3),
  };
}

export const termsLimit = 800;
const termsThresholds = [0, 10, 25, 50, 100];

// Remaining UTF-16 units, matching the textarea maxlength and offer validation.
// `announce` only changes when a threshold is crossed, so screen readers
// are not read every typed character.
export function termsCount(terms) {
  const remaining = termsLimit - (typeof terms === "string" ? terms.length : 0);
  const step = termsThresholds.find((t) => remaining <= t);
  const chars = (n) => `${n} character${n === 1 ? "" : "s"}`;
  return {
    remaining,
    label:
      remaining < 0
        ? `${chars(-remaining)} over the limit`
        : `${chars(remaining)} left of ${termsLimit}`,
    announce:
      step === undefined
        ? ""
        : remaining < 0
          ? "Terms exceed the character limit."
          : step === 0
            ? "Character limit reached."
            : `${chars(step)} or fewer left.`,
  };
}

export function offer(input) {
  const {
    version,
    hash,
    title,
    contact,
    license,
    terms,
    usdCents,
    count,
    columns,
    score,
    bytes,
  } = input;
  const validText = (s, max) =>
    typeof s === "string" && s.trim() && s.length <= max;
  if (
    version !== 1 ||
    typeof hash !== "string" ||
    !/^[a-f0-9]{64}$/.test(hash) ||
    !validText(title, 100) ||
    !validText(contact, 160) ||
    !validText(terms, termsLimit) ||
    !licenses.includes(license) ||
    !Number.isSafeInteger(usdCents) ||
    usdCents < 1 ||
    usdCents > 999999999 ||
    (!(score === null && count === null && columns === null) &&
      (!Number.isInteger(score) ||
        score < 0 ||
        score > 100 ||
        bytes > tableLimit ||
        !Number.isInteger(count) ||
        count < 1 ||
        count > 100000 ||
        !Number.isInteger(columns) ||
        columns < 2 ||
        columns > 256 ||
        columns * count > 1000000)) ||
    !Number.isInteger(bytes) ||
    bytes < 1 ||
    bytes > limit
  )
    throw Error("Invalid DMT offer or price.");
  return {
    version,
    hash,
    title,
    contact,
    license,
    terms,
    usdCents,
    count,
    columns,
    score,
    bytes,
  };
}

// Presentation only: explains an unscored CSV without changing its profile.
export function unscored({ name, bytes, scores }) {
  if (scores || !name.toLowerCase().endsWith(".csv")) return "";
  return bytes > tableLimit
    ? "No quality score: this CSV is over the 8 MiB scoring limit. Its fingerprint still works for offers and delivery checks. Split the table to score it."
    : "No quality score: this CSV could not be read as a table. Its fingerprint still works. Import it on this desktop to see what to fix.";
}

const mediaFields = {
  Photo: ["width", "height"],
  Video: ["width", "height", "seconds"],
  Audio: ["seconds"],
  Text: ["lines", "characters"],
  File: [],
};
const tableFields = [
  "count",
  "columns",
  "missing",
  "duplicates",
  "irregular",
  "score",
];

// The only values the model may read. Anything not listed here stays private.
export function statistics(profile) {
  const table = Array.isArray(profile.scores);
  const type = table
    ? "Table"
    : Object.hasOwn(mediaFields, profile.type)
      ? profile.type
      : "File";
  const stats = { type };
  for (const key of ["bytes", ...(table ? tableFields : mediaFields[type])])
    if (Number.isFinite(profile[key])) stats[key] = profile[key];
  if (table) stats.scores = profile.scores.filter(Number.isFinite);
  return stats;
}

export function matches(listing, profile) {
  return ["hash", "count", "columns", "score", "bytes"].every(
    (key) => listing[key] === profile[key],
  );
}
