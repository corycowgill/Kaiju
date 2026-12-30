// New York's landmarks that are built in code, neighbourhood by neighbourhood (what and where: nycOwn.js; the material and the
// tools they are built with: nycKit.js). nyc.js calls this once the streets, the parks and the modelled buildings stand.
import { skin, coloursGiven } from './nycKit.js';
import { buildLincoln } from './nycLincoln.js';
import { buildHighLine } from './nycHighLine.js';
import { buildTheatres } from './nycTheatres.js';
import { buildRockefeller } from './nycRockefeller.js';
import { buildTowers } from './nycTowers.js';
import { buildCivic } from './nycCivic.js';
import { buildCorners } from './nycCorners.js';
import { buildHouses } from './nycHouses.js';
import { buildAvenue } from './nycAvenue.js';
import { buildSpires } from './nycSpires.js';
import { buildBlocks } from './nycBlocks.js';
import { buildFronts } from './nycFronts.js';
import { buildFeet } from './nycTowerFeet.js';
import { buildCentralPark } from './nycCentralPark.js';
import { buildPiers } from './nycPiers.js';
import { buildBoats } from './nycBoats.js';
import { buildEastSide } from './nycEastSide.js';
import { buildSquares } from './nycSquares.js';
import { buildShops } from './nycShops.js';
import { buildTram } from './nycTram.js';
import { buildNames } from './nycNames.js';
import { buildPlazas } from './nycPlazas.js';

export function buildNycOwn(c) {
  skin();
  const t = {};
  for (const [name, f] of [['lincoln', buildLincoln], ['highLine', buildHighLine], ['theatres', buildTheatres], ['rockefeller', buildRockefeller], ['towers', buildTowers], ['civic', buildCivic], ['corners', buildCorners], ['houses', buildHouses], ['avenue', buildAvenue], ['spires', buildSpires], ['blocks', buildBlocks], ['fronts', buildFronts], ['names', buildNames], ['feet', buildFeet], ['centralPark', buildCentralPark], ['squares', buildSquares], ['plazas', buildPlazas], ['piers', buildPiers], ['boats', buildBoats], ['eastSide', buildEastSide]]) t[name] = f(c);
  t.tram = buildTram(c);
  t.shops = buildShops(c);
  c.parkQ?.finish(); c.cityQ?.finish(); c.parkJ?.finish();
  t.colours = coloursGiven(); // (of 512: nycKit.js)
  if (c.world) c.world.nycOwn = t;
}
