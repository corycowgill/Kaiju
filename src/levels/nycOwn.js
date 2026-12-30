// Which of New York's buildings are built in code (nycLincoln.js and its neighbours, on nycKit.js), where they stand, and what of
// the map gives way to them or to open ground. Outlines: OpenStreetMap contributors, ODbL 1.0, in the layout's units (.2 u a
// metre, +x east, +z south, the origin at 40.7615, -73.983).
const R = -0.505; // the street grid's turn
/** A frame laid over a site: its origin and turn. at(u, v): u along the cross streets toward the East River, v down town. */
const frame = (x0, z0, r = R) => { const c = Math.cos(r), s = Math.sin(r); return Object.assign((u, v) => [x0 + u * c + v * s, z0 - u * s + v * c], { x: x0, z: z0, r }); };
/** Lincoln Center's, from the middle of its fountain. */
export const LINCOLN = frame(-6.7, -240.2);

/** Rockefeller Center's, by the middle of its Channel Gardens. */
export const ROCK = frame(80.5, 68.2);
/** The United Nations', from the middle of the Secretariat; Grand Central's; Madison Square Garden's. */
export const UN = frame(251.6, 279.2), GCT = frame(97.3, 194.9), MSG = frame(-174.2, 245.3), JAVITS = frame(-328, 81.9);
/** Chelsea Piers' head house: its lengths. */
export const PIERS = [['chelsea_piers', 22.9], ['chelsea_piers_n', 22.9], ['chelsea_piers_s', 22.9], ['chelsea_piers_62', 9.8]];

const list = [];
const own = (id, name, [x, z], w, d, h, o = {}) => list.push({ id, name, x, z, rot: o.rot ?? R, w, d, height: h, heightMetres: h / 0.2, kind: o.kind || 'building' });
own('david_h_koch_theater', 'David H. Koch Theater', LINCOLN(0.14, 13.2), 11.9, 15.9, 6.34);
own('lincoln_center_met_opera', 'Metropolitan Opera House', LINCOLN(-24.96, 0.12), 27.4, 10.6, 7.7);
own('david_geffen_hall', 'David Geffen Hall', LINCOLN(0.17, -12.3), 11.9, 14.4, 5.5);
own('vivian_beaumont_theater', 'Vivian Beaumont Theater', LINCOLN(-28.55, -12.4), 16.5, 14.2, 5);
own('juilliard_school', 'The Juilliard School', LINCOLN(-13.4, -31.9), 26.6, 7.8, 7.2);
own('guggenheim_bandshell', 'Guggenheim Bandshell', LINCOLN(-34.4, 14.9), 4.4, 6.6, 3.7);

