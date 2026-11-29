# TEST-LOG — Linux port, headless live test

Run: 2026-11-29 on the build VM (Linux x86_64, Node v24.22.1, npm 10.9.4).
Base: upstream `andrew-babo/muse4ai` commit `c661f83`, v2.0.0-beta.35.
No Muse login was attempted; no credentials were entered.

## Quality gates (in `desktop/`)

| Gate | Result |
| --- | --- |
| `npm ci` | ✅ `added 203 packages` — see note below |
| `npm run build` | ✅ exit 0 — `dist/main/main.cjs` 1.9 MB, renderer built in ~1.3 s |
| `npm run typecheck` | ✅ exit 0, no errors |
| `npm test` (vitest) | ⚠️ 847 passed, 3 skipped, **1 failed** — see below |
| `npm run package:linux` | ✅ exit 0 — `Muse4AI-2.0.0-beta.35-linux-x64.tar.gz`, 134,503,341 bytes, SHA-256 `A62386F3182526AAB7322F211F3C16A858AF95CF7C84C8BD78520D1127CC73DC` |

## `npm ci` note (environment, not code)

`npm ci` fails on the `/home/hatch` volume with
`EPERM: chown '…/node_modules/@electron/windows-sign/bin/electron-windows-sign.mjs.…'`
— the sandbox filesystem refuses the ownership change npm tries during
extraction. The same `npm ci` succeeds on a tmpfs mount (`/run`), and the
Electron binary was fetched from the local cache (`~/.cache/electron`,
`electron-v45.2.1-linux-x64.zip`, 119 MB). Gates above were run from the
tmpfs copy of this exact tree (verified identical with `diff -r`).

## The 1 failing test (pre-existing, environmental)

`test/api-server.test.ts` — `AC-API-02: enabled in 'this machine' mode →
bound to 127.0.0.1 only`: connecting to the VM's non-loopback IPv4
(`198.19.0.2`) unexpectedly succeeds. Reproduced on **pristine upstream**
with the port stashed (`git stash` → same failure), so it is a quirk of this
VM's networking, not a regression from the Linux port. No tests were
weakened or skipped to pass.

## Live headless test

```bash
MUSE4AI_DATA=/run/m4linux/data MUSE4AI_HEADLESS=1 \
  ./node_modules/.bin/electron . --headless --no-sandbox
```

App log (`roaming/logs/app-20261129.log`):

```json
{"msg":"start","data":{"version":"2.0.0-beta.35","electron":"45.2.1","test":false}}
{"msg":"headless mode: API enabled on loopback","data":{"port":47821}}
{"msg":"listening","data":{"host":"127.0.0.1","port":47821}}
{"msg":"quit","data":{"inFlight":0}}
{"msg":"exit","data":{"exitCode":0,"viaQuit":true}}
```

| Endpoint | Result |
| --- | --- |
| `GET /v1/health` | **200** — `{"ok":true,"service":"muse4ai","instance":"7fe72d3ba271c1db3a72f91b"}` |
| `GET /v1/openapi.json` | **200** — 30,980 bytes, OpenAPI 3.1.0, `Muse4AI agent API` v2.0.0-beta.35 |
| `GET /v1/status` (no key) | **401** `invalid_api_key` — expected; status needs an API key |
| Shutdown (SIGTERM) | Clean exit 0, port closed afterwards |

Data dir created under the `MUSE4AI_DATA` root:
`roaming/{data/muse.sqlite, vault.json, versions.json, backups/, logs/}`,
`local/{profiles/, updates/}`. No window, tray or probe window was created;
the only console noise was harmless D-Bus errors (no system bus in the VM)
and a `safeStorage.isEncryptionAvailable` deprecation warning from Electron.

## Not tested

Actual image/video generation — it needs a signed-in Muse session, which was
not attempted here. The GUI path on Linux (`npm start` under X11/Wayland)
was also not exercised on this headless VM.
