# Chicago realistic buildings

Replaces the Chicago level's repeated generic kit blocks with models of the
real buildings that stand on those lots, built from public data. One building
at a time, in ranked order, with every decision recorded so any session can
pick up where the last one stopped.

## The loop

| Step | Command | Writes |
|---|---|---|
| 1. Inventory | `python3 tools/chicago_buildings/queue.py` | `queue.json`: every kit-block building of 30 m or more, ranked by skyline weight, with a status |
| 2. Research | `python3 tools/chicago_buildings/research.py --next 20` | `dossiers/<building>.json`, reference photos in `.cache/photos/` |
| 3. Spec | `python3 tools/chicago_buildings/spec.py b36` | `specs/<hero id>.json`: massing + a first-guess facade |
| 3b. Review | `python3 tools/chicago_buildings/sheet.py b36 b37 --previews` | a photo-versus-render contact sheet; correct the spec's `facade`, `parts`, `extras`, and write what you saw in `review` |
| 4. Build | `blender -b -P tools/chicago_buildings/build.py -- <hero id> --preview` | `assets/buildings/chicago/<hero id>.glb`, `built.json`, preview renders |
| 5. Place | `python3 tools/chicago_buildings/place.py` | `src/levels/chicago_heroes.js` (generated), queue status `placed` |
| 6. Verify | `node tools/make_asset_manifest.mjs && node tools/smoke_test.mjs` | must pass; bump `?v` in `index.html` |

Statuses in `queue.json`: `todo` -> `researched` -> `placed`, or `skipped`
with a `notes` reason. Re-running `queue.py` keeps statuses and notes.

## What the research gathers

- **OpenStreetMap** (api.openstreetmap.org): the outline's tags (address, name,
  height, levels, year, colour, material) and every `building:part` inside it.
  The parts are the Simple 3D Buildings massing: a polygon with `height` and
  `min_height` per section, so setbacks, stepped crowns and podiums come from
  survey data, not guesswork.
- **Wikidata** (via the OSM `wikidata` tag): height, floors, year, architect,
  image file names, the Wikipedia title.
- **Wikipedia**: the lead and the architecture / design paragraphs.
- **City of Chicago building footprints** (data.cityofchicago.org, dataset
  syp8-uezg, via `chicago:building_id`): address range, stories, year built.
- **Wikimedia Commons**: one or two reference photos, cached locally only.
  The photo's Commons page goes in the spec's `sources`; photos are never
  committed or used as textures.

`heights` in the dossier compares the layout, OSM tag, OSM parts and Wikidata.
Where they disagree the spec takes the parts, then Wikidata, then OSM, then the
layout (NEMA: the layout said 292 m, the record says 273-277 m).

## The spec

```json
{
  "id": "civic_opera_house", "building": "b38", "replaces": ["b38"],
  "facade": { "style": "punched", "wall": "#cdc3ac", "glass": "#2b3138", "floorM": 3.7, "bayM": 2.6,
              "zones": [{ "from": 0, "to": 13, "style": "lobby" }] },
  "parts":  [{ "poly": [[x, z], ...], "min": 0, "top": 162.0 }],
  "extras": [{ "type": "spire", "x": 0, "z": 0, "base": 162, "top": 190, "r": 1.2 }],
  "sources": ["OpenStreetMap way/...", "Wikidata Q...", "Photo: https://commons.wikimedia.org/wiki/File:..."],
  "review": "what the photo shows and what was changed"
}
```

