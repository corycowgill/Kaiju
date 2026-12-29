// The kinds of quad a room is made of (buildingInteriors.js, museumRooms.js; the shader there reads them).
// slab: concrete to be seen in section; tear: there only beside a break; glow: a screen, a sign, a lit tank;
// within: an outer wall, seen from its room and not from the street
export const K_PLAIN = 0, K_SLAB = 1, K_TEAR = 2, K_GLOW = 3, K_WITHIN = 4;