own('roosevelt_island_tramway', 'Roosevelt Island Tramway (Manhattan station)', [316.82, 7.55], 4.8, 4.3, 4.3, { rot: -0.481 });
own('tkts_red_steps', 'TKTS red steps (Duffy Square)', [-33.64, 52.67], 4.4, 4.6, 1.9, { kind: 'prop' });
own('british_empire_building', 'British Empire Building', ROCK(4.25, -5.02), 10.7, 2.75, 7.1);
own('la_maison_fran_aise', 'La Maison Française', ROCK(4.25, -0.18), 10.7, 2.75, 7.1);
own('rockefeller_rink', 'The Rink at Rockefeller Center', ROCK(-5, -2.61), 5.2, 7, 1.3, { kind: 'prop' });
own('radio_city_music_hall', 'Radio City Music Hall', ROCK(-30.35, -19.4), 14.1, 9.2, 6.6);
own('1270_avenue_of_the_americas', '1270 Avenue of the Americas', ROCK(-40.75, -19.4), 6.7, 9.2, 24.9);
own('international_building', 'International Building', ROCK(0.7, -19.4), 17.8, 9.2, 31.2);
const HY = frame(-332.9, 182.6);
own('the_shed', 'The Shed', HY(1.1, -0.35), 15, 8.5, 7.9);
own('hudson_yards_15', '15 Hudson Yards', HY(-9.4, 0), 5.6, 8.8, 55.7);
own('hudson_yards_55', '55 Hudson Yards', frame(-316.8, 139.6)(0.25, -0.2), 11.8, 10.8, 47.5);
own('via_57_west', 'VIA 57 West', frame(-169.1, -221.5)(0.4, -0.35), 29.2, 10.8, 28.4);
own('sky_42', 'Sky', frame(-268.9, -1.4)(-0.3, 0), 26.2, 11.3, 41.2);
own('sutton_tower', 'Sutton Tower', frame(366.8, 71.5)(0, 0.3), 4.8, 4.8, 51.6);
own('dag_hammarskjold_library', 'Dag Hammarskjöld Library', UN(-12.7, 9.05), 13, 4.9, 4.4);
own('un_conference_building', 'UN Conference Building', UN(8.1, -11.8), 10, 27.6, 4.8);
own('penn_station_entrance', 'Penn Station', MSG(27, -15.6), 2.9, 3.9, 3.6, { kind: 'prop' });
own('penn_1_shops', 'Shops at Penn 1', frame(-139.2, 237.7)(0, 0), 7.8, 12, 1.9);
own('penn_2_portico', 'Penn Station', MSG(28.15, 0.9), 2.3, 9.6, 2.95, { kind: 'prop' });
own('chelsea_piers', 'Chelsea Piers', [-436, 332.6], 13, 22.9, 3.8, { rot: -0.138 });
own('chelsea_piers_n', 'Chelsea Piers', [-432.8, 309.6], 13, 22.9, 3.8, { rot: -0.138 });
own('chelsea_piers_s', 'Chelsea Piers', [-439.2, 355.5], 13, 22.9, 3.8, { rot: -0.138 });
own('chelsea_piers_62', 'Chelsea Piers', [-430.5, 292.9], 13, 9.8, 3.8, { rot: -0.138 });
own('apple_cube', 'Apple Fifth Avenue cube', frame(177.3, -48.9)(-7.55, 1.06), 2.1, 2.1, 2.1, { kind: 'prop' }); // (on the plaza before the General Motors Building, not inside it)
own('breuer_building', 'The Breuer Building', frame(323.9, -264.5)(1.45, 0), 6.9, 4.9, 6.1);
own('morgan_library_museum', 'The Morgan Library & Museum', frame(29.1, 274.4)(-1.9, 0.35), 7.8, 7.8, 3.2);
own('morgan_library', 'The Morgan Library & Museum', frame(29.1, 274.4)(4.85, 2.85), 5.4, 3.1, 2.5);
own('marble_collegiate_church', 'Marble Collegiate Church', frame(-69.9, 351.4, -0.48)(0, -0.2), 8.6, 5, 12.6, { rot: -0.48 });
own('smallpox_hospital', 'Smallpox Hospital', [395.8, 220.2], 6.8, 10.3, 2.6, { rot: -0.652 });
own('bridgemarket', 'Bridgemarket', frame(366.5, 38.7, -0.528)(3.1, 4.35), 6.6, 1.1, 3.4, { rot: -0.528 });
own('tudor_city_bridge', 'Tudor City Bridge', [211.6, 275.3], 2.6, 9.3, 1.85, { kind: 'bridge' });
own('javits_entrance', 'Javits Center', JAVITS(19.6, -6), 8, 3.6, 4.8);
own('american_radiator_building', 'American Radiator Building', frame(-15.9, 192.5, -0.498)(0, 0.2), 8.7, 6, 20.6, { rot: -0.498 });
own('greenwich_savings_bank', 'Greenwich Savings Bank', frame(-69.6, 222.7)(-0.25, -0.45), 9.9, 3.9, 6.1);
own('church_of_the_transfiguration', 'Church of the Transfiguration', frame(-47.7, 362.9)(-1.9, 0.3), 7.4, 5.8, 2.6);
own('times_square_20', '20 Times Square', frame(-18.2, 50.4)(0.2, -0.2), 9.2, 5.6, 31.4);
own('fifth_avenue_665', '665 Fifth Avenue', frame(124.9, 31.5)(-0.05, 1), 7.4, 3.7, 25.6);
own('tsx_broadway', 'TSX Broadway', frame(-21.8, 59.3)(0.35, 0.1), 11.6, 5.6, 29.2);
own('theatre_row', 'Theatre Row', frame(-175.8, 69.6)(1.2, -0.35), 11.4, 7, 3.9);
own('mount_vernon_hotel', 'Mount Vernon Hotel Museum', frame(393.2, 21.5, -0.656)(0.2, -0.25), 4.1, 1.8, 1.7, { rot: -0.656 });
own('strecker_laboratory', 'Strecker Memorial Laboratory', [418.2, 205.2], 2.6, 3.3, 2.3, { rot: -0.658 });
own('japan_society', 'Japan Society', frame(249.2, 198.6)(0, -0.2), 6, 5.6, 4);
own('saint_thomas_episcopal_church', 'Saint Thomas Church', frame(115.2, 11.6, -0.5)(0, 3.05), 15.2, 5.9, 9.3, { rot: -0.5 });
own('temple_emanu_el', 'Temple Emanu-El', frame(229.2, -146.1, -0.506)(-1.2, 1.75), 14.9, 8.5, 8.4, { rot: -0.506 });
own('fifth_avenue_presbyterian_church', 'Fifth Avenue Presbyterian Church', frame(127.5, -14.5)(3.95, 0), 11.6, 5.8, 17);
own('the_dakota', 'The Dakota', frame(115.6, -339.5, -0.51)(0, 0), 12.1, 12.4, 9.7, { rot: -0.51 });
own('metropolitan_club', 'Metropolitan Club', frame(187.2, -74.9, -0.507)(0, 0), 13.6, 5.7, 5.4, { rot: -0.507 });
own('racquet_and_tennis_club', 'Racquet and Tennis Club', frame(165.2, 57.5, -0.509)(0, 0), 6.1, 12.4, 7.1, { rot: -0.509 });
own('cartier', 'Cartier Building', frame(117.4, 45.2, -0.502)(0, 0), 7.8, 5.3, 6, { rot: -0.502 });
own('saks_fifth_avenue', 'Saks Fifth Avenue', frame(102.2, 77.1, -0.511)(0, 0), 12.4, 12.2, 11, { rot: -0.511 });
own('lotte_new_york_palace', 'Villard Houses and the Palace', frame(136.4, 77.9, -0.509)(0, 0), 11.9, 11.9, 33.9, { rot: -0.509 });
own('sherry_netherlands', 'Sherry-Netherland', frame(176.8, -62.6, -0.506)(0, 0), 7.2, 5.7, 32, { rot: -0.506 });
own('the_pierre', 'The Pierre', frame(191.4, -79.7, -0.507)(0, 0), 16.2, 5.9, 31.4, { rot: -0.507 });
own('general_electric_building', 'General Electric Building', frame(178, 97.9, -0.509)(0, 0), 10.5, 6.5, 38, { rot: -0.509 });
own('fred_f_french_building', 'Fred F. French Building', frame(69.7, 135.3, -0.506)(0, 0), 11.9, 5.8, 25.8, { rot: -0.506 });
own('solow_building', 'Solow Building', frame(136.2, -51.9, -0.511)(-0.2, 0.1), 15.4, 10, 41, { rot: -0.511 });
own('w_r_grace_building', 'W. R. Grace Building', frame(5.6, 151.2, -0.503)(0.1, 0.15), 14.3, 11.3, 38.4, { rot: -0.503 });
own('hampshire_house', 'Hampshire House', frame(85.3, -101.3, -0.507)(0.15, 0.15), 6.4, 7.5, 27.2, { rot: -0.507 });
own('mcgraw_hill_building', 'McGraw-Hill Building', frame(-144.5, 88.5, -0.503)(0.1, 0.1), 9.4, 11.9, 29.4, { rot: -0.503 });
own('beekman_tower', 'Beekman Tower', frame(291.8, 184.3, -0.505)(-6.3, 0.15), 7.7, 4.9, 17.5);
own('the_knickerbocker_hotel', 'The Knickerbocker Hotel', frame(-52.7, 139.3, -0.506)(0, 0), 12.7, 11.8, 12.6, { rot: -0.506 });
own('bloomingdales', "Bloomingdale's", frame(267.2, -15.8, -0.503)(0, 0), 25.4, 12.2, 11.8, { rot: -0.503 });
own('park_avenue_armory', 'Park Avenue Armory', frame(295.4, -127.5, -0.505)(-0.35, -0.25), 24.6, 11.2, 7.7);
own('church_of_saint_paul_the_apostle', 'Church of Saint Paul the Apostle', frame(-37.2, -184.7, -0.507)(0.1, -1.75), 18, 8.3, 7.2, { rot: -0.507 });
own('new_york_city_center', 'New York City Center', frame(60.7, -55, -0.508)(0.1, 0.15), 9.2, 12.3, 9.6, { rot: -0.508 });
own('ford_foundation_center_for_social_justic', 'Ford Foundation Center for Social Justice', frame(203, 259.9, -0.505)(-3.5, 0.7), 10.6, 10.3, 9.3);
own('iac_building', 'IAC Building', frame(-416.9, 353.7, -0.135)(0.05, 0.15), 8.8, 10.5, 9.6, { rot: -0.135 });
own('museum_of_arts_and_design', 'Museum of Arts and Design', frame(16.7, -130.9, -0.112)(0, -0.2), 5.4, 3.6, 8.8, { rot: -0.112 });
own('tiffany_and_company', 'Tiffany & Company', frame(155.7, -24.5, -0.505)(0.1, 0.15), 7.6, 5.3, 10.4);
own('the_crown_building', 'The Crown Building', frame(139.3, -29.5, -0.509)(0.1, 0.1), 13.6, 12, 25.6, { rot: -0.509 });
own('henry_clay_frick_house', 'Henry Clay Frick House', frame(267.3, -216.2, -0.507)(0, 0), 16.4, 11.4, 3.2, { rot: -0.507 });
own('st_vartan_cathedral', 'St. Vartan Cathedral', frame(130.8, 366.7, -0.505)(-0.75, -3.3), 6.4, 4.9, 7.3);
own('starrett_lehigh_building', 'Starrett-Lehigh Building', frame(-398.4, 219.7, -0.505)(0.1, 0.2), 38.8, 11.4, 17.8);
own('the_dorilton', 'The Dorilton', frame(24.8, -368.5, -0.494)(0.65, 3.1), 7.3, 6.1, 9.1, { rot: -0.494 });
own('gilsey_house', 'Gilsey House', frame(-84.5, 343.4, -0.48)(-0.85, -0.05), 11.8, 5.1, 7.4, { rot: -0.48 });
own('alwyn_court', 'Alwyn Court', frame(61.8, -97.1, -0.508)(0.1, 0.15), 6.6, 6, 10.2, { rot: -0.508 });
own('west_59th_street_generating_station', 'West 59th Street Generating Station', frame(-153.7, -231.2, -0.508)(0.1, 0.2), 48.4, 11.8, 10.8, { rot: -0.508 });
own('the_carlyle', 'The Carlyle', frame(338, -286.4, -0.508)(0.05, 0.2), 11.2, 5.8, 26, { rot: -0.508 });
own('fuller_building', 'Fuller Building', frame(188.6, -19.2, -0.509)(0.1, 0.1), 9, 5.1, 30, { rot: -0.509 });
own('bush_tower', 'Bush Tower', frame(-44.4, 143.9, -0.506)(0, 0), 6.1, 11.9, 26.3, { rot: -0.506 });

