# Sources, rights and interpretation

## Indexed data

| File | Origin and changes |
| --- | --- |
| conflicts.json.gz | Tristan Hotham, [Every battle in history](https://github.com/Tristan-Hotham/every-battle), based on [Wikidata](https://www.wikidata.org) (CC0). The derived battle table is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Mapped, named rows only, with astronomical dates converted to historical years and two very early legendary battles excluded. |
| Additional conflict and participant fields | Data from [The War Atlas](https://thewaratlas.co), [open dataset](https://github.com/Purcell-Analytics/war_atlas_data), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Joined on Wikidata ID. Added unmatched mapped records, grouped conflicts, available sides, commanders or units and occasional results. No casualty or strength estimates are used. |
| biographies.json.gz | [Pantheon](https://pantheon.world/data/permissions) by Datawheel, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Yu, A. Z. et al. (2016), [Pantheon 1.0, a manually verified dataset of globally famous biographies](https://doi.org/10.1038/sdata.2015.75), Scientific Data 3, 150075. [TSV mirror](https://github.com/EdisonFu/history-graph-notes-data/blob/main/pantheon.tsv). Filtered usable dates and geocoded births, removed selected anomalous entries and reduced columns. This adaptation remains CC BY-SA 4.0. |
| innovations.json.gz | Tristan Hotham, [Inventions Map](https://github.com/Tristan-Hotham/inventions-map), inventions_wikidata.csv, Wikidata (CC0), derived data [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Selected dated mapped records from 1400, reduced fields. Inferred points often refer to an inventor’s birthplace. |
| early.json.gz | Tristan Hotham, [Inventions Map](https://github.com/Tristan-Hotham/inventions-map), early_innovations.csv, derived from English Wikipedia contributors, [Timeline of historic inventions](https://en.wikipedia.org/wiki/Timeline_of_historic_inventions). Selected in-range fields and discarded quotations. Adaptation under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). |
| territories.json.gz | André Ourednik and contributors, [Historical Basemaps](https://github.com/aourednik/historical-basemaps), [GPL-3.0](data/GPL-3.0.txt). This modified geographic dataset and its processing scripts are distributed under the same license. 49 dated layers from 3000 BCE to 2010 CE, simplified with GDAL, coordinates rounded to hundredths of a degree. Empty and unnamed features excluded. The present uses the last available layer. |
| Relief, rivers and lakes | [Natural Earth](https://www.naturalearthdata.com/), public domain. The game uses custom shaded WebP exports, a finer regional inset, schematic routes and initial settlement overlays. |

Archive dates and group names retain source limitations. A campaign’s dates only bound indexed fighting. Participants may represent a unit or an individual and same-name matches can be ambiguous. Estimated ancient dates and traditional figures occur in the biography index. Entries may overlap or refer to different phases of a single event. Geographic coverage is uneven, particularly in early Africa, Oceania and the Americas. Precolonial borders, cultural areas and migration paths are approximate. A region shown under a colonial name does not imply a lack of local government or consent to rule.

## Reading behind the guided network

Guided summaries and relation choices are editorial. The following are starting points for checking them, not a claim that each edge has independent scholarly review. The proposed SQL model supports finer per-claim citations than the playable export.

- OpenStax, [World History, Volume 1](https://openstax.org/books/world-history-volume-1/pages/b-world-history-volume-1-to-1500-maps-and-timelines) and [Volume 2](https://openstax.org/books/world-history-volume-2/pages/12-1-recovering-from-world-war-i).
- Metropolitan Museum of Art, [The Origins of Writing](https://www.metmuseum.org/essays/the-origins-of-writing), [Egypt and Kush](https://www.metmuseum.org/essays/egypt-in-the-third-intermediate-period-1070-712-b-c) and [the Sahel](https://www.metmuseum.org/exhibitions/sahel-art-empire-sahara/inside-the-exhibition).
- [Harappa](https://www.harappa.com/answers/how-old-oldest-ancient-indus-writing), [Tikal National Park](https://whc.unesco.org/en/list/064/), [Maya chronology](https://www.metmuseum.org/toah/ht/06/caa), [Ashoka’s edicts](https://www.worldhistory.org/Edicts_of_Ashoka/).
- [Aristotle](https://www.worldhistory.org/timeline/aristotle/), [Plutarch on Caesar](https://lexundria.com/plut_caes/1.11.3/prr), [Gaugamela](https://www.museoliber.org/en/permanent-collection/main-pieces/battle-of-gaugamela/), [Constantinople](https://www.ebsco.com/research-starters/history/siege-constantinople-1453/).
- [Pacific migration](https://teara.govt.nz/en/map/1772/the-direction-and-timing-of-settlement), [Makasar trade](https://www.nma.gov.au/defining-moments/resources/trade-with-the-makasar).
- [Sykes–Picot and the later mandates](https://www.gov.il/en/pages/sykes-picot-agreement), [UN timeline on Palestine](https://www.un.org/unispal/en/timeline), [US Office of the Historian on Cuba](https://history.state.gov/milestones/1961-1968/cuban-missile-crisis), [Council on Foreign Relations on Iraq](https://www.cfr.org/global-conflict-tracker/conflict/political-instability-iraq), [UN briefing on Syria](https://www.ungeneva.org/ar/news-media/press-briefing/2024/12/un-geneva-press-briefing-1), [UN briefing on Israel and Iran](https://dppa.un.org/en/speeches-and-statements/usg-dicarlo-urges-both-israel-and-iran-to-exercise-maximum-restraint), [UN on shipping disruptions](https://dppa.un.org/en/node/137371).
- For biographical context see [Stanford Encyclopedia of Philosophy](https://plato.stanford.edu/) and [MacTutor History of Mathematics](https://mathshistory.st-andrews.ac.uk/). Knowledge edges include the influence of writings and critiques. Mentorship includes teaching and personal guidance. Emulation is an interpretive link. Context edges can represent predecessors, rivals, or participation in the same historical setting.

## Sandbox

The India scenarios separate the East India Company’s territorial expansion from the later transfer to Crown rule. See the UK Parliament accounts of [Plassey, Buxar and revenue rights](https://www.parliament.uk/about/living-heritage/evolutionofparliament/legislativescrutiny/parliament-and-empire/parliament-and-the-american-colonies-before-1765/parliament-and-the-east-india-company/) and [the uprising and the 1858 Government of India Act](https://www.parliament.uk/about/living-heritage/evolutionofparliament/legislativescrutiny/parliament-and-empire/parliament-and-the-american-colonies-before-1765/east-india-company-and-raj-1785-1858/), and the National Army Museum on [the 1765 grant](https://collection.nam.ac.uk/detail.php?acc=1963-05-12-1).

All Sandbox outcomes after the starting event are illustrative. The five zones, scores and named conflicts are invented for play. Choosing the historical opening does not replay a documented sequence of events.

## Rebuilding the data

From a staging directory named src next to a checkout named game, save the three atlas exports as battles.json, wars.csv and wd.csv (Every Battle data/battles.csv). Save the Pantheon mirror as people and the two invention tables as invent.csv and early.csv. Run [archive.py](data/archive.py) with Python 3. For boundaries, place the upstream index.json and its GeoJSON files in the staging directory. Use GDAL to produce each mini-world file with the command in [maps.py](data/maps.py), then run [packmaps.py](data/packmaps.py) with Shapely 2 installed. The game only reads static outputs. Upstream changes may change counts and release-local IDs.

## Presentation

- [Inter](assets/inter-license.txt) and [Cinzel](assets/cinzel-license.txt) are distributed under their included SIL Open Font Licenses.
- Selected [Lucide](assets/lucide-license.txt) SVG icons carry the included notices.
- Dusk is an original generated instrumental edited for this game. The playback scheduler varies section order and timing after the first pass.
