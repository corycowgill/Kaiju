// New York's landmarks that are built in code, neighbourhood by neighbourhood (what and where: nycOwn.js; the material and the
// tools they are built with: nycKit.js). nyc.js calls this once the streets, the parks and the modelled buildings stand.
import { skin } from './nycKit.js';
import { buildLincoln } from './nycLincoln.js';
import { buildHighLine } from './nycHighLine.js';
import { buildTheatres } from './nycTheatres.js';
import { buildRockefeller } from './nycRockefeller.js';
import { buildTowers } from './nycTowers.js';
import { buildCivic } from './nycCivic.js';

export function buildNycOwn(c) {
  skin();
  const t = {};
  for (const [name, f] of [['lincoln', buildLincoln], ['highLine', buildHighLine], ['theatres', buildTheatres], ['rockefeller', buildRockefeller], ['towers', buildTowers], ['civic', buildCivic]]) t[name] = f(c);
  if (c.world) c.world.nycOwn = t;
}
