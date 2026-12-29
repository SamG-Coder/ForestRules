# Test the change

Use the same build protocol, backend, seed, time, camera, resolution, exposure and lighting for both versions. Compare WebGPU and WebGL 2 independently. Check that each expected station has one image per pass and that the poses and paths agree exactly. Include all tiles in the [comparison](../schemas/validation-report.schema.json), including unchanged ones.

Inspect camera contacts and surrounding tiles, previous failures, coverage and ecological exclusions, slopes, folds, tree visibility, material periods, albedo recurrence and shadows. Check the new image itself at full resolution. Look for clipping, ghosting, leaf shimmer, LOD changes and uneven movement. Verify median and p95 frame times after warm-up under comparable load. Report device and backend details.

Keep denominators and exclusions fixed. Disclose missing data and proxy measurements. Never promote an unresolved hard failure, reused reference, mismatched camera or unreviewed warning. Record rejected attempts too. Keep snapshots and evidence on the host side.
