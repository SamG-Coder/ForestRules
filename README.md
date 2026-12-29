# ForestRules

**An agent skill and analysis toolkit for improving procedural forests.** Pick the next camera from measured weaknesses, change a rule in the generator, and check the same view and its neighbours. The workflow works across sites, seeds and renderers.

[Install the skill](#install-the-skill) · [Agent instructions](AGENTS.md) · [Adapter guide](docs/adapter.md) · [EnglandRPG measurement tests](docs/englandrpg.md) · [MIT](LICENSE)

## Install the skill

Use Node.js 22.12 or newer. From a terminal beside an existing scene project, run the following commands. Replace `my-project` with that project's directory.

```sh
git clone https://github.com/SamG-Coder/ForestRules.git
cd ForestRules
npm run skill -- ../my-project
```

This installs [refine-forest](.agents/skills/refine-forest/SKILL.md), its prompts, workflows and schemas in `.agents/skills/refine-forest` inside your project. It preserves your existing `AGENTS.md`. A second identical install is safe. If you edited the installed skill, the installer stops before overwriting it.

For Claude Code use `npm run skill -- ../my-project --host=claude`. Other agents can read `SKILL.md` and follow its relative links. The skill itself needs no model credentials or global setup. ImageGen requires access through your chosen agent. The [photographic fallback](.agents/skills/refine-forest/references/workflows/generate-reference.md) records when generation is unavailable.

## Try a measured round

Open a fresh Codex session in **your project** and ask for a specific investigation.

> Use $refine-forest. Inspect the accepted scene for repeating ground textures. Rank the whole grid and choose a previously unused tile. Capture it and generate a new realistic photographic study using that view and licensed photographs. Change one material rule. Check the same camera, reverse angle, neighbours and full grid. Report the measured difference and frame cost. Continue from a new perspective if the budget allows. Leave UI and controls unchanged.

A host project supplies the world, camera conventions and permitted references. If an input is missing, the agent identifies it or builds an adapter in the host. A generated study is labelled and kept separate from real photography and 3D captures.

## What the tools measure

| Question | Inputs | Output |
|---|---|---|
| Does a texture visibly repeat? | Indexed UV charts, blend weights, world-to-UV function, orthographic blended albedo | Heatmaps of correlation above a control offset, period, copies and stretch |
| Where is cover missing? | Occupancy footprints and intentional open areas | Exact Euclidean distances and ranked unmasked coordinates |
| Is a bank too steep or folded? | Indexed terrain in world metres | Face slopes and normal changes at shared edges |
| Which trees look alike? | Camera stations, model IDs and visible pixel counts | Projected candidates and separately measured visible pairs |
| Did lighting or camera settings change? | Matching capture manifests and registered RGB passes | Rejected mismatched pairs, luminance, contact and roughness measurements |
| Did motion stall? | Render counters and encoded frames | Frame timing, held transitions and sudden jumps |

### Use the code directly

The installer above adds agent guidance. For code imports, install the [release package](https://github.com/SamG-Coder/ForestRules/releases/tag/v1.0.0) in the host project.

```sh
npm install --save-dev https://github.com/SamG-Coder/ForestRules/releases/download/v1.0.0/forest-rules-1.0.0.tgz
npx forest-rules inspect ./adapter.mjs --out=./inspection-01
npx forest-rules scout ./inspection-01/report.json --metric=texture --count=4
```

Use a trusted [adapter](docs/adapter.md) that reads your own data. Output contains a ranked JSON report, coordinates in CSV and lossless SVG heatmaps. Choose a fresh output directory each time. Pass prior tiles with `--used` to the scout. No browser, hosted scene or renderer is bundled. Optional video checks require FFmpeg and ffprobe.

## Repository map

| Path | Purpose |
|---|---|
| [AGENTS.md](AGENTS.md) | Single shared rules file |
| [Portable skill](.agents/skills/refine-forest) | Workflows, review prompts, schemas and invocation metadata |
| [Capture](tools/capture) and [Three.js](tools/three) | Configurable grids, controls and mesh conversion |
| [Diagnostics](tools/diagnostics), [texture tests](tools/lib), [reports](tools/reporting) | Measurement kernels, recurrence and maps |
| [Comparisons](tools/comparison), [rounds](tools/rounds) and [video](tools/video) | Evidence integrity and motion checks |

## Separate working example

[DemoForest1](https://github.com/SamG-Coder/DemoForest1) is an independent consumer. Its repository owns the renderer, scene, recipes, references, measurements and film. [Walk through the example](https://samg-coder.github.io/DemoForest1/).

## Verify a checkout

```sh
npm ci
npm test
npm run validate
npm run build
```

Tests use mathematical controls and the [EnglandRPG parity fixture](tests/fixtures/englandrpg.json). CI checks the repository and npm file lists for accidental scene data. Original code is [MIT licensed](LICENSE). [EnglandRPG attribution](licenses/EnglandRPG.txt) applies to the ported measurements.
