# Establish a reproducible baseline

Set the world bounds in metres, terrain axes, tile and cell sizes, seed, material periods, weather, projection, lighting and measurement masks. Confirm how the host maps world positions to tile IDs. Verify that the tile size divides both dimensions and the cell size divides each tile.

Use independent seeded streams for terrain, cohorts, materials and debris. In TreeGen, generate the full tree with createForestModel and ground colonies with createGrassTile. Validate mature height, branch hierarchy, root attachment and leaf scale on actual geometry. Check near, middle and far representations from the same eye position. Keep full geometry near the camera.

Preserve an immutable baseline revision with camera poses and fingerprints for the configuration, terrain and objects. Store the working candidate separately. Stop if the baseline cannot be reproduced. Do not update a lock to hide a mismatch.