// (nycNames.js: by their middles in the street grid itself, u along the streets, v down town)
{ const G = frame(0, 0), at = (id, name, u, v, w, d, h) => own(id, name, G(u, v), w, d, h);
  at('lincoln_vent_building', 'Lincoln Tunnel Ventilation Building', -226.25, 189.9, 8.1, 3, 6.1); at('walter_kerr_theatre', 'Walter Kerr Theatre', -29.42, 37.05, 4.7, 6, 4.4); at('broadway_theatre', 'Broadway Theatre', -25.9, -34.3, 10.9, 3.4, 4);
  at('gershwin_theatre', 'Gershwin Theatre', -41.95, 2, 6.5, 12, 7); at('paley_center', 'Paley Center for Media', 89.85, -26.55, 3.5, 5.7, 6.2); at('bowery_savings_bank', 'Bowery Savings Bank', 194.8, 147.7, 6.2, 11.8, 16.2); at('pershing_square_building', 'Pershing Square Building', 187.75, 147.7, 7.6, 11.8, 20.7);
  at('de_lamar_mansion', 'De Lamar Mansion', 153.35, 215.1, 5.8, 3.1, 6); at('bryant_park_studios', 'Bryant Park Studios', 61.7, 178.9, 6.9, 11.9, 9.9); at('the_peninsula', 'The Peninsula New York', 110.7, -64.35, 7.6, 6.4, 14.6); at('university_club', 'University Club of New York', 109.3, -58.2, 10.4, 5.5, 7.3);
  at('bergdorf_goodman', 'Bergdorf Goodman', 110.5, -111.6, 8.1, 11.9, 9.1); at('graybar_building', 'Graybar Building', 200.15, 112.55, 16.2, 14.8, 23.5); at('intercontinental_new_york_barclay', 'InterContinental New York Barclay', 202.2, 34.1, 12.4, 12.3, 9.8); at('river_house', 'River House', 365.8, -29.3, 12, 11.9, 18.9);
  at('film_center_building', 'Film Center Building', -103.6, 97.3, 5.4, 12, 11.6); at('asia_society', 'Asia Society', 186.85, -315.05, 5, 6.1, 7.1); at('hunter_north_building', 'Hunter College North Building', 194.7, -286.45, 19, 12.3, 14.4); at('thomas_hunter_hall', 'Thomas Hunter Hall', 206.95, -286.6, 4.7, 11.8, 5.8); at('grand_hyatt_new_york', 'Grand Hyatt New York', 200.15, 128.2, 16.2, 14.6, 18.6); at('hudson_yards_station', '34th Street-Hudson Yards', -205, 259.6, 4.1, 2, 1.5); }

