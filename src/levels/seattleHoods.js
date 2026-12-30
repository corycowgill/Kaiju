// Which quarter of Seattle a place lies in: 'market', 'waterfront', 'belltown', 'denny', 'retail', 'core', 'pioneer', 'id', 'stadium',
// 'sodo', 'port', 'slu', 'center', 'uptown', 'hill' (tools/build_seattle_blocks.py has the same lines). Units: .2 u a metre.
const left = (x, z, ax, az, bx, bz) => (bx - ax) * (z - az) - (bz - az) * (x - ax) < 0; // (of the line from a to b, as the map shows it)
const I5 = [[216, -445], [214, -223], [186, -100], [172, -40], [208, 40], [246, 120]];
const eastOfI5 = (x, z) => { for (let i = 0; i + 1 < I5.length; i++) if (z >= I5[i][1] && z < I5[i + 1][1]) return x > I5[i][0] + (I5[i + 1][0] - I5[i][0]) * (z - I5[i][1]) / (I5[i + 1][1] - I5[i][1]); return false; };
export function hood(x, z) {
  if (x < 100 && z > 215) return 'port';
  if (z > 228 && x < 206) return x > 100 && z < 436 ? 'stadium' : 'sodo';
  if (z > 296) return 'sodo';
  if (x > 206 && z > 156) return 'id';
  if (z > 150 ? x < 100 : left(x, z, 100, 151, -181, -146)) return x < -165 && z < -130 ? 'center' : 'waterfront';
  if (z > 119 && x < 206) return 'pioneer';
  if (z < -223) return x < -196 || (x < -78 && z < -376) ? 'uptown' : x < -78 ? 'center' : eastOfI5(x, z) ? 'hill' : 'slu';
  if (eastOfI5(x, z)) return 'hill';
  if (!left(x, z, 5, -25, 201, -250)) { // (south-east of Stewart Street)
    if (left(x, z, 5, -25, 62, 58) === false && z < 30) return 'market';
    if (z < -128) return 'denny';
    return left(x, z, 36, 55, 281, -97) ? 'retail' : 'core';
  }
  if (x - z > 147) return 'denny';
  return x > -32 && !left(x, z, 5, -25, -193, -224) ? 'belltown' : left(x, z, 5, -25, -193, -224) && x > -30 ? 'market' : 'belltown';
}
