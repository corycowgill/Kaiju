// Which of New York's buildings are built in code (nycLincoln.js and its neighbours, on nycKit.js), where they stand, and what of
// the map gives way to them or to open ground. Outlines: OpenStreetMap contributors, ODbL 1.0, in the layout's units (.2 u a
// metre, +x east, +z south, the origin at 40.7615, -73.983).
const R = -0.505; // the street grid's turn
/** A frame laid over a site: its origin and turn. at(u, v): u along the cross streets toward the East River, v down town. */
const frame = (x0, z0, r = R) => { const c = Math.cos(r), s = Math.sin(r); return Object.assign((u, v) => [x0 + u * c + v * s, z0 - u * s + v * c], { x: x0, z: z0, r }); };
/** Lincoln Center's, from the middle of its fountain. */
export const LINCOLN = frame(-6.7, -240.2);

const list = [];
const own = (id, name, [x, z], w, d, h, o = {}) => list.push({ id, name, x, z, rot: o.rot ?? R, w, d, height: h, heightMetres: h / 0.2, kind: o.kind || 'building' });
own('david_h_koch_theater', 'David H. Koch Theater', LINCOLN(0.14, 13.2), 11.9, 15.9, 6.34);
own('lincoln_center_met_opera', 'Metropolitan Opera House', LINCOLN(-24.96, 0.12), 27.4, 10.6, 7.7);
own('david_geffen_hall', 'David Geffen Hall', LINCOLN(0.17, -12.3), 11.9, 14.4, 5.5);
own('vivian_beaumont_theater', 'Vivian Beaumont Theater', LINCOLN(-28.55, -12.4), 16.5, 14.2, 5);
own('juilliard_school', 'The Juilliard School', LINCOLN(-13.4, -31.9), 26.6, 7.8, 7.2);
own('guggenheim_bandshell', 'Guggenheim Bandshell', LINCOLN(-34.4, 14.9), 4.4, 6.6, 3.7);

/** As landmarks of the layout. */
export const OWN = list;
export const OWN_IDS = new Set(list.map((o) => o.id));
export const ownAt = (id) => list.find((o) => o.id === id);

/** Landmarks of the layout that stood off their place: where they are. */
export const MOVED = {};
/** One-off models and landmarks that give way to what is built here. */
export const RETIRED = new Set(['david_h_koch_theater', 'irene_diamond_building']);
/** Lots that are not built: what stood on open ground (plazas, parks, piers, ramps, the rail yard), and what gives way to the above. */
export const LOTS_OUT = new Set([
  'b2724', // the UN's low library, its outline bent round the Secretariat's foot: as a box it ran right through the tower
  'fill_b11', 'fill_b16', 'fill_b17', 'b2707', 'b2265', 'b1640', 'b1757', 'b1735', 'b1506', // Lincoln Center's plazas and houses
  'fill_b8', 'fill_b9', 'fill_b10', 'fill_b12', 'fill_b24', 'fill_b27', 'fill_b32', // Riverside Park South, Clinton Cove, Pier 61, Sutton Place Park, Manhattan West
  'fill_b18', 'fill_b30', // the bus terminal's ramps
  'fill_b0', 'fill_b1', 'fill_b2', 'fill_b3', 'fill_b4', 'fill_b5', 'fill_b22', 'fill_b23', 'fill_b31', // the West Side Yard
  'b2268', 'b2221', // the UN's library
  'b2717', // above Bethesda Terrace
  'b2814', // Father Duffy's place
  'b2859', // on Grand Central's viaduct
  'b2853', // on the High Line
]);