/** As landmarks of the layout. */
export const OWN = list;
export const OWN_IDS = new Set(list.map((o) => o.id));
export const ownAt = (id) => list.find((o) => o.id === id);

/** Landmarks of the layout that stood off their place: where they are. */
const at = ([x, z], o = {}) => ({ x, z, ...o });
export const MOVED = {
  un_general_assembly: at(UN(-6.93, -25.2).map((v) => v + 5.6), { rot: R, w: 11, d: 27 }), // (it lies square with the avenue; its model stands 28 m north-west of the place given)
  pulitzer_fountain: at([158.4, -56.2]), sherman_monument: at([167.7, -73.2]), pepsi_cola_sign: at([420.7, 308]),
  bethesda_terrace: at([204.2, -282.6]), // (its fountain on the fountain of the map, its back against the drive; the map's own pool is left dry: nyc_parks.json)
};
/** Landmarks the layout has not, whose models are there. */
export const ADDED = [
  { id: 'maine_monument', name: 'USS Maine National Monument', x: 33.9, z: -149.7, rot: 0.275, w: 4.6, d: 5, height: 3.9, heightMetres: 19.2, kind: 'monument' },
];
/** One-off models and landmarks that give way to what is built here. */
export const RETIRED = new Set(['north_building', 'block_b1674', 'pershing_square_building', 'block_b1196', 'graybar_building', 'intercontinental_new_york_barclay', 'river_house', 'film_center_building', 'asia_society', 'thomas_hunter_building', 'grand_hyatt_new_york', 'central_park_zoo', 'tavern_on_the_green', 'block_b1004', 'tiffany_and_company', 'the_crown_building', 'henry_clay_frick_house', 'st_vartan_cathedral', 'starrett_lehigh_building', 'the_dorilton', 'gilsey_house', 'alwyn_court', 'west_59th_street_generating_station', 'the_carlyle', 'fuller_building', 'bush_tower', 'solow_building', 'w_r_grace_building', 'hampshire_house', 'mcgraw_hill_building', 'beekman_tower', 'the_knickerbocker_hotel', 'bloomingdales', 'park_avenue_armory', 'church_of_saint_paul_the_apostle', 'new_york_city_center', 'ford_foundation_center_for_social_justic', 'iac_building', 'museum_of_arts_and_design', 'saint_thomas_episcopal_church', 'temple_emanu_el', 'fifth_avenue_presbyterian_church', 'the_dakota', 'metropolitan_club', 'racquet_and_tennis_club', 'cartier', 'saks_fifth_avenue', 'lotte_new_york_palace', 'sherry_netherlands', 'the_pierre', 'general_electric_building', 'fred_f_french_building', 'david_h_koch_theater', 'irene_diamond_building', 'block_b1245', 'block_b1322', '1270_avenue_of_the_americas', 'british_empire_building', 'la_maison_fran_aise', 'park_425', 'block_b1404', 'holland_building', 'bryant_park_place', 'haier_building', '20_times_square', 'block_b1559', 'block_b214', 'new_york_life_clock_paramount']);
/** Lots that are not built: what stood on open ground (plazas, parks, piers, ramps, the rail yard), and what gives way to the above. */
export const LOTS_OUT = new Set([
  'b2724', // the UN's low library, its outline bent round the Secretariat's foot: as a box it ran right through the tower
  'fill_b11', 'fill_b16', 'fill_b17', 'b2707', 'b2265', 'b1640', 'b1757', 'b1735', 'b1506', // Lincoln Center's plazas and houses
  'b1674', 'b2509', 'b602', 'b347', 'b1133', 'b415', 'b938', 'b1510', 'b1406', 'b575', 'b697', // the houses of nycNames.js
  'b2803', // the Port Authority's house between the tunnel's mouths (nycDecks.js)
  'fill_b8', 'fill_b9', 'fill_b10', 'fill_b12', 'fill_b24', 'fill_b27', 'fill_b32', // Riverside Park South, Clinton Cove, Pier 61, Sutton Place Park, Manhattan West
  'b1921', 'b2843', 'b2845', 'b2855', 'b2856', 'b2868', 'b2880', 'b2881', 'b2862', // Bryant Park's Grill and kiosks, Greeley Square's kiosk
  'b2725', // the frame that carries the East River Roundabout
  'fill_b18', 'fill_b30', // the bus terminal's ramps
  'fill_b0', 'fill_b1', 'fill_b2', 'fill_b3', 'fill_b4', 'fill_b5', 'fill_b22', 'fill_b23', 'fill_b31', // the West Side Yard
  'b2268', 'b2221', // the UN's library
  'b2717', // above Bethesda Terrace
  'b2814', // Father Duffy's place
  'b2859', // on Grand Central's viaduct
  'b2853', // on the High Line
  'b1417', 'b1405', 'b320', 'b59', 'b39', 'b2839', 'b2867', // Rockefeller Center, built in code
  'b2655', 'b2745', 'b2781', 'b2771', // round Madison Square Garden
  'b1096', 'b1586', 'b1545', 'b1583', 'b780', 'b147', 'b160', 'b173', 'b112', 'b300', // the Dakota, the clubs, Cartier, Saks, the Villard Houses, the Sherry-Netherland, the Pierre, General Electric, French
  'b84', 'b101', 'b248', 'b206', 'b886', 'b1002', 'b1471', 'b1292', 'b1230', 'b1182', // the houses of nycBlocks.js
  'b1034', 'b371', 'b1366', 'b547', 'b1043', 'b1039', 'b280', 'b191', 'b294', // the houses of nycFronts.js
  'b214', 'b2263', 'b2732', 'b2719', // TSX Broadway, Theatre Row, the Mount Vernon Hotel, the Strecker laboratory
  'b1671', 'b2718', // the Greenwich Savings Bank, the Transfiguration
  'b2248', 'b2695', 'b2452', // the Morgan, the Smallpox Hospital, Pier 62
  'b20', 'b1872', 'b2557', 'b1771', // 15 and 55 Hudson Yards, VIA 57 West, Sky
  'b62', 'b2748', 'b2773', 'b2774', 'b2786', 'b2787', 'b2796', 'b2806', 'b2807', 'b2835', 'b2836', 'b2864', 'b2865', 'b2878', 'b2884', // Central Park's houses (nycCentralPark.js)
]);

