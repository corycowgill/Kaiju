// Pad family detection and button names (src/padGlyphs.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { padFamily, setPadFamily, padName } from '../src/padGlyphs.js';

test('pad family from Gamepad.id', () => {
  assert.equal(padFamily('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)'), 'xbox');
  assert.equal(padFamily('Xbox 360 Controller (XInput STANDARD GAMEPAD)'), 'xbox');
  assert.equal(padFamily('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'), 'ps');
  assert.equal(padFamily('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)'), 'ps');
  assert.equal(padFamily('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)'), 'switch');
  assert.equal(padFamily('Generic USB Joystick'), 'xbox');
  assert.equal(padFamily(), 'xbox');
});

test('button names follow the family', () => {
  setPadFamily('ps');
  assert.equal(padName('A'), '✕');
  assert.equal(padName('RT'), 'R2');
  setPadFamily('switch');
  assert.equal(padName('A'), 'B');
  // GRAB / THROW's default buttons (d-pad up, the right stick's click) have a name on every pad
  assert.equal(padName(11), 'RS'); assert.equal(padName('DU'), 'D↑');
  setPadFamily('ps');
  assert.equal(padName(11), 'R3'); assert.equal(padName(12), 'D↑');
  setPadFamily('xbox');
  assert.equal(padName('START'), 'MENU');
});
