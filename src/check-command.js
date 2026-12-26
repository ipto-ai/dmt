import { createHash } from "node:crypto";
import { readFile, stat, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { parseArgs } from "node:util";
import { check, readTable } from "./check.js";

const sizeLimit = 512 * 1024 * 1024; // Node can't hold a longer string.
const shown = 25;
const help = `Usage: dmt check <file.csv> [options]

Finds problems in a dataset. Runs on your computer and uploads nothing.

  --label <column>   The column a model should predict. Adds checks for
                     contradicting and rare answers.
  --test <file.csv>  A test set. Checks that it shares no rows with <file.csv>.
  --output <file>    Also save the report as Markdown. Never overwrites.
  --json             Print the report as JSON.
  --fail-on <level>  Exit with 1 on "fix" findings, or on "check" findings too.
  --help             Show this help.

Reports include column names and counts, never the contents of your cells.
Exit codes: 0 finished, 1 --fail-on matched, 2 could not check the file.`;

// Column and file names come from the data: keep them from driving the terminal
// or turning into Markdown, HTML or @mentions in a report.
const plain = (text) => {
  const clean = text.replace(/\p{C}+|\s+/gu, " ").trim();
  const letters = [...clean];
  return letters.length > 60 ? `${letters.slice(0, 59).join("")}…` : clean;
};
const markdown = (text) =>
  plain(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/@/g, "&#64;")
    .replace(/[\\`*_{}[\]()#|!~:]/g, "\\$&");
const sentence = ({ column, title }, name) =>
  column === undefined ? title : `“${name(column)}” ${title}`;
const size = (report) =>
  `${report.rows.toLocaleString("en-US")} ${report.rows === 1 ? "row" : "rows"}, ${report.columns.toLocaleString("en-US")} columns`;
const levels = { fix: "Fix first", check: "Worth checking" };
const none = "None of dmt's checks found a problem.";
const limits =
  "dmt can't tell whether values are true, who owns the data, or whether it suits your model.";

function toText(report) {
  const lines = [`${plain(report.name)}: ${size(report)}`];
  let hidden = 0;
  for (const [level, title] of Object.entries(levels)) {
    const found = report.findings.filter((x) => x.level === level);
    if (!found.length) continue;
    lines.push("", `${title} (${found.length})`);
    for (const finding of found.slice(0, shown))
      lines.push(`  - ${sentence(finding, plain)}`, `    ${finding.why}`);
    hidden += Math.max(0, found.length - shown);
  }
  if (hidden) lines.push("", `${hidden} more: use --json to see all of them.`);
  if (!report.findings.length) lines.push("", none);
  lines.push("", limits, "Nothing was uploaded.");
  return lines.join("\n");
}

function toMarkdown(report) {
  const lines = [`# dmt check: ${markdown(report.name)}`, "", size(report)];
  for (const [level, title] of Object.entries(levels)) {
    const found = report.findings.filter((x) => x.level === level);
    if (!found.length) continue;
    lines.push("", `## ${title}`, "");
    for (const finding of found)
      lines.push(`- **${sentence(finding, markdown)}.** ${finding.why}`);
  }
  if (!report.findings.length) lines.push("", none);
  lines.push(
    "",
    limits,
    "",
    `File fingerprint (SHA-256): \`${report.hash}\``,
    "",
    "Checked with [dmt](https://github.com/ipto-ai/dmt), free and open source, by [IPTO](https://www.ipto.ai).",
    "",
  );
  return lines.join("\n");
}

async function load(path) {
  const name = basename(path);
  const say = (reason) => Error(`${plain(name)}: ${reason}`);
  let bytes;
  try {
    const info = await stat(path);
    if (!info.isFile()) throw say("choose a file, not a folder.");
    if (info.size > sizeLimit) throw say("files over 512 MiB don't work yet.");
    bytes = await readFile(path);
  } catch (error) {
    if (!error.code) throw error;
    throw say(
      error.code === "ENOENT" ? "file not found." : "could not read this file.",
    );
  }
  try {
    return { name, bytes, table: readTable(bytes) };
  } catch (error) {
    throw say(error.message);
  }
}

export async function run(
  args,
  { out = console.log, err = console.error } = {},
) {
  try {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        label: { type: "string" },
        test: { type: "string" },
        output: { type: "string" },
        json: { type: "boolean" },
        "fail-on": { type: "string" },
        help: { type: "boolean", short: "h" },
      },
    });
    if (values.help) {
      out(help);
      return 0;
    }
    const failOn = values["fail-on"];
    if (positionals.length !== 1)
      throw Error("Name one CSV file. See dmt check --help.");
    if (failOn !== undefined && !Object.hasOwn(levels, failOn))
      throw Error('--fail-on takes "fix" or "check".');

    const { name, bytes, table } = await load(positionals[0]);
    const label = values.label?.trim();
    if (label !== undefined && !table.names.includes(label))
      throw Error(
        `No column is called “${plain(label)}”. This file has: ${table.names.slice(0, 20).map(plain).join(", ")}${table.names.length > 20 ? "…" : ""}`,
      );
    const test = values.test && (await load(values.test)).table;
    const report = {
      version: 1,
      name,
      hash: createHash("sha256").update(bytes).digest("hex"),
      ...check(table, { label, test }),
    };

    if (values.output)
      try {
        await writeFile(values.output, toMarkdown(report), { flag: "wx" });
      } catch (error) {
        throw Error(
          error.code === "EEXIST"
            ? `${plain(values.output)} already exists. Choose another name.`
            : `Could not save ${plain(values.output)}.`,
        );
      }
    out(values.json ? JSON.stringify(report, null, 2) : toText(report));
    return report.findings.some(
      ({ level }) => level === failOn || failOn === "check",
    )
      ? 1
      : 0;
  } catch (error) {
    err(error.message);
    return 2;
  }
}