- `parts`: prisms in building-local metres (+X east, +Z south, origin at the
  layout building's centre). `roof: "pyramid"` with `roofH` for pointed tops.
- `steps` on a part: hand-written setbacks where the data has none. Above each
  step's `from` height the plan is the part's polygon scaled by `scale` about
  `about` (default its centroid): `{"from": 150, "scale": 0.85}`.
- `facade.style`: `curtain` (glass wall), `grid` (frame and glass), `ribbon`
  (strip windows between solid bands), `piers` (vertical piers, dark
  spandrels), `punched` (masonry with single windows); zone-only styles
  `lobby`, `louver`, `garage`, `solid`. `zones` override any facade key
  between two heights (lobby, mechanical floors, a podium, the crown).
- `phone: true` also places the hero on phones (run `make_mobile_assets` then).
  Default is desktop only: each hero is one draw call and the phone budget
  (450 draws, smoke test) has about 25 to spare.
- `hold: "reason"` keeps a built spec out of the level.

## The model

World axes, real metres, origin on the ground at the centre of the plan
bounding box, so the level places it at exact scale with no rotation or
fitting. One mesh, one material (base colour + normal, the existing hero
variant: no new shader program), typically under 200 triangles and 100-200 KB.
The texture is a 256 px wide column: U repeats along the walls in whole window
bays, V is the building's real height, so each floor is drawn once at its true
elevation.

## Choosing what to do next

Take the queue from the top. A building is a good candidate for this path when
its dossier has `partsCoverage` of 0.6 or more. Otherwise:

- **No OSM parts, simple tower**: the spec starts as one prism of the layout
  footprint. Add setbacks to `parts` by hand from the photo and the Wikipedia
  description before building.
- **Ornate or sculptural low-rise** (churches, theatres, terracotta fronts):
  the column texture cannot carry it. Use the generative path the earlier
  Tier A heroes used (image-to-3D from the reference photo, then fit to the
  footprint) and register the result in `CHICAGO_LANDMARK_GLBS` in
  `src/levels/chicago.js` by hand.
- **One name, several footprints** (Presidential Towers, AT&T): one spec per
  footprint, or one spec whose `replaces` lists them all.

## Budgets to watch (smoke test output)

Desktop (Chicago): 1400 draws in the whole scene (raised from 815, then 1000). After 580 heroes (batch 9, the end of the queue): 1069 in the scene from the spawn view; a real camera view issues 382 on average and 873 at worst (smoke test, `in view max / mean`).
Each hero is its own draw call up close. Beyond 300 units a 120-unit tile of heroes is drawn as one merged mesh, textured from `heroes_far.png` (one colour column per hero, written by place.py from `.cache/tex`, so place.py needs the heroes built locally). Colour maps ship KTX2-compressed for desktop (`node tools/make_ktx2_assets.mjs 'buildings/chicago/'` after building) and normal maps are half size: about a quarter of the texture memory of the first version. Chicago desktop download: 137 MB (104 MB before any heroes).
San Francisco desktop: 1149 heroes (every block of 30 m and up, Fisherman's Wharf and the Moscone Center blocks whatever their height, and every named building of 300 m2 and up: `also` in common.py); in view 1114 at worst and 393 on average; download 115.8 MB. A part with `"roof": "gable", "roofH": m` gets a pitched roof over its bounding rectangle (near-rectangular plans only).
New York desktop (`KAIJU_CITY=nyc`): 1627 heroes, every block of 30 m and up; in view 1087 at worst and 368 on average; download 127.1 MB (70.6 MB before). Its blocks carry no OSM ref (the footprints are the city's), so research.py matches the OSM building standing in each footprint for the name, tags and parts. Its textures are leaner (128 px wide, 512 px to 90 m, 1024 to 250 m, JPEG 72): at the first settings the download was 185.8 MB.
Seattle desktop (`KAIJU_CITY=seattle`): 844 heroes (every block of 30 m and up and every named building of 300 m2 and up); in view 872 at worst and 352 on average; download 100.9 MB (67.3 MB before).

Washington DC desktop (`KAIJU_CITY=dc`): 824 heroes (every block of 12 m and up and every named building of 300 m2 and up, churches excepted; the 68 hand-made landmarks stay as they are; the rowhouse blocks below 12 m stay kit pieces); in view 739 at worst and 264 on average, inside the standard 815 budget; download 116.5 MB.

Roof kit (`build.py`, on by default; `"roofKit": false` in a spec turns it off): every flat roof gets a parapet with a coping, one to three mechanical penthouses and a scatter of rooftop units, placed from the building\'s name so a rebuild gives the same roof, and the roof deck takes one of eight membrane and gravel tones unless the spec names a `roof` colour. A building averages 200 to 400 triangles with it, depending on the city. All five cities are built with it. The roof deck is a real surface, not a flat colour: the texture band between the wall and the accent rows (v 0.90 to 0.975) holds speckle, sheet seams and patchy weathering, and a flat cap is cut into strips one band deep so that surface tiles across the roof.

Automatic zones (`build.py`; `"autoZones": false` in a spec turns them off, and a spec with its own `facade.zones` is left alone): a ground floor of tall glazing between piers under a fascia (4.6 m, 6.2 m from 30 m up, 9 m from 90 m), and a top band, a plain attic on masonry, concrete and ribbon-window buildings or plant louvres on glass towers over 60 m. Punched-window masonry also gets a projecting cornice under the parapet.
Phones: 450 draws; heroes stay off phones unless `phone: true`.

## Other cities

The same scripts run for another city with `KAIJU_CITY=<city>` (see `CITIES` in common.py and
the matching table at the top of build.py). Its working files live under `cities/<city>/`
(queue.json, dossiers/, specs/, built.json, .cache/), its models in the city's own heroes
folder, and place.py writes `src/levels/<city>_heroes.js`.

- `sf`: models in `assets/buildings/sf/heroes/` (a subfolder, so tools/sf/make_manifest.mjs does
  not take them for kit pieces); sf.js merges `SF_HEROES` into the layout and its landmark list.
  After building: `node tools/make_ktx2_assets.mjs 'buildings/sf/heroes/'`.

    KAIJU_CITY=sf python3 queue.py
    KAIJU_CITY=sf python3 research.py --rank 1-60
    KAIJU_CITY=sf python3 spec.py b23
    KAIJU_CITY=sf blender -b -P build.py -- 50_california_street --preview
    KAIJU_CITY=sf python3 place.py

Texture sizes (`tex_height`, `tex_width` in `build.py`): every city now uses the density New York shipped with, about 6 to 11 px a metre up the wall and 128 px across the eight bays: 256 px tall to 45 m, 512 to 90 m, 1024 above, 2048 for a supertall (over 170 m; over 250 m in New York). Supertalls outside New York keep 256 px across. This roughly halved the hero downloads of Chicago's lower buildings, San Francisco, Seattle and Washington DC. `SMOKE_BREAKDOWN=bytes node tools/smoke_test.mjs --run desktop high <city> waves` lists a city's download by folder (source GLB sizes; a desktop browser fetches the smaller KTX2 copies under `assets/ktx2/`).
