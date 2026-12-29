# Connecting a project

Keep the adapter beside the host renderer. Run the CLI from that project. An `.mjs` adapter executes trusted code and exports a default function returning the inputs below. Plain JSON also works for static arrays without functions. Each survey reads new host data.

```js
import { surfaceFromMesh } from 'forest-rules/three/geometry'
import { readSurvey } from './project-survey.mjs'

export default async function adapter() {
  const { bounds, terrainMesh, uvAt, occupied, exempt, albedo } = await readSurvey()
  const terrain = surfaceFromMesh(terrainMesh, { uvAt })
  return { bounds, terrain, layers: [terrain], occupied, exempt, albedo }
}
```

The host implements `readSurvey`. Supply as many measurements as your data permits. At least one of terrain, occupancy or texture layers is required. A project can use bare data structures without Three.js.

| Input | Contract |
|---|---|
| bounds | Numeric x0, z0, x1, z1, cell and tileSize in metres. Positive X goes east, positive Z south. The upper bounds are exclusive. Both extents must divide into whole tiles. Each tile must contain whole cells. |
| terrain | Flat XYZ position and triangle index arrays, Y up and upward winding. Transform instances into world space first. Share vertex indices across terrain edges to measure their folds. |
| occupied | Row-major cell mask, one value per cell. A truthy value marks structural cover. Use project-defined projected geometry or ecological footprints. |
| exempt | Optional mask of intentional openings. Exemptions affect the gap ranking. The raw map stays visible. |
| layers | One record per material. Supply name, position, index, flat UV array in final cycles and optional per-vertex weights and threshold. Split UV seams. A shared vertex joins two triangles. |
| albedo | Orthographic, top-left northwest RGBA8 data with numeric width and height. Cover exactly the grid bounds. Use ground colour after blending, before shadows and occluders. Every measured layer needs a continuous uvAt(x,z) function returning unwrapped cycles. |
| thresholds | Optional local review limits called slope, fold, distance and texture. Store protocol changes with both compared reports. |

The command writes report.json, cells.csv and one SVG per available field. SVGs embed a lossless PNG with world bounds and colour legend. Grey cells are unmeasured. The slope map samples face centroids, folds use edge midpoints and material membership uses triangle centroids. Tessellate coarse surfaces before expecting dense spatial coverage. A large face spanning multiple cells may leave some unmeasured.

For visible tiling the detector compares local high-pass luminance at one UV cycle with the same direction at 1.37 cycles. It discards unavailable and flat samples. A high score indicates a candidate for review. The UV span alone cannot establish visible tiling. See [measurement provenance](englandrpg.md).

## API entry points

- `forest-rules/capture/grid` exports surveyGrid, cameras and controls. Supply your own station(tile, view), including world coordinates, yaw, pitch, exposure and projection. Store the projection parameters in every capture. The host renders real buffers and provides the matching manifests.
- `forest-rules/three/geometry` reads static meshes without importing Three.js. Bake skinning and per-instance transforms first. Supply transformUV if the texture matrix changes coordinates. countObjectIds decodes non-antialiased 24-bit little-endian IDs with zero reserved for background.
- `forest-rules/diagnostics/grid-views` scores projected candidates. Supply tiles, station, trees and a stable modelKey. selectViews excludes previously used tiles. Use visiblePairs from `forest-rules/diagnostics/visible` for actual depth-tested counts.
- `forest-rules/comparison/pair` matches paired capture manifests using the host's tiles, required passes and station function. `forest-rules/comparison/pixels` measures aligned RGB arrays and uses the host's own material palette.
- `forest-rules/rounds/evidence` exports checkRound and budget. Provide the plan, before and after views with poses, report, decision, previous results and expected tile IDs. The skill's schemas describe the record formats. Verify image digests on the host.
- `forest-rules/video/cadence` inspects constant-rate silent 1080p H.264 exports and decoded motion. Select continuous segments of at most 600 frames, crop out labels and run both sides of split comparisons. Check playback separately. The module uses FFmpeg and ffprobe only on request.

## Carrying a rule between environments

Change project-specific scales, camera conventions, species, exemptions and thresholds in the host. Keep tests for the recurring failure and a negative control in the toolkit. Re-run both versions after changing a metric. Use a fresh output path for each revision. No host reference images, capture records or project measurements belong in the shared package.
