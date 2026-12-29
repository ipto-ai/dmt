// Keep builds standalone, including the registry-packaged CLI. Refresh
// vendored modules from this directory only after reviewing SDK changes.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const root = import.meta.dirname;
for (const [dir, adapter] of [
  ["../../../RL-studio/src-tauri/src", "desktop"],
  ["../../../RL-studio/src", "cli"],
  ["../../../dmt-cli/src", "cli"],
  ["../../../ipto-cli/src", "cli"],
  ["../../../ipto-sdk/src", null],
  ["../../../ipto-network/src", "cli"],
]) {
  for (const name of ["network.rs", `network_${adapter}.rs`]) {
    if (!adapter && name !== "network.rs") continue;
    if (dir.includes("ipto-network/src") && name === "network.rs") continue;
    if (dir.includes("RL-studio/src-tauri") && name === "network.rs") continue;
    const source = readFileSync(resolve(root, name), "utf8").replaceAll("\r\n", "\n");
    const file = resolve(root, dir, name);
    if (process.argv.includes("--write")) writeFileSync(file, source);
    else if (readFileSync(file, "utf8").replaceAll("\r\n", "\n") !== source)
      throw Error(`Network SDK differs: ${file}`);
  }
}
