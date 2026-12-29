# Humanity to Singularity

[Play the atlas](https://parvgotnerfed-dev.github.io/humanity-to-singularity/) · [Data and sources](SOURCES.md) · [Database proposal](schema.sql)

Discover a historical network from 3300 BCE through 2026. Select Uruk or Harappa, then choose **Advance time**. One newly inspected guided site opens the next period. Zoom in for local records or use the counter under the date to see the whole period. Search looks across eras. Choosing a locked result enters Free Explore with Chronicle progress preserved.

**Causality Web** shows a selected site, incoming links on the left and consequences on the right. Change the radius, direction or context filter. Select a node to make it the new focus. **Trace a chain** presents seven challenges. Use **Sandbox** to compare outcomes at eight turning points. Each covers a small theater with five strategic zones over ten turns.

Use pinch or wheel to zoom, drag to pan, the arrow keys to change time, plus and minus to zoom, slash to search and Escape to dismiss. **Settings** includes optional background music, volume, motion and local records. The original recording plays through, then varies the order, timing and gaps of its sections. Musical material eventually recurs.

## Architecture

The public client has no server database or runtime dependencies. Run `python3 -m http.server 8080` in this directory and open http://localhost:8080/ in a current browser with DecompressionStream support. Run `node test.mjs` for data and engine checks.

| Layer | Implementation |
| --- | --- |
| Guided sites | Each line of [chronicle.txt](data/chronicle.txt) holds a stable ID, signed historical year, longitude, latitude, kind, title, location or actors, short summary and incoming typed edges. The first two records seed discovery. |
| Index | [engine.mjs](engine.mjs) decodes linked records, maintains forward and reverse adjacency lists, groups points into five-degree cells and indexes entities by ID. The larger datasets load after the playable opening. |
| Geography | [cartography.mjs](cartography.mjs) projects relief and dated polygons onto Canvas. It uses the latest snapshot at or before the selected date. The opening uses two illustrative zones. The Layers panel gives the snapshot date. |
| Interface | [app.mjs](app.mjs) shares time, focus, filters and discovery state across Canvas, HTML pins and SVG paths. It renders the visible subset of a breadth-first traversal. Dense secondary branches fold after about 120 extra nodes. Select a grouped record for its full paged list. |
| Persistence | Local storage keeps the furthest unlocked step, visited IDs, completed challenges, settings and separate exploration cursor. Clearing site data erases progress. No account or analytics. |
| Simulation | Each pivot provides sites, outcomes and local modifiers. A shared deterministic rule updates access, tension, knowledge spread, open fronts and zone control. Replaying from turn zero makes inputs reversible. Historical records remain immutable. |

## Time and fog

Historical years are signed with no year zero. Arithmetic converts BCE to a continuous ordinal first. The engine starts at 500 years per turn, then sets ceilings of 100, 50, 25 and 10 years as the timeline fills. It halves dense windows of at least 50 years after the initial era when more than seven guided sites would appear. Empty windows extend to the next record. Ticks use equal space on the slider even when they span different numbers of years. Each site belongs to exactly one interval.

Chronicle removes the veil around visited points and exposes local records within the discovery radius at close zoom. Major sites in newly unlocked periods remain discoverable worldwide to avoid a dead end on another continent. A prior visit persists during rewind, but future points do not clear earlier fog. Search, the web and nearby lists can preview future names. Free Explore is independent of the discovery gate.

## Scaling the editorial database

[The proposed schema](schema.sql) separates entities from temporal geometries, edges, aliases, source IDs, evidence, unlock rules and saves. An entity can hold many geometries over time. A treaty can link many signatories without copying descriptions. Scope battles to campaigns with group edges. These are excluded from causal traversal. Keep confidence and evidence on each individual claim. Use separate range fields for the span of an entity and the date selected to represent it. Group prerequisites under the same gate for AND, separate gates for OR. Entry regions need at least one gate-free seed.

For a larger deployment, use the SQL tables as an editorial source of truth. Import into staging with source-native IDs. Review merges, especially same-name people and disputed dates. Validate missing endpoints, contradictory years, unreachable gates and cycles in strict causal edges. Export immutable versioned manifests, time and region shards, multiscale geometry tiles and separate inbound and outbound edge lists. The map needs only the active viewport. Lineage traversal needs only adjacent shards. Preserve ID redirects between releases so saves survive reimports. The current compiled index uses release-local ordinals for derived campaign groups and territories, so migrate those saves before changing source ordering.

## Interpretation

The archive is selective and uneven. It has many more battle points than documented causal claims. A dashed line denotes association, context or participation. A local fallback compares nearby records when the source provides no connections. Proximity does not imply influence. Some sources overlap. Maps are dated approximations, not continuous reconstructions or judgments about sovereignty. The simulation uses illustrative game scores and invented possible conflicts. See [SOURCES.md](SOURCES.md) for provenance and limitations.
