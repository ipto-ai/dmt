import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
const app = JSON.parse(readFileSync("package.json"));
const release = JSON.parse(readFileSync(0));
const base = `https://github.com/ipto-ai/dmt/releases/download/v${app.version}/`;
if (release.draft || release.tag_name !== `v${app.version}`) throw Error("Wrong release");
const assets = {};
for (const [target, ext] of Object.entries({
  "windows-x64": "exe", "windows-x64-msi": "msi",
  "linux-x64": "AppImage", "linux-x64-deb": "deb",
  "macos-arm64": "dmg", "macos-x64": "dmg",
})) {
  const prefix = target.split("-").slice(0, 2).join("-");
  const asset = release.assets.find(a =>
    a.name.startsWith(`${prefix}-dmt_`) && a.name.endsWith(`.${ext}`));
  if (!asset || !/^[\w.-]+$/.test(asset.name) ||
      !/^sha256:[a-f0-9]{64}$/.test(asset.digest) ||
      asset.browser_download_url !== base + asset.name) throw Error(`Invalid ${target}`);
  const { name, browser_download_url, digest } = asset;
  assets[target] = { name, browser_download_url, digest };
}
const json = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
json("packages/dmt/assets.json", assets);
for (const file of ["profile.js", "check.js"])
  copyFileSync(`src/${file}`, `packages/dmt-profile/${file}`);
// `dmt check` ships with its own copy: npx installs one archive, not two.
for (const file of ["profile.js", "check.js", "check-command.js"])
  copyFileSync(`src/${file}`, `packages/dmt/${file}`);
for (const name of ["dmt", "dmt-profile"]) {
  const dir = `packages/${name}`;
  copyFileSync("LICENSE", `${dir}/LICENSE`);
  json(`${dir}/package.json`, {
    name: `@ipto-ai/${name}`, version: app.version, license: "MIT", type: "module",
    engines: { node: ">=22" },
    repository: { type: "git", url: "git+https://github.com/ipto-ai/dmt.git", directory: dir },
    publishConfig: { registry: "https://npm.pkg.github.com" },
    ...(name === "dmt" ? {
      description: "Check a dataset for problems on your own computer, or download the IPTO DMT desktop app",
      files: ["cli.js", "assets.json", "profile.js", "check.js", "check-command.js"],
      bin: { dmt: "cli.js" },
      dependencies: { papaparse: app.dependencies.papaparse },
    } : {
      description: "Local file profiling and offer verification for IPTO DMT",
      files: ["profile.js", "check.js"],
      exports: { ".": "./profile.js", "./check": "./check.js" },
      dependencies: { papaparse: app.dependencies.papaparse },
    }),
  });
}
