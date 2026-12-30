// Washington DC asset manifest (owner: dc-design; read by src/levels/dc.js).
// Same fields as the tables at the top of src/levels/chicago.js. Set
// ready: true only once the file (and its <name>_lod1.glb, unless lod1:
// false) is in assets/buildings/dc/, so missing files never 404; unready
// landmarks are built from procedural massing.
export const DC_BASE = './assets/buildings/dc/';

// id: the landmark id in assets/levels/dc_layout.json (ids: several sites,
// one model). trueHeightM: the model's bbox height incl. spires; the layout
// height is the roof. face: the world direction of the model's +Z front.
// fit 'footprint' (+ maxH, stretch): fill the layout outline instead of the
// true-height uniform scale. exact (+ atOrigin): map scale, no fit.
// Most of the landmarks are made in code: dcBuildings.js and the files it takes them from.
export const DC_LANDMARK_GLBS = [
  // dc-design, procedural Blender builds at true size (devtools/dc/design/tools/build_*.py).
  // All: metres, Y up, base y=0 (street grade), centred X/Z, front +Z, LOD1 twin, metal 0.
  { id: 'washington_monument', file: 'washington_monument.glb', trueHeightM: 169.3, face: 'east', ready: true }, // obelisk 16.8 m base on a 22.8 m granite plinth; door east
  { id: 'wwii_memorial', file: 'wwii_memorial.glb', trueHeightM: 16.8, face: 'east', ready: true }, // 93 x 148 m; +Z the 17th St entrance; pool material "water" for the game to replace
  { id: 'grant_memorial', file: 'grant_memorial.glb', trueHeightM: 13.0, face: 'west', ready: true }, // tier B
  { id: 'mlk_memorial', file: 'mlk_memorial.glb', trueHeightM: 9.1, face: 'south-east', ready: true }, // tier B
  // Tier-B federal blocks: build_fedblock.py (courtyard ring plans from the layout's w x d, height, front)
];

