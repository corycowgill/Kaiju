// Central Park from Columbus Circle to the Lake: what stands on the ground that nycParkGround.js lays.
import * as THREE from 'three';
import { Skin, skin, Quarter, S, GRID, rnd } from './nycKit.js';
import { dressParks } from './nycParkGround.js';

export function buildCentralPark(c) {
  const Q = new Quarter(c), out = dressParks(c, Q);
  Q.done();
  return out;
}