/** Lots that give up a part to what is built here: what is left of them, each [u0, u1] or [u0, u1, v0, v1] from the lot's middle. */
export const PARTS = {
  b1196: [[-6.4, -2.2]], b781: [[-9.85, 2, -6.1, 0]], b88: [[-6.4, 13.3]], b570: [[-8.2, 3.4]], b421: [[-11, 2.6], [6.5, 11, -5.7, 5.7, 4.2]], b949: [[-3.9, 3.9, -6.1, 2.9]], b773: [[-1.2, 8.4]],
  b1484: [[0.2, 4, 1.6, 6]], b1668: [[-4.2, 4.2, -6.1, -0.2]], b1662: [[5.3, 8.3]],
  b778: [[-2.2, 10.6]], b1391: [[-9.1, 9.1, 2.8, 6.1]], b1318: [[2.2, 9]],
  b1360: [[-7.8, 7.8, -6.05, -0.15]], b1105: [[-1.4, 9.15, -6.1, -2.65]], b1382: [[-9.9, -2.3]],
  b2022: [], b2080: [[3.1, 7.3, 0, 6.1], [-2.9, 0.1, -6.1, 0]], b2100: [[-10.7, -1.5, -6.15, 0], [-10.7, 0, 0, 6.15], [0, 10.7, 0, 6.15]], b2017: [[1.7, 4.4]], b2135: [[-12.8, -3], [-3, 6.8]], b2159: [[-10.65, -3], [-3, 4.4]], b1693: [[-7.3, -4.9], [1.1, 7.3]],
  b1940: [[-11.4, -2.7, -6.05, 0], [-2.7, 5.9, -6.05, 0], [-11.4, -5.6, 0, 6.05], [-0.8, 5.3, 0, 6.05]], b2211: [[-8.4, -2.35], [3.95, 8.4]], b2219: [], b1837: [[-6.7, -1.6, -6, 0], [5.15, 6.7, -6, 0], [-6.7, 6.7, 0, 6]], b2283: [[-8.6, -5.35, -6.1, 0], [2.95, 8.6, -6.1, 0], [-8.6, 0, 0, 6.1], [0, 8.6, 0, 6.1]],
  b1245: [], b1750: [[-10.65, -6.25, -6.15, -6.1]], b1574: [], b1739: [], b1322: [], b1404: [[-4.55, 3.35]], b874: [[-1.3, 5.25]], b1863: [[-5.4, 0.05]], b1494: [[2.85, 7.45]], b1559: [[-4.7, 4.7, -2.55, 3.55]], b2378: [[-7.65, 7.65, -4.6, 1.3]], b1985: [[-7.65, 1.6]], b1712: [[1.35, 7.5]], b1012: [[-4.75, 4.75, -6, 0.2]],
};
const parts = (o) => {
  const P = PARTS[o.id]; if (!P) return [o];
  const x = o.cx ?? o.x, z = o.cz ?? o.z, r = o.rot || 0, c = Math.cos(r), s = Math.sin(r);
  return P.flatMap(([u0, u1, v0 = -o.d / 2, v1 = o.d / 2, h = o.height], i) => { const w = u1 - u0, d = v1 - v0, u = (u0 + u1) / 2, v = (v0 + v1) / 2, X = x + u * c + v * s, Z = z - u * s + v * c; return w < 2.2 || d < 2.2 ? [] : [{ ...o, id: i ? o.id + '_' + i : o.id, w, d, height: h, cx: X, cz: Z, x: X, z: Z, footprint: undefined }]; });
};
/** One-off models that covered a neighbour's plot as well as their own: the plot they keep, [u0, u1, v0, v1] in the street grid; the model is
 *  drawn in to that (nyc.js). left: what else of their lot a house stands on (PARTS, after the first). */
