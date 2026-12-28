// The test range: Chicago's tall buildings, far apart on bare ground, and nothing else. For looking at how a building
// breaks: no army, traffic, crowds or pick-ups (game.js LEVELS.range, opened with ?range=1 or by typing RANGE on the menu).
// It is a stage of Chicago's, as winter is, so its towers, materials and debris are the city's own.
import * as THREE from 'three';

// [landmark id, name on the ground, file, true height in metres (the whole model), w, d (u)]. Tallest at the ends of the rows.
const TOWERS = [
  ['willis_tower', 'WILLIS TOWER', 'willis_tower', 527.3, 13.7, 13.7],
  ['aqua', 'AQUA', 'aqua', 262, 12.4, 6.8],
  ['marina_city_1', 'MARINA CITY', 'marina_city', 179, 7.8, 7.8],
  ['chase_tower', 'CHASE TOWER', 'chase_tower', 262.6, 19.4, 12],
  ['tower_401_n_wabash', '401 N WABASH', 'tower_401_n_wabash', 423, 21.6, 8.6],
  ['franklin_center', 'FRANKLIN CENTER', 'franklin_center', 307, 13.4, 12.1],
  ['daley_center', 'DALEY CENTER', 'daley_center', 198, 16, 8.9],
  ['wrigley_building', 'WRIGLEY BUILDING', 'wrigley_building', 134, 13.7, 7.4],
  ['cna_center_333_s_wabash', '333 S WABASH', 'cna_center_333_s_wabash', 183, 14, 10.3],
  ['two_prudential', 'TWO PRUDENTIAL', 'two_prudential', 303, 11.2, 8.2],
  ['wacker_311_s', '311 S WACKER', 'wacker_311_s', 293, 18.3, 17.8],
  ['ama_plaza_330_n_wabash', 'AMA PLAZA', 'ama_plaza_330_n_wabash', 212, 16.6, 7.5],
  ['tribune_tower', 'TRIBUNE TOWER', 'tribune_tower', 141, 18.4, 13.3],
  ['carbide_carbon', 'CARBIDE & CARBON', 'carbide_carbon', 154, 8.7, 7.9],
  ['one_prudential', 'ONE PRUDENTIAL', 'one_prudential', 278, 22.8, 13.6],
  ['st_regis', 'ST. REGIS', 'st_regis', 363, 22.3, 8.3],
  ['lake_point_tower', 'LAKE POINT TOWER', 'lake_point_tower', 197, 32.9, 13.2],
  ['board_of_trade', 'BOARD OF TRADE', 'board_of_trade', 184, 12, 12],
  ['crain_150_n_michigan', '150 N MICHIGAN', 'crain_150_n_michigan', 177.6, 9.1, 7.7],
  ['aon_center', 'AON CENTER', 'aon_center', 347, 11.9, 11.8],
];
const COLS = 5, GAP = 130, SCALE = 0.2, BASE = './assets/buildings/chicago/';

export const rangeBuildingGLBs = () => TOWERS.map((t) => BASE + t[2] + '.glb');

/** The ground: plain, with a line every 10 u and a stronger one every 50, to judge how far things fly. */
function groundTex() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d'); g.fillStyle = '#74767a'; g.fillRect(0, 0, 1024, 1024);
  for (let k = 0; k < 9000; k++) { const v = 100 + Math.random() * 34 | 0; g.fillStyle = `rgba(${v},${v},${v + 3},0.35)`; g.fillRect(Math.random() * 1024, Math.random() * 1024, 2 + Math.random() * 5, 2 + Math.random() * 5); }
  for (let k = 0; k < 5; k++) { const p = k * 204.8; g.fillStyle = k ? 'rgba(210,214,220,0.22)' : 'rgba(235,238,242,0.6)'; const w = k ? 2 : 5; g.fillRect(p, 0, w, 1024); g.fillRect(0, p, 1024, w); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function nameTex(name, h) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
  const g = c.getContext('2d'); g.fillStyle = '#f2f4f6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 92px sans-serif';
  g.fillText(`${name} · ${h} m`, 512, 84, 1000);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function buildRange(scene, world, opts, K, kit) {
  const rows = Math.ceil(TOWERS.length / COLS), hx = (COLS - 1) * GAP / 2, hz = (rows - 1) * GAP / 2, M = 120;
  const B = { minX: -hx - M, maxX: hx + M, minZ: -hz - M, maxZ: hz + M };
  const buildings = [], grid = new K.BuildingGrid(60), animators = [];
  K.setBuildingLite(!!opts.lite); K.setBuildingTile(120, 0, 0);
  const tex = groundTex(), size = 3000; tex.repeat.set(size / 50, size / 50);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.renderOrder = 1; ground.matrixAutoUpdate = false; ground.updateMatrix(); scene.add(ground);
  TOWERS.forEach(([id, name, file, tall, w, d], i) => {
    const x = (i % COLS) * GAP - hx, z = Math.floor(i / COLS) * GAP - hz, h = tall * SCALE;
    const b = new K.Building(x, z, w, d, h, { skipWindows: true });
    b._skipBodyIM = true; b.landmarkId = id; b.landmarkName = name;
    b.maxHp = b.hp = Math.max(120, Math.round(h * 3 + w * d * 0.05));
    b.group.matrixAutoUpdate = false; b.group.updateMatrix();
    scene.add(b.group); buildings.push(b); grid.add(b);
    K.queueGLB({ url: BASE + file + '.glb', h, building: b, maxW: 0, maxD: 0, rotY: 0, landmark: true });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(32, 5), new THREE.MeshBasicMaterial({ map: nameTex(name, Math.round(tall)), transparent: true, depthWrite: false }));
    sign.rotation.x = -Math.PI / 2; sign.position.set(x, 0.12, z + d / 2 + 14); sign.renderOrder = 2; sign.matrixAutoUpdate = false; sign.updateMatrix(); scene.add(sign);
  });
  const bodiesIM = K.buildGlobalBodies(scene, buildings);
  const at = () => [(Math.random() - 0.5) * hx * 2, hz + 60];
  K.setPedCfg({ blocked: () => false, bounds: B, spawn: at });
  return {
    buildings, grid, bodiesIM, cityAnimators: animators, cityRadius: Math.max(hx, hz) + M, level: 'chicago', bounds: B, center: { x: 0, z: 0 },
    spawn: { x: 0, z: hz + 70 }, isWater: null, barrier: kit.playLimit(scene, B), landPoint: at, mapWater: null,
  };
}
