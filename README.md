<p align="center">
  <img src="site/assets/logo.svg" alt="DT Forge logo" width="76" height="76">
</p>

# DT Forge

**AI-assisted 3D-printing shop-floor toolset for Bambu X1C makers — local BYOK workbench, licensing-safe model manifest, read-only LAN printer link, and cited slicer knowledge base.**

**[Live Showcase](https://mdostal.github.io/dt-forge/)** · **[Tools Directory](https://tools.mdostal.com)** · **[License: MIT (code only)](LICENSE)**

![DT Forge local workbench preview (fictional workshop data)](site/assets/workbench-preview.png)

> This is the **shop-floor** repo. Model *creation and CAD/AI-3D tooling* lives in a sibling repo (`../model-forge`).

## What ships today

- **BYOK Local App Shell (`app/`)**: Zero-dependency Node HTTP workbench (`BYOK Setup`, `Manifest`, `Printer Link`, `Knowledge Base`). Stores API keys or subscription tokens safely via `portunus drop --stdin` and checks routing connectivity through `heimdall`. Supports `DT_FORGE_MOCK=1` for 100% fictional sandbox previews.
- **Printer-Agent Link (`printer/`)**: Isolated Bambu X1C LAN-mode adapter — read-only status & 4-slot AMS filament telemetry over MQTT/TLS (`:8883`) plus safe sliced-file staging over implicit FTPS (`:990`). **Built and unit-tested (14 tests), hardware verification pending.** Remote `startPrint`, `stopPrint`, and `pausePrint` explicitly throw `NotSupportedError` so a human stays in the loop.
- **Manifest & Reconciliation (`MODELS.md`, `print-log.md`, `scripts/reconcile_models.py`)**: Licensing-safe pipeline tracking (`⬜ to pull → ✅ in raws → 🎚️ sliced → 🖨️ printed`) with monotonic forward-only disk reconciliation (`7 pytest tests`).
- **Knowledge Base (`knowledge-base/`)**: Structured YAML catalog (`entries.yaml`) of adjacent slicer forks and overhang-printing algorithms (seeded with **WaveOverhangs**) with verified upstream citations.

## Install & Quickstart

Requires **Node 20+** (app shell and printer adapter) and **Python 3.11+** (manifest reconciliation).

```bash
git clone https://github.com/mdostal/dt-forge.git
cd dt-forge

# 1. Start the local BYOK workbench in safe mock/demo mode (no real printer or vault touched)
cd app
DT_FORGE_MOCK=1 npm start
# Open http://localhost:4173

# 2. Check MODELS.md status against local raws/, sliced/, and print-log.md
cd ..
python3 scripts/reconcile_models.py          # dry run
python3 scripts/reconcile_models.py --apply  # promote statuses forward only

# 3. Run all test suites
(cd app && npm test)
(cd printer && npm test)
pytest -v
```

For real printer LAN credentials (when verifying against a Bambu X1C on your LAN), store `dt-forge-printer-host`, `dt-forge-printer-serial`, and `dt-forge-printer-access-code` in Portunus (`portunus drop <name> <name> --project dt-forge --backend local --stdin`) — never in repo files.

## Layout

```text
app/             # zero-dependency local BYOK & shop-floor web shell
printer/         # Bambu X1C LAN-mode adapter (MQTT :8883 read-only + FTPS :990 stage)
site/            # GitHub Pages showcase (published from main -> site/)
scripts/         # reconcile_models.py — forward-only manifest reconciler
knowledge-base/  # entries.yaml — cited catalog of slicer forks & algorithms
raws/            # downloaded model files (STL / .3mf) — git-ignored
sliced/          # Bambu Studio output (.gcode.3mf) — git-ignored
plate-profiles/  # exported slicer profiles per plate/material
MODELS.md        # manifest of record: source, creator, license, status
print-log.md     # print run history, plate notes, and results
```

## Why `raws/` and `sliced/` are git-ignored

Most MakerWorld, Printables, and Thingiverse models are **personal-print-only**. Committing `.stl` or `.3mf` binaries into a public git repo is redistribution, which those licenses forbid.

DT Forge tracks the **structure and the manifest**, not personal-license binaries. Downloaded models stay local in `raws/` and `sliced/`, while self-modeled (CC BY-NC-SA 4.0) or commercially cleared parts belong in `owned/`.

## The shop-floor flow

1. Pull a model and drop it into the right `raws/` subfolder.
2. Log it in `MODELS.md` (source, creator, license, status).
3. Slice in Bambu Studio (textured PEI plate, AMS colors) and save `.gcode.3mf` to `sliced/`.
4. Stage over LAN (or copy to the SD card) and tap **Start** physically on the X1C after checking the plate.
5. Record settings and results in `print-log.md`, then run `python3 scripts/reconcile_models.py --apply`.

## License

- **Code and docs** (`app/`, `printer/`, `scripts/`, `tests/`, `knowledge-base/`, `site/`): [MIT](LICENSE), `Copyright (c) 2026 Mathew Dostal`.
- **Third-party models** in `raws/` and `sliced/` keep their original license, creator and source. They are not covered by the MIT license and are never relicensed here. See [`raws/LICENSE.md`](raws/LICENSE.md), [`sliced/LICENSE.md`](sliced/LICENSE.md) and `MODELS.md`.
- **Models we designed** are not MIT. They are CC BY-NC-SA 4.0, with commercial use by agreement. They are made in `mdostal/model-forge`, and any copy under `owned/` carries its own `LICENSE.md`.
