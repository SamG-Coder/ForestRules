# From EnglandRPG to a browser survey

The source is [EnglandRPG at 1f162db](https://github.com/SamG-Coder/EnglandRPG/blob/1f162db697928966c82f032faf780310dde18ecb/docs/engineering/way.md), copyright 2026 SamG-Coder under the [MIT licence](../licenses/EnglandRPG.txt). The four measurement kernels have independent JavaScript ports in [way.mjs](../tools/diagnostics/way.mjs). See the [parity tests](../tests/way.test.mjs) and [pinned fixture](../tests/fixtures/englandrpg.json) for numerical comparisons.

| Original | Here | Boundary |
|---|---|---|
| [repeats.py](https://github.com/SamG-Coder/EnglandRPG/blob/1f162db697928966c82f032faf780310dde18ecb/tools/way/repeats.py) | Shared-index components, world and UV areas, physical period and maximum axis span | Split UV seams. Use the adapter’s active layer threshold. Secondary blends can break visible repetition. |
| [charts.py](https://github.com/SamG-Coder/EnglandRPG/blob/1f162db697928966c82f032faf780310dde18ecb/tools/way/charts.py) | Ratio of principal stretches, reach, area and collapsed charts | A face counts above 1.5× stretch and 5 cm reach. The reprojection repair is project-specific. |
| [heat.py](https://github.com/SamG-Coder/EnglandRPG/blob/1f162db697928966c82f032faf780310dde18ecb/tools/way/heat.py) | Face gradients and folds at shared edges | Y up. Absolute X/Z cells replace road stations. Terrain bounds and the excluded outer margin are recorded. |
| [bare.py](https://github.com/SamG-Coder/EnglandRPG/blob/1f162db697928966c82f032faf780310dde18ecb/tools/city/bare.py) | Barycentric projected footprint samples and an exact distance transform | Provide measured footprints and intentional open ground masks separately. |

## Run a controlled check

Run `npm test`. To independently regenerate the numerical control with NumPy and SciPy installed, run `python tools/diagnostics/port-parity.py /path/to/EnglandRPG` against a checkout containing the pinned revision. The script reads the four measurement functions and prints a fixture with source hashes. The runtime and normal checks have no Python dependency.

## Interpreting the maps

World-space distance, adjacent face angle, chart span and visible texture recurrence are independent quantities. A surface spanning several UV cycles can have weak visible repetition after material blending. The local test follows a one-cycle offset along both axes of the warped chart. It subtracts positive correlation at a 1.37-cycle control offset. Missing or flat patches stay unmeasured. Test a changed shader against the same geometry and capture conditions.

The kernel measures the supplied surfaces. Instance visibility, triplanar mapping, transparency and ecological exceptions need an adapter. Native ray probes, transport replays and proprietary upscaling are outside the port.