// Generic blocks by height bucket (game units: low < 7, short 7-18,
// medium 18-40, tall > 40). Empty: dc.js borrows Chicago's stone kit.
export const DC_GENERIC_GLBS = [
  // dc-design kit v2 (devtools/dc/design/tools/build_kit2.py): one material + one painted atlas per piece,
  // front +Z = street face, metres, fitted to lots like Chicago's kit. trueM [w, h, d] incl. roof clutter.
  // fedTri: red-tile Federal Triangle family, share 0 so the random pick never takes them; place them on the
  // Federal Triangle blocks (Constitution - Pennsylvania Ave, 6th - 15th St) by zone.
  { file: 'dc_beaux_a.glb', bucket: 'low', trueM: [42.4, 33.6, 32.4], ready: true },
  { file: 'dc_beaux_b.glb', bucket: 'short', trueM: [32, 37.7, 28], ready: true },
  { file: 'dc_beaux_c.glb', bucket: 'low', trueM: [50.4, 30.2, 30.4], ready: true },
  { file: 'dc_brick_corner_a.glb', bucket: 'low', maxH: 5.5, trueM: [24.6, 21.2, 19.9], ready: true },
  { file: 'dc_brick_corner_b.glb', bucket: 'low', maxH: 5.5, trueM: [17.4, 18.4, 22], stone: 0xc2a77e, ready: true },
  { file: 'dc_brick_corner_c.glb', bucket: 'low', maxH: 5.5, trueM: [31.4, 26.1, 18], ready: true },
  { file: 'dc_brick_row_a.glb', bucket: 'low', maxH: 3.5, trueM: [24.9, 13.5, 14.7], ready: true },
  { file: 'dc_brick_row_b.glb', bucket: 'low', maxH: 3.5, trueM: [13.1, 13.3, 16.7], ready: true },
  { file: 'dc_brick_row_c.glb', bucket: 'low', maxH: 3.5, trueM: [19.5, 16.1, 13.8], ready: true },
  { file: 'dc_brutal_a.glb', bucket: 'short', trueM: [71.1, 44, 35.1], ready: true },
  { file: 'dc_brutal_b.glb', bucket: 'short', trueM: [64, 42.6, 44], ready: true },
  { file: 'dc_brutal_c.glb', bucket: 'short', trueM: [65.0, 40.3, 36], ready: true },
  { file: 'dc_fed_plain_a.glb', bucket: 'short', trueM: [57.4, 37.2, 37.4], ready: true },
  { file: 'dc_fed_plain_b.glb', bucket: 'low', trueM: [70.7, 30.6, 44.7], ready: true },
  { file: 'dc_fed_plain_c.glb', bucket: 'low', trueM: [45.2, 32.3, 35.2], ready: true },
  { file: 'dc_fed_white_a.glb', bucket: 'short', trueM: [61.8, 36.6, 41.8], ready: true },
  { file: 'dc_fed_white_b.glb', bucket: 'low', trueM: [54, 32.3, 46.6], ready: true },
  { file: 'dc_fed_white_c.glb', bucket: 'short', trueM: [67.4, 35.1, 39.8], ready: true },
  { file: 'dc_fedtri_a.glb', bucket: 'short', fedTri: true, share: 0, trueM: [74.2, 36.5, 52.8], ready: true },
  { file: 'dc_fedtri_b.glb', bucket: 'short', fedTri: true, share: 0, trueM: [66.2, 37.0, 46.2], ready: true },
  { file: 'dc_fedtri_c.glb', bucket: 'short', fedTri: true, share: 0, trueM: [86.2, 40.8, 42.8], ready: true },
  { file: 'dc_office_band_a.glb', bucket: 'short', trueM: [46, 47.3, 34], ready: true },
  { file: 'dc_office_band_b.glb', bucket: 'short', trueM: [48, 49.9, 31.2], stone: 0xa88e80, ready: true },
  { file: 'dc_office_band_c.glb', bucket: 'short', trueM: [36.8, 47.8, 30.8], stone: 0x8c6054, ready: true },
  { file: 'dc_office_glass_a.glb', bucket: 'short', trueM: [45.1, 44, 33.1], stone: 0xcdbfa4, ready: true },
  { file: 'dc_office_glass_b.glb', bucket: 'short', trueM: [51.8, 44.6, 31.8], stone: 0xcdbfa4, ready: true },
  { file: 'dc_office_glass_c.glb', bucket: 'short', trueM: [40, 42.8, 36], stone: 0xcdbfa4, ready: true },
];

// Houses and shops of one to four storeys, for the lots the kit above has nothing for (its smallest office is 27 m tall; shrunk to
// a two-storey lot it stood there like a doll's house, ten windows wide and as high as a van). hM: how tall it is in life. New York's and
// Chicago's own street pieces (tools/street_kit), the ones a Washington row could have; desktopOnly as in their cities
export const DC_TOWN_GLBS = [
  { url: './assets/buildings/nyc/nyc_st_federal_pair.glb', hM: 11.2, stone: 0xa4523f, desktopOnly: true },
  { url: './assets/buildings/nyc/nyc_st_greek_revival_row.glb', hM: 12.7, stone: 0xa4513e },
  { url: './assets/buildings/nyc/nyc_st_painted_row.glb', hM: 13.9, stone: 0xb8b0a0, desktopOnly: true },
  { url: './assets/buildings/nyc/nyc_st_limestone_bows.glb', hM: 14.7, stone: 0xcfc3aa },
  { url: './assets/buildings/nyc/nyc_st_queen_anne_pair.glb', hM: 15.3, stone: 0x9c4433, desktopOnly: true },
  { url: './assets/buildings/nyc/nyc_st_romanesque_row.glb', hM: 16.2, stone: 0xa9784f, desktopOnly: true },
  { url: './assets/buildings/nyc/nyc_st_carriage_house.glb', hM: 9.3, stone: 0x9e5642, desktopOnly: true },
  { url: './assets/buildings/nyc/nyc_st_branch_library.glb', hM: 13.4, share: 0.15, stone: 0xd4cab2, desktopOnly: true },
  { url: './assets/buildings/nyc/nyc_st_taxpayer_shops.glb', hM: 6.6, stone: 0xb48660 },
  { url: './assets/buildings/chicago/gen_low3_corner_store.glb', hM: 6.2, stone: 0x8a4a3a },
  { url: './assets/buildings/chicago/gen_low3_deco_shops.glb', hM: 10.6, stone: 0xcdbfa4 },
  { url: './assets/buildings/chicago/gen_low3_storefront_flat.glb', hM: 8.8, stone: 0x8a4a3a },
  { url: './assets/buildings/chicago/gen_low3_eighties_townhouses.glb', hM: 9.7, stone: 0x8a4a3a, desktopOnly: true },
  { url: './assets/buildings/chicago/gen_low3_italianate_row.glb', hM: 13.3, stone: 0x8a4a3a },
  { url: './assets/buildings/chicago/gen_low3_second_empire_row.glb', hM: 14.2, stone: 0x8a4a3a, desktopOnly: true },
  { url: './assets/buildings/chicago/gen_low3_glass_store.glb', hM: 13.6, share: 0.4, stone: 0xa9a397, desktopOnly: true },
  { url: './assets/buildings/chicago/gen_low2_bank.glb', hM: 11, share: 0.3, stone: 0xcdbfa4 },
];

