# ForestRules

One shared instruction file governs this repository. [The refine-forest skill](.agents/skills/refine-forest/SKILL.md) is the portable workflow used inside a host project. In a project using a different coding agent, read that Markdown file directly. Apply the project's own conventions and agreed scope.

## Repository boundary

Keep only the skill, prompts, schemas, measurement code, generic Three.js helpers, documentation, licence notices and tests here. The host project owns its seed, bounds, camera coordinates, assets, species, recipes, scene graph, shaders, lighting rig, app, benchmarks, photographs, generated studies, maps, reports and videos. Leave all outputs in that project or a private scratch directory. Never vendor a forest to test an algorithm. Use small mathematical controls and compare with an external project when necessary.

Preserve names the user supplies. Do not add alternative names or subtitles. Leave UI and controls unchanged unless requested. Prioritise photographic realism, in-world geometry, material quality and real-time frame cost. Use inspection evidence to find failures independently. A supplied screenshot is a clue, never the survey or proof.

## In a host project

**Capture → analyse → plan → modify → rebuild → validate → compare → repeat.**

1. [Research the place](.agents/skills/refine-forest/references/workflows/research-location.md). Separate verified observations, plausible assumptions and unknowns. [Lock the baseline](.agents/skills/refine-forest/references/workflows/generate-baseline.md) with a seed, version and explicit camera convention. Keep it reproducible.
2. [Survey the grid](.agents/skills/refine-forest/references/workflows/capture-tiles.md) from the latest accepted version. [Read the failures](.agents/skills/refine-forest/references/workflows/analyse-environment.md) across several sectors. Rank UV recurrence and actual albedo matches separately from repeated models. Record units, masks and exact coordinates.
3. Select a **previously unused tile and a fresh perspective** for each new round. [Request a new photographic ImageGen study](.agents/skills/refine-forest/references/workflows/generate-reference.md) from that camera and permitted photographs. Check visible anchors, scale, occlusion and perspective. Keep old images only as regression controls. Do not draw generated views into the world.
4. [Plan and change one shared rule](.agents/skills/refine-forest/references/workflows/improve-environment.md). Preserve a rollback point. [Rebuild and validate](.agents/skills/refine-forest/references/workflows/validate-scene.md) the same cameras, reverse angle, neighbours, previous controls, full grid and frame cost. Record the result even on failure.
5. Promote only a checked candidate. Pick another weak area and repeat from the accepted version within the agreed time and attempt budget. Stop on a hard regression that cannot be resolved, two attempts without measurable gain, or exhaustion of fresh stations. Never count a repeated image or a successful build as an improvement.
6. Keep stage snapshots for a [technical video](.agents/skills/refine-forest/references/workflows/produce-video.md) when requested. Check real motion in every moving segment as well as presentation times. Hold back a stuttering export. Keep publication separate from local work.

## Changing the tool

Add a failing control and a clean control. Keep units, measurement masks and thresholds explicit. If a protocol changes, remeasure both sides in the host. Run `npm ci`, `npm test`, `npm run validate` and `npm run build`. Inspect the packed file list. Confirm the installed skill works in a clean directory without changing any existing instructions. Release the shared code once. Consumers pin the release and maintain their own adapters.