export const FITTED = { paramount_plaza: [-38.4, -18.7, -4.2, 8], the_ritz_plaza: [-43.5, -31.95, 33.8, 39.9], '31_west_52nd_street': [74.2, 87.9, -35.1, -23.6], nh_collection_new_york_madison_avenue: [150.3, 158.1, 204.4, 213.4], millinery_building: [65.4, 75, 172.8, 184.9], block_b781: [94.8, 106.7, -67.6, -61.5] };
export const fitted = (h) => { const F = FITTED[h.id]; if (!F) return null; const [x, z] = frame(0, 0)((F[0] + F[1]) / 2, (F[2] + F[3]) / 2); return { x, z, w: F[1] - F[0], d: F[3] - F[2], rot: R }; };
export const leftOf = (lots) => lots.filter((o) => o.id === 'b421').flatMap((o) => parts(o).slice(1));
/** The High Line from 17th Street round the rail yard to 34th, a point every twenty metres: [x, z, half its width]. */
export const HIGH_LINE = [[-405.3,377.6,1.08],[-404.6,373.7,1.03],[-403.1,370.0,0.93],[-401.3,366.4,0.91],[-399.4,362.9,0.92],[-397.6,359.4,0.98],[-396.0,355.7,0.92],[-394.3,352.1,0.91],[-392.5,348.6,0.9],[-390.5,345.1,0.9],[-388.6,341.6,0.91],[-386.7,338.1,0.91],[-384.8,334.6,0.91],[-382.8,331.1,0.91],[-380.9,327.6,0.91],[-379.0,324.1,0.92],[-377.1,320.6,0.92],[-375.4,317.0,1.25],[-373.5,313.5,1.28],[-372.5,311.6,1.3],[-370.6,308.0,1.34],[-368.7,304.5,1.37],[-366.7,301.1,1.41],[-364.5,297.7,0.91],[-362.5,294.3,0.92],[-360.5,290.8,0.94],[-358.6,287.3,0.95],[-356.7,283.9,0.96],[-354.7,280.4,0.97],[-352.8,276.9,0.98],[-351.0,273.4,1.09],[-349.1,269.8,1.22],[-347.2,266.3,1.24],[-345.2,262.8,1.25],[-343.3,259.3,1.26],[-341.6,255.8,0.96],[-339.7,252.2,0.94],[-337.8,248.7,0.91],[-335.9,245.2,0.89],[-334.0,241.7,0.87],[-332.1,238.2,0.86],[-330.1,234.7,0.86],[-328.2,231.2,0.85],[-326.3,227.7,0.85],[-324.4,224.2,0.85],[-322.6,220.7,0.92],[-321.1,217.0,1.02],[-320.2,213.1,0.94],[-320.0,209.1,0.94],[-320.6,205.2,0.99],[-321.9,201.4,0.95],[-323.5,197.8,1.16],[-325.4,194.3,1.9],[-328.5,191.8,1.44],[-331.8,189.7,1.44],[-335.2,187.5,0.86],[-338.7,185.6,0.86],[-342.2,183.6,0.95],[-345.7,181.7,0.85],[-349.2,179.8,0.96],[-352.6,177.8,0.85],[-356.1,175.9,0.95],[-359.6,174.0,0.85],[-363.1,172.0,0.88],[-366.6,170.0,0.87],[-370.0,168.1,0.91],[-373.5,166.2,0.95],[-377.0,164.2,1.0],[-380.3,162.0,1.25],[-382.9,159.0,1.0],[-384.9,155.5,1.02],[-386.3,151.8,1.04],[-386.8,147.9,1.01],[-386.5,143.9,0.99],[-385.5,140.1,0.99],[-383.9,136.4,0.97],[-382.0,132.9,0.94],[-380.0,129.4,0.93],[-378.1,125.9,0.92],[-376.2,122.4,0.91],[-374.0,119.1,0.85],[-371.2,116.3,0.8],[-367.8,114.3,0.8],[-364.0,113.0,0.8],[-360.0,112.5,0.8],[-356.1,112.8,0.8],[-352.2,113.8,1.1],[-348.4,115.0,1.1]];
/** ..and its spur over Tenth Avenue. */
export const SPUR = [[-319.6, 199.7, 1.2], [-315.4, 202.2, 1.15], [-311.2, 204.6, 1.15], [-307, 207, 1.3], [-302.6, 209.6, 1.45]];
/** The ground under both, as rings: no tree stands there. */
export const CLEAR = [[[-19.4, -59], [-17.4, -59], [-17.4, 7.6], [-19.4, 7.6]].map((p) => UN(...p)), [[-20, 6.2], [-5.8, 6.2], [-5.8, 12], [-20, 12]].map((p) => UN(...p)), [[2.4, -26.4], [14, -26.4], [14, 2.8], [2.4, 2.8]].map((p) => UN(...p)), [[-13, -40], [0, -40], [0, -11], [-13, -11]].map((p) => UN(...p)), [[25, -18], [29.6, -18], [29.6, 9], [25, 9]].map((p) => MSG(...p)), [[-437.4, 281.6], [-433.2, 281.6], [-433.2, 285.8], [-437.4, 285.8]], [[-12.7, -6.6], [10.2, -6.6], [10.2, 1.4], [-12.7, 1.4]].map((p) => ROCK(...p))]; // (nor under Pier 62's carousel; and none in the Channel Gardens and round the rink: from Fifth Avenue one sees the tower)
export const HIGH_LINE_STRIPS = [HIGH_LINE, SPUR].map((l) => { const side = (s) => l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], k = s * (p[2] + 1.1) / Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - (b[1] - a[1]) * k, p[1] + (b[0] - a[0]) * k]; }); return [...side(1), ...side(-1).reverse()]; });
/** Lots cut back from the High Line's strip: it runs down town as the grid does, so it takes a slice out of a lot; what is left
 *  on either side of it stands, if a house fits there. */
