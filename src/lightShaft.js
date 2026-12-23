import * as THREE from 'three';

// The light that marks a target from afar (a run's bounty, a City Challenge's buildings): a card that turns to face the
// player, soft at its sides, brightest at its foot and gone well up in the sky. One small picture, made once.
let _tex = null;
export function lightShaftTexture() {
  if (_tex) return _tex;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 256;
  const cx = cv.getContext && cv.getContext('2d');
  if (cx) {
    const im = cx.createImageData(64, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) {
      const u = Math.abs(x - 31.5) / 32, v = 1 - y / 255, a = (0.55 * Math.exp(-u * u * 7) + 0.6 * Math.exp(-u * u * 90)) * Math.max(0, 1 - u * u) * Math.pow(1 - v, 1.5), o = (y * 64 + x) * 4;
      im.data[o] = im.data[o + 1] = im.data[o + 2] = Math.min(255, a * 255); im.data[o + 3] = 255;
    }
    cx.putImageData(im, 0, 0);
  }
  _tex = new THREE.CanvasTexture(cv);
  return _tex;
}
/** Its material: added to the picture, never in the fog (map: the shaft, or none for a ring on the ground). */
export function lightShaftMaterial(color, map = lightShaftTexture()) {
  return new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
}