// Street props: { name, file, ready } (front +Z, metres)
export const DC_PROP_GLBS = [
  // dc-design (devtools/dc/design/tools/build_dc_props.py), metres, origin at the base centre
  { name: 'dc_globe_lamp', file: 'dc_globe_lamp.glb', heightM: 4.6, ready: true },   // Washington globe streetlight (the Mall, downtown)
  { name: 'dc_metro_pylon', file: 'dc_metro_pylon.glb', heightM: 4.4, ready: true }, // WMATA station pylon (Smithsonian, Federal Triangle, L'Enfant)
];

// Extra traffic: { url, len, weight, parked?, albedo?, minRoadW?, ready }
export const DC_VEHICLE_GLBS = [
  // dc-design procedural (simple boxes: placeholder quality next to Chicago's cars). Front +Z, wheels at y 0
  { url: DC_BASE + 'dc_tour_bus.glb', len: 12.2, weight: 6, parked: false, minRoadW: 6.5, ready: true },  // white motorcoach, blue sweep
  { url: DC_BASE + 'dc_food_truck.glb', len: 7.2, weight: 3, ready: true },                            // yellow step-van food truck (parks along the Mall)
];

// Kit pieces placed many times: { id: { file, ready, ... } }
export const DC_KIT_GLBS = {
  // White House West Wing (b1570) and West Colonnade (b1869): painted white 2-storey, 42 x 30 x 11 m,
  // +Z front; fit it to those two footprints instead of a generic kit piece
  dc_wh_wing: { file: 'dc_wh_wing.glb', trueM: [42, 11, 30], layoutIds: ['b1570', 'b1869'], ready: true }, // layoutIds: dc.js fits it to those footprints
  // The 50 flags round the Washington Monument: one mesh, ring radius 33 m centred on the origin
  // (place at the Monument's centre, true size), 9.1 m poles, flags flying toward +X
  dc_flag_ring: { file: 'dc_flag_ring.glb', radiusM: 33, heightM: 9.1, ready: true },
  // Security bollards: 6 m row along X (5 steel bollards, granite end blocks), for the White House,
  // Capitol and federal building kerbs
  dc_bollard_row: { file: 'dc_bollard_row.glb', len: 7.8, ready: true },
};

// Debris for wrecked DC buildings (dc-design, build_dc_debris.py): marble / limestone / painted-white chunks, one
// material each, sized by the game like assets/debris/*. Use instead of the concrete-and-rebar set on DC.
export const DC_DEBRIS_GLBS = [
  'debris_dc_column_drum.glb', 'debris_dc_ashlar.glb', 'debris_dc_cornice.glb',
  'debris_dc_slab.glb', 'debris_dc_wall_window.glb', 'debris_dc_capital.glb',
].map((f) => DC_BASE + f);
