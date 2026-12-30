# Humanity to Singularity

[Play the atlas](https://parvgotnerfed-dev.github.io/humanity-to-singularity/) · [Data and sources](SOURCES.md) · [Database proposal](schema.sql)

Discover a historical network from 3300 BCE through 2026. Select Uruk or Harappa, then choose **Advance time**. One newly inspected guided site opens the next period. Zoom in for local records or use the counter under the date to see the whole period. Search looks across eras. Choosing a locked result enters Free Explore with Chronicle progress preserved.

**Focus** gives the map the whole screen. Press F or use the header toggle. The date opens the map tools and navigation, the swords search conflicts, and Timeline reveals the time controls. Tap a tab again or touch the map to tuck the bars away. The display preference stays on this device. Connections and Sandbox keep their own controls.

**Investigate** is available on guided sites, conflicts and campaign groups. Find a location, match two clues to mapped records, then reconstruct the timeline from memory. Pick a letter on the map or in the panel, or press A, B or C. A hint, retry and recenter are always available during the clue rounds. Each correct answer reveals its record and connection type. Follow an entry in the completed timeline or try a different outcome at a Sandbox turning point. Choose **Read** on a conflict to skip the investigation.

The questions in [investigations.mjs](investigations.mjs) use existing atlas records and their typed links. When the archive lacks two suitable links with distinct dates, the game labels additional records as time comparisons. The dotted path on the completed board shows chronological order only. A point can represent an approximate location, a birthplace or the first indexed site of a campaign. Solving a case records its ID locally without advancing Chronicle or changing the historical archive.

**Connections** keeps one entry in focus. Incoming records appear on the left and outgoing records on the right. On narrow phones they appear above and below. Tap an entry to follow it, tap the center to read, and use Back to retrace your path. Page or swipe either group independently. **Browse** searches one step, two steps or the full network. Use **Solid only** to hide context, grouping, local associations and participation. **Trace a chain** offers seven challenges.

**Sandbox** lets you play ten turns at 15 turning points. Try India without the British Raj, a different outcome in 1857, Baghdad under a tribute agreement, continued Ming voyages, trade by agreement at Calicut, a Polish supply corridor in 1939 or an extended Suez occupation. The opening facts give historical context. The scores, five zones, speculative conflicts and alternate endings are game mechanics. The gold ticks compare a baseline model at the same turn and diplomatic effort.

Use pinch or wheel to zoom, drag from the map or a marker to pan, the arrow keys to change time, plus and minus to zoom, slash to search and Escape to dismiss. In Connections, up and down page incoming records and left and right page outgoing records. **Reading list** keeps bookmarks, recent entries and a daily suggestion on this device. The introduction appears once and Help remains available in Settings.

On phones, the start button requests fullscreen landscape. Browsers that decline the lock show a rotate prompt. Choose portrait there, on the introduction or in Settings. The speaker toggles the original soundtrack. Playback starts on entry where permitted and retries on interaction when blocked. Settings includes volume, animation and local records. The soundtrack varies the order, timing and gaps of its sections after the first pass.

## Architecture

The public client has no server database or runtime dependencies. Run `python3 -m http.server 8080` in this directory and open http://localhost:8080/ in a current browser with DecompressionStream support. Run `node test.mjs` for data and engine checks.

| Layer | Implementation |
| --- | --- |
| Guided sites | Each line of [chronicle.txt](data/chronicle.txt) holds a stable ID, signed historical year, longitude, latitude, kind, title, location or actors, short summary and incoming typed edges. The first two records seed discovery. |
| Index | [engine.mjs](engine.mjs) decodes linked records, maintains forward and reverse adjacency lists, groups points into five-degree cells and indexes entities by ID. The larger datasets load after the playable opening. Indexing yields to input between batches. |
| Geography | [cartography.mjs](cartography.mjs) projects relief and dated polygons onto Canvas. It uses the latest snapshot at or before the selected date. The opening uses two illustrative zones. The Layers panel gives the snapshot date. Polygon paths are cached and culled outside the padded viewport. While dragging, pinching or scrolling to zoom, the browser moves the painted surface. The map repaints on release or at the edge of that buffer. Map names share collision bounds with markers and controls. |
| Interface | [app.mjs](app.mjs) shares time, focus, filters and discovery state across Canvas, HTML pins and SVG paths. [connections.mjs](connections.mjs) draws up to five direct neighbors per side. The paged search traverses deeper branches on demand and records the path back. |
| Persistence | Local storage keeps the furthest unlocked step, visited IDs, completed challenges, bookmarks, recent reading, settings and separate exploration cursor. Clearing site data erases progress. No account or analytics. |
| Simulation | Each pivot provides sites, outcomes and local modifiers. [Seven additional scenarios](data/whatifs.mjs) have distinct starting conditions and branching descriptions. A shared deterministic rule updates access, tension, knowledge spread, open fronts and zone control. Replaying from turn zero makes inputs reversible. Historical records remain immutable. |

## Time and discovery

Historical years are signed with no year zero. Arithmetic converts BCE to a continuous ordinal first. The engine starts at 500 years per turn, then sets ceilings of 100, 50, 25 and 10 years as the timeline fills. It halves dense windows of at least 50 years after the initial era when more than seven guided sites would appear. Empty windows extend to the next record. Ticks use equal space on the slider even when they span different numbers of years. Each site belongs to exactly one interval.

Chronicle brightens the area around visited points and exposes local records within the discovery radius at close zoom. Major sites in newly unlocked periods remain discoverable worldwide to avoid a dead end on another continent. A prior visit persists during rewind, but future points do not reveal earlier locations. Search, the web and nearby lists can preview future names. Free Explore is independent of the discovery gate.

## Scaling the editorial database

[The proposed schema](schema.sql) separates entities from temporal geometries, edges, aliases, source IDs, evidence, unlock rules and saves. An entity can hold many geometries over time. A treaty can link many signatories without copying descriptions. Scope battles to campaigns with group edges. These are excluded from causal traversal. Keep confidence and evidence on each individual claim. Use separate range fields for the span of an entity and the date selected to represent it. Group prerequisites under the same gate for AND, separate gates for OR. Entry regions need at least one gate-free seed.

For a larger deployment, use the SQL tables as an editorial source of truth. Import into staging with source-native IDs. Review merges, especially same-name people and disputed dates. Validate missing endpoints, contradictory years, unreachable gates and cycles in strict causal edges. Export immutable versioned manifests, time and region shards, multiscale geometry tiles and separate inbound and outbound edge lists. The map needs only the active viewport. Lineage traversal needs only adjacent shards. Preserve ID redirects between releases so saves survive reimports. The current compiled index uses release-local ordinals for derived campaign groups and territories, so migrate those saves before changing source ordering.

## Interpretation

The archive is selective and uneven. It has many more battle points than documented causal claims. A dashed line denotes association, context or participation. A local fallback compares nearby records when the source provides no connections. Proximity does not imply influence. Some sources overlap. Maps are dated approximations, not continuous reconstructions or judgments about sovereignty. The simulation uses illustrative game scores and invented possible conflicts. See [SOURCES.md](SOURCES.md) for provenance and limitations.
