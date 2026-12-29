# Translate measurements into observations

Read the [tile records](../schemas/tile-report.schema.json), contact sheets, maps and ranked coordinates. Inspect the underlying samples or pixels before changing a rule.

- [Terrain](../prompts/terrain-review.md) uses face slopes, shared-edge folds, seams and support. Trace accidental gaps to the generating geometry. A steep face can be correct. Check boundaries from both sides.
- [Vegetation](../prompts/vegetation-review.md) uses projected coverage, distance, species, age, clustering, canopy, rotation and visible mesh identity. Compare raw and ecologically exempted holes. Check branches, root contacts, foliage scale, silhouettes, impostors and LOD changes in motion.
- [Materials](../prompts/material-review.md) require a spatial heatmap of texture periods, connected span, stretch and local recurrence in the rendered blended ground colour. Track a real UV cycle and a nonintegral control. Missing pixels or flat windows stay unmeasured. Compare tree geometry reuse separately using depth-tested object IDs.
- [Light](../prompts/lighting-review.md) uses locked exposure, luminance tails, ambient and unshadowed passes, canopy penetration, contact shadows and material continuity. Inspect shimmer and blur during a controlled pan with camera motion compensated.

Identify the common cause, a plausible alternative and evidence that distinguishes them. If a tool missed a visible issue, add a failing test and a clean control before changing the world. Rerun both sides under the revised protocol.
