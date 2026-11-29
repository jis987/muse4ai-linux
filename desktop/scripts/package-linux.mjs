// Builds the Linux release tarball: packaged Electron app + README + SHA256SUMS.txt.
// Usage: node scripts/package-linux.mjs   (run `npm run build` first)
// Linux port of package-win.mjs: no .ico / win32metadata / Inno Setup / PowerShell —
// the tarball is extracted and run directly (`./Muse4AI --headless` for server mode).
import { packager } from "@electron/packager";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const version = pkg.version;
const out = path.join(root, "release");
const stage = path.join(out, "stage");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });

for (const f of ["dist/main/main.cjs", "dist/main/preload.cjs", "dist/renderer/index.html", "dist/renderer/probe.html"]) {
  if (!fs.existsSync(path.join(root, f))) throw new Error(`Missing ${f} — run npm run build first`);
}

const keep = [/^\/package\.json$/, /^\/dist(\/|$)/, /^\/resources(\/|$)/, /^\/LICENSES(\/|$)/];
const [appDir] = await packager({
  dir: root,
  name: "Muse4AI",
  executableName: "Muse4AI",
  platform: "linux",
  arch: "x64",
  out: path.join(out, "pkg"),
  overwrite: true,
  asar: true,
  prune: false,
  appVersion: version,
  appCopyright: "© 2026 Andrew Babo",
  icon: path.join(root, "resources", "icon.png"),
  extraResource: ["resources/icon.png", "resources/tray.png", "LICENSES/muse2api.txt", "LICENSES/VibesAI-api.txt"].map((p) => path.join(root, p)),
  ignore: (p) => p !== "" && !keep.some((re) => re.test(p.replaceAll("\\", "/"))) && !/^\/(dist|resources|LICENSES)$/.test(p),
});

// Payload tarball of the packaged app folder contents.
const payload = path.join(stage, "app.tar.gz");
execFileSync("tar", ["-czf", payload, "-C", path.dirname(appDir), path.basename(appDir)]);
fs.writeFileSync(path.join(stage, "version.txt"), `${version}\n`);
fs.writeFileSync(
  path.join(stage, "README-linux.txt"),
  [
    "Muse4AI — Linux port",
    "",
    "Extract this tarball and run:",
    "  ./Muse4AI                  # GUI (needs a display / X11 or Wayland)",
    "  ./Muse4AI --headless       # server only: agent API on http://127.0.0.1:47821",
    "",
    "Data lives in ~/.config/MuseStudio (XDG), library in ~/Pictures/Muse4AI.",
    "See LINUX.md in the repository for the full quickstart.",
    "",
  ].join("\n"),
);
const sha = (f) => createHash("sha256").update(fs.readFileSync(path.join(stage, f))).digest("hex").toUpperCase();
const sums = ["app.tar.gz", "version.txt", "README-linux.txt"].map((f) => `${sha(f)}  ${f}`).join("\n") + "\n";
fs.writeFileSync(path.join(stage, "SHA256SUMS.txt"), sums);

const tarName = `Muse4AI-${version}-linux-x64.tar.gz`;
execFileSync("tar", ["-czf", path.join(out, tarName), "-C", stage, "."]);
const tarSha = createHash("sha256").update(fs.readFileSync(path.join(out, tarName))).digest("hex").toUpperCase();
fs.writeFileSync(path.join(out, `${tarName}.sha256.txt`), `${tarSha}  ${tarName}\n`);
console.log(JSON.stringify({ tar: path.join(out, tarName), sha256: tarSha, bytes: fs.statSync(path.join(out, tarName)).size, appDir }, null, 2));
