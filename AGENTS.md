# AGENTS.md

Static vanilla-JS site (`mipclocorre`) that estimates game FPS from detected GPU + chosen CPU/RAM. No package manager, build step, tests, lint, or git repo. All runtime files live in `public/`, which is the deploy root.

## Run / verify

- Open `public/index.html` directly in a browser (it is intentionally `file://`-compatible) or serve `public/` with any static server. No install needed.
- There is no test suite. Verify changes by loading the page, checking the console, and exercising the search/brand filters, the game grid, and the "Simulador de Mejoras" modal (apply/reset CPU+GPU+RAM).
- All DOM IDs referenced in `public/js/main.js` (`els` map) must exist in `public/index.html`.

## Script loading contract

Classic global scripts, **no ES modules / `import` / `export`**. Load order in `public/index.html` matters:

1. `js/config.js` → global `APP_CONFIG`
2. `intel_processors.js` → global `INTEL_PROCESSORS`
3. `amd_processors.js` → global `AMD_PROCESSORS`
4. `js/main.js` → IIFE reading the globals above

If you add a data file or script, keep this global/classic-script style and add the `<script>` tag in the right position.

## Where things live

- `public/js/config.js` — single source of tuning data: `GPU_DB`, `GAMES`, `RANKS`, `INDEX_REFERENCE_SCORE`, `RAM_MULT`, `RES_1440P_FACTOR`, `REFERENCE_GPU_SCORE`.
- `public/js/main.js` — all logic: GPU detection, brand (Intel/AMD) + CPU select, combined search (games and CPUs), FPS calc, grid rendering, modal simulator with draft CPU/GPU/RAM + apply/reset, performance index + tier and bottleneck calc.
- `public/intel_processors.js` / `public/amd_processors.js` — `{ name, score, family }` lists; brand comes from which file an entry is in. `DEFAULT_CPU` in `main.js` picks the initial CPU per brand.
- `public/images/covers/<game.id>.jpg` by default, `.svg` when the game entry has `custom: true`. Missing covers fall back to an inline placeholder via `onerror`. Unused cover files may remain from older game lists.
- `public/style.css` — dark launcher theme (pill topbar, emerald accents) with CSS variables at top.

## Gotchas

- **GPU matching is first-substring-wins in `GPU_DB` order** (`main.js` `matchGpu`). Keep more specific keywords before generic ones (e.g. `4070 ti super` before `4070`). Matching runs against the raw WebGL renderer string; the DB name is used for display.
- **1440p FPS is per game**: `calcFps` reads `game.res1440` (a multiplier relative to 1080p, e.g. 0.66 for Cyberpunk, 0.84 for Apex) and falls back to the global `RES_1440P_FACTOR` (0.66) only if a game omits `res1440`. `steamId` is still unused by JS.
- FPS formula in `calcFps`: `fps1080 * clamp(gpuScore/100, 0.3, 3.0) * clamp(0.65 + cpuScore/900, 0.6, 1.5) * RAM_MULT[ram]`; 1440p multiplies by `res1440`; results floored at 5. No CPU selected defaults to score 50.
- `RAM_MULT` keys: `8`, `16`, `32`, `64`; the HTML selects must list the same values.
- Performance index = `clamp(round((gpuScore + cpuScore + RAM_MULT[ram] * 40) / INDEX_REFERENCE_SCORE * 100), 1, 100)`, mapped to professional tiers in `RANKS` (Gama alta ≥90, Gama media-alta ≥72, Gama media ≥52, Gama de entrada ≥32, Uso básico). It is shown in the topbar chip (`Índice: 77/100 · Gama media-alta`) and in the modal. Bottleneck heuristic compares GPU vs CPU scores (used only in the modal).
- Modal "Aplicar CPU/RAM" updates CPU (and switches brand if needed) and RAM only — a simulated GPU is intentionally not saved; "Restablecer" resets the draft to the current configuration.
- Adding a game requires only a `GAMES` entry with unique `id`; the `id` is also the cover filename and modal lookup key.
- UI text and comments are in Spanish; code is deliberately ES5-style (`var`, IIFEs, string concatenation) — match it to preserve `file://` compatibility.
- No existing CI, config, or other instruction files to defer to.