export function cutLots(lots) {
  const P = []; for (const line of [HIGH_LINE, SPUR]) for (let i = 0; i + 1 < line.length; i++) for (let k = 0; k < 4; k++) P.push([line[i][0] + (line[i + 1][0] - line[i][0]) * k / 4, line[i][1] + (line[i + 1][1] - line[i][1]) * k / 4, Math.max(line[i][2], line[i + 1][2]) + 0.35]);
  return lots.flatMap(parts).flatMap((o) => {
    const x = o.cx ?? o.x, z = o.cz ?? o.z, r = o.rot || 0, c = Math.cos(r), s = Math.sin(r), R0 = Math.hypot(o.w, o.d) / 2 + 2;
    let a = Infinity, b = -Infinity;
    for (const [px, pz, hw] of P) { const dx = px - x, dz = pz - z; if (Math.abs(dx) > R0 || Math.abs(dz) > R0) continue; const u = dx * c - dz * s, v = dx * s + dz * c; if (Math.abs(v) < o.d / 2 + 0.3 && Math.abs(u) < o.w / 2 + hw) { a = Math.min(a, u - hw); b = Math.max(b, u + hw); } }
    if (a > b) return [o];
    const part = (u0, u1, id) => { const w = u1 - u0, m = (u0 + u1) / 2; return w < 2.2 ? [] : [{ ...o, id, w, cx: x + m * c, cz: z - m * s, x: x + m * c, z: z - m * s, footprint: undefined }]; };
    return [...part(-o.w / 2, a, o.id), ...part(b, o.w / 2, o.id + '_e')];
  });
}
