// Washington's monuments, squares, piers and memorials without building them: what each is called, where it stands and how large it is.
/** L: the layout (landmarks, survey). Returns [[id, x, z, w, d, ry, h, make, o, name]..]. */
export async function drySites(L) {
  const { sites } = await import('../../src/levels/dcSites.js'), dry = [], part = (t, k) => (k === 'position' || k === 'rotation' || k === 'scale' ? { set() {}, setScalar() {} } : k === 'userData' ? {} : undefined);
  const S = sites({ dry, L, J: L.survey, K: { hasProp: () => true, cloneProp: () => new Proxy({}, { get: part, set: () => true }) }, scene: { add() {} }, animators: [], THINGS: {}, shut: () => false, prop() {}, isWater: () => false });
  for (const [f, n] of [['dcMonuments', 'buildMonuments'], ['dcSquares', 'buildSquares'], ['dcWaterfront', 'buildWaterfront'], ['dcHonor', 'buildHonor']]) (await import(`../../src/levels/${f}.js`))[n](S);
  return dry;
}
