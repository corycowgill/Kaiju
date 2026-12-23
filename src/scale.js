// How big things are, in one place, so that what stands beside each other fits together.
// The cities are drawn at 0.2 units a metre (a storey is about 0.65 units). At that size a car would be a unit long and a
// person a third of one: too small to find from the kaiju's camera. So what moves in the streets is drawn larger than the
// houses, by about the same amount for all of it: a car fits its lane, a person is a storey tall, a tank fits its street.
export const CITY_UPM = 0.2;
/** Cars, vans and buses (units a metre): a sedan is 1.6 long, a bus 4.4. */
export const CAR_UPM = 0.36;
/** A person's height, and a soldier's in his kit. FAN_H: a festival-goer's, a little over it: thousands of them are one
 *  picture, and their dancing is meant to be seen. */
export const PERSON_H = 0.76, SOLDIER_H = 0.88, FAN_H = 0.98;
/** The army beside its own models' sizes (enemies.js ARMY and the walkers): a tank is 5 long, a gunship 7, a mech 6.6 tall. */
export const ARMY_K = Object.freeze({
  tank: 0.46, juggernaut: 0.44, howitzer: 0.46, shock_truck: 0.46, gunship: 0.52, missile_carrier: 0.5, drone: 0.55, fighter: 0.72,
  mech: 0.73, soldier: SOLDIER_H / 2,
});
/** What stands on the pavement: a lamp post or a signal belongs to the street (the city's own size), a bench, a hydrant or
 *  a hot-dog cart to the people who use it. Units a metre for a thing of this height (metres). */
export function furnitureUPM(heightM) {
  const k = Math.max(0, Math.min(1, (heightM - 3) / 4));
  return 0.34 + (0.24 - 0.34) * k;
}
