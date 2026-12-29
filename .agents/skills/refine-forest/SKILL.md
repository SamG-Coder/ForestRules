---
name: refine-forest
description: Inspect and refine procedural forests using a measured camera grid, fresh photorealistic ImageGen studies, texture heatmaps, geometry and vegetation checks, and matched before and after views. Use for iterative scene work or diagnosing visible repetition in a navigable 3D environment.
---

# Refine a forest

Work in the user's scene repository. Find its renderer, evidence directory, project instructions, baseline and current accepted revision. Use existing commands where available. The skill contains no scene, camera list or species assumptions. Leave UI and controls alone unless requested. Keep the implementation and all measurements in the host.

- For a new site, [research it](references/workflows/research-location.md) and [lock a simple baseline](references/workflows/generate-baseline.md). For an existing one, verify the seed and most recent accepted version before making changes.
- [Capture](references/workflows/capture-tiles.md) the grid and [analyse](references/workflows/analyse-environment.md) coordinate-level evidence. A user's screenshot may guide the investigation. Reproduce the failure independently. For tiled texture complaints, use the albedo recurrence map and UV measurements. Model counts answer a different question.
- Select an unused tile from measured weaknesses. [Generate a new photographic reference](references/workflows/generate-reference.md) every round using the latest locked render and permitted local photographs. Use a different camera and a new ImageGen request. Preserve the lens, terrain and anchor objects. Never substitute a generated image for a 3D view or for evidence of a site.
- [Plan and implement](references/workflows/improve-environment.md) a shared procedural rule. [Validate](references/workflows/validate-scene.md) the same camera, reverse angle, neighbours, previous regressions, full grid and frame cost. Keep both failures and successes. State what could not be measured.
- Repeat from the accepted revision with a fresh station until the agreed budget, an unresolved hard failure or two attempts without a measured gain. Preserve technical stage snapshots. Follow the [motion workflow](references/workflows/produce-video.md) if a video was requested.

When the project lacks an adapter, identify the smallest missing input. Establish its real world units, camera projection, capture buffers and exclusions before applying a metric. Use project-supplied data only. Record unsupported checks as unmeasured. Report changed files, the measured result and the remaining limitation.
