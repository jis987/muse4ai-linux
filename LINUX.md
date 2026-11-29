# Muse4AI — Linux port

This repository is a Linux port of
[andrew-babo/muse4ai](https://github.com/andrew-babo/muse4ai)
(v2.0.0-beta.35, MIT). Original work © 2026 Andrew Babo; see `LICENSE`.
Upstream is a Windows-only Electron app — this fork makes the same app
buildable and runnable on Linux, with a headless server mode for machines
with no display.

## What changed vs upstream

| Area | Change |
| --- | --- |
| Headless mode | `--headless` / `MUSE4AI_HEADLESS=1` — skips the window, tray and probe window, enables the agent API on loopback, and quits cleanly on SIGINT/SIGTERM. No Muse login happens in this mode. (`desktop/src/main/main.ts`) |
| Updater | Automatic update checks are a no-op off Windows, and are not scheduled on Linux. Updates on Linux are re-clone/rebuild. (`desktop/src/main/updater.ts`, `main.ts`) |
| Packaging | `npm run package:linux` builds a Linux x64 tarball via `@electron/packager` — no `.ico`, no `win32metadata`, no Inno Setup. (`desktop/scripts/package-linux.mjs`) |
| Paths | Data follows Electron's XDG paths on Linux: `~/.config/MuseStudio` (store, vault, logs), `~/.local/share/MuseStudio` (profiles, thumbs), `~/Pictures/Muse4AI` (library). `MUSE4AI_DATA=<dir>` overrides the data root, also in headless mode. |
| Already upstream | Linux binaries for `cloudflared` and Caddy already exist with pinned SHA-256; Windows-only tray/toast/registry/attrib code is already platform-guarded. |

## Quickstart (Linux)

Needs **Node.js 22+** and a display for the GUI (or none at all for headless).

```bash
git clone https://github.com/jis987/muse4ai-linux.git
cd muse4ai-linux/desktop
npm ci
npm run build

# GUI (needs X11 or Wayland)
npm start

# Headless server only — agent API on http://127.0.0.1:47821
MUSE4AI_DATA=~/.muse4ai-linux npm run start:headless
# or: ./release/pkg/Muse4AI-linux-x64/Muse4AI --headless --no-sandbox
```

`--no-sandbox` is there because Electron refuses to start as root with the
Chromium sandbox on; if you run as a normal user you can drop it. The app
also appends `headless` / `disable-gpu` / `no-sandbox` itself for its child
processes.

Check it is up:

```bash
curl http://127.0.0.1:47821/v1/health        # no auth; {"ok":true,...}
curl http://127.0.0.1:47821/v1/openapi.json  # no auth; the full API contract
curl http://127.0.0.1:47821/v1/status        # needs an API key (401 without one)
```

Create an API key in the GUI under **Settings → API & agent** (or, headless
first run: start the GUI once, create a `msk_…` key, then switch to headless).
Then:

```bash
curl -X POST http://127.0.0.1:47821/v1/jobs \
  -H "Authorization: Bearer msk_…" \
  -H "Content-Type: application/json" \
  -d '{"kind":"video","prompt":"a coffee cup on an oak desk, warm morning light"}'
```

Package a release tarball:

```bash
npm run package:linux   # → desktop/release/Muse4AI-2.0.0-beta.35-linux-x64.tar.gz
```

## Honest limits

- **Generating images/video still needs a signed-in Muse session.**
  Headless mode serves the API, but a job only runs once an account is
  signed in — that sign-in happens in the GUI (or via the account's stored
  profile), and was not attempted or tested here.
- **Terms-of-service risk.** Upstream's own README warns the app may not
  comply with Meta's terms of use: automating a Muse session can get the
  account throttled or suspended. Do not use your main Muse account with it.
- **No auto-update on Linux.** Re-clone and rebuild to update; the Windows
  installer and in-app updater are not part of this port.
- **No tagged releases yet**, same as upstream (beta).

## Tests

```bash
cd desktop
npm run typecheck   # tsc --noEmit
npm test            # vitest (848 tests upstream)
```

See `TEST-LOG.md` for the headless live-test run recorded on this machine.
