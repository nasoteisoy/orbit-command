window.OC = window.OC || {};
(function (OC) {
  // Geometry: one continuous world. Planet surface sits inside R, orbit around it.
  OC.R = 1000;          // planet radius
  OC.CELL = 60;         // ground grid
  OC.GN = 26;           // grid cells across
  OC.BUILD_R = 740;     // buildable radius
  OC.ORB_IN = 1300; OC.ORB_OUT = 2150;
  OC.RINGS = [1420, 1720, 2020];
  OC.SYS = 2400;

  OC.rng = function (seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  OC.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  OC.lerp = (a, b, t) => a + (b - a) * t;
  OC.smooth = (a, b, v) => { const t = OC.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  OC.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  OC.BIOMES = {
    terra:  { sea: '#1d5f8a', deep: '#123e66', land: '#5d8f4a', land2: '#7aa65a', hi: '#a7b77a', deco: '#2f5e34', deco2: '#3f7a40', atm: '#6cc4ff', rock: '#8a8f86' },
    desert: { sea: '#8a4f2c', deep: '#6b3a20', land: '#d2a066', land2: '#e0b67c', hi: '#efd09a', deco: '#a8683c', deco2: '#c07f4a', atm: '#ffc27a', rock: '#9a6a48' },
    ice:    { sea: '#3d6f9e', deep: '#2a5280', land: '#b9d3e6', land2: '#d3e5f1', hi: '#f2f8fc', deco: '#7fa9c9', deco2: '#9cc2dc', atm: '#bfe8ff', rock: '#6f8aa3' },
    jungle: { sea: '#1f6b6a', deep: '#134a50', land: '#3f7d4c', land2: '#56955a', hi: '#86b56a', deco: '#1f4d33', deco2: '#2c6640', atm: '#7dffc4', rock: '#6d7a6a' },
    rock:   { sea: '#3a2f4a', deep: '#261e33', land: '#7d7088', land2: '#93869c', hi: '#b3a6b8', deco: '#54485f', deco2: '#6a5d75', atm: '#c9a0ff', rock: '#4e4458' },
    ember:  { sea: '#7a2a1c', deep: '#4a1610', land: '#6e5a52', land2: '#85706a', hi: '#a08a80', deco: '#4a3a36', deco2: '#5c4a44', atm: '#ff8a5c', rock: '#3e3230' },
  };

  // u along the long axis (-1 blue .. 1 red), v across
  OC.PLANETS = [
    { name: 'Aurelia', biome: 'terra',  u: -1.0, v: 0.0,  seed: 11 },
    { name: 'Duna',    biome: 'desert', u: -0.55, v: -0.85, seed: 23 },
    { name: 'Sylva',   biome: 'jungle', u: -0.55, v: 0.85, seed: 41 },
    { name: 'Veyra',   biome: 'rock',   u: 0.0, v: 0.0,  seed: 37 },
    { name: 'Glacis',  biome: 'ice',    u: 0.0, v: -1.25, seed: 53 },
    { name: 'Morrow',  biome: 'desert', u: 0.0, v: 1.25, seed: 71 },
    { name: 'Thule',   biome: 'ice',    u: 0.55, v: -0.85, seed: 83 },
    { name: 'Ostra',   biome: 'jungle', u: 0.55, v: 0.85, seed: 97 },
    { name: 'Pyra',    biome: 'ember',  u: 1.0, v: 0.0,  seed: 67 },
  ];
  // planet traits
  const TR = [['👑', 'Capital', 'cap'], ['💰', 'Rich ore', 'ore'], ['🌿', 'Recruits', 'rec'], ['🛡️', 'Fortress', 'fort'], ['⚓', 'Docks', 'dock'], ['💰', 'Rich ore', 'ore'], ['💰', 'Rich ore', 'ore'], ['🌿', 'Recruits', 'rec'], ['👑', 'Capital', 'cap']];
  OC.PLANETS.forEach((p, i) => { [p.ti, p.tn, p.tr] = TR[i]; });
  // damage multipliers attacker>target
  OC.VS = { inf: { veh: 0.7 }, veh: { inf: 1.4, arty: 1.3 }, arty: { veh: 1.3 }, corv: { cruiser: 1.4, frig: 0.8 }, frig: { corv: 1.5, cruiser: 0.8 }, cruiser: { corv: 0.8, frig: 1.4 } };
  OC.LANES = [[0, 1], [0, 2], [1, 4], [1, 3], [2, 5], [2, 3], [3, 4], [3, 5], [4, 6], [3, 6], [5, 7], [3, 7], [6, 8], [7, 8]];
  OC.ADJ = OC.PLANETS.map(() => []);
  for (const [a, b] of OC.LANES) { OC.ADJ[a].push(b); OC.ADJ[b].push(a); }

  OC.layout = function (portrait) {
    const U = 12500, V = 5600;
    OC.pos = OC.PLANETS.map(p => portrait ? { x: p.v * V, y: -p.u * U } : { x: p.u * U, y: p.v * V });
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of OC.pos) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    OC.bounds = { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  };
  OC.layout(false);

  OC.hops = OC.PLANETS.map((_, s) => {
    const d = OC.PLANETS.map(() => 99); d[s] = 0; const q = [s];
    while (q.length) { const a = q.shift(); for (const b of OC.ADJ[a]) if (d[b] > d[a] + 1) { d[b] = d[a] + 1; q.push(b); } }
    return d;
  });
  OC.nextHop = (a, b) => OC.ADJ[a].reduce((best, n) => OC.hops[n][b] < OC.hops[best][b] ? n : best, OC.ADJ[a][0]);

  // Static terrain features per planet
  OC.cellC = i => (i - OC.GN / 2 + 0.5) * OC.CELL;
  OC.cellI = v => Math.floor(v / OC.CELL + OC.GN / 2);
  OC.terrain = OC.PLANETS.map(p => {
    const r = OC.rng(p.seed);
    const rot = (r() - 0.5) * 0.5;
    // three key spots: west, middle, east
    const sy = Math.round((r() - 0.5) * 200); const spots = [[-210, sy], [0, (r() < 0.5 ? -1 : 1) * (260 + r() * 80)], [210, sy]].map(([x, y]) => ({ x: Math.round(x), y: Math.round(y) }));
    const rocks = [], groves = [], hills = [];
    const clear = (x, y, d) => spots.every(s => OC.dist(x, y, s.x, s.y) > d) && Math.abs(y) > 0;
    for (let i = 0, n = 0; i < 200 && n < 3; i++) {
      const x = -150 - r() * 350, y = (r() < 0.5 ? -1 : 1) * (380 + r() * 250), rr = 35 + r() * 25;
      if (!clear(x, y, 230) || Math.hypot(x, y) > 700) continue;
      rocks.push({ x, y, r: rr }, { x: -x, y, r: rr }); n++;
    }
    for (let i = 0; i < 5; i++) { const x = -100 - r() * 500, y = (r() - 0.5) * 1100, rr = 70 + r() * 60; groves.push({ x, y, r: rr }, { x: -x, y, r: rr }); }
    for (let i = 0; i < 3; i++) { const a = r() * 6.283, d = 200 + r() * 400; hills.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: 110 + r() * 60 }); }
    const belt = r() * 6.283;
    return { spots, rocks, groves, hills, belt, rot };
  });

  OC.B = {
    hq:       { dom: 'g', cost: 0,   size: 3, hp: 1600, time: 1,  range: 260, dps: 6, inc: 0, icon: '🏛️', name: 'HQ' },
    barracks: { dom: 'g', cost: 120, size: 2, hp: 600,  time: 12, prod: 'inf', icon: '🪖', name: 'Barracks' },
    factory:  { dom: 'g', cost: 180, size: 2, hp: 700,  time: 16, prod: 'veh', icon: '🏭', name: 'Factory' },
    mine:     { dom: 'g', cost: 100, size: 2, hp: 450,  time: 10, inc: 1, icon: '⛏️', name: 'Mine' },
    turret:   { dom: 'g', cost: 80,  size: 1, hp: 400,  time: 8,  range: 280, dps: 7, icon: '🗼', name: 'Turret' },
    shield:   { dom: 'g', cost: 150, size: 2, hp: 500,  time: 12, dome: 260, icon: '🫧', name: 'Shield' },
    wall:     { dom: 'g', cost: 8,   size: 1, hp: 260,  time: 3,  line: 1, icon: '🧱', name: 'Wall' },
    road:     { dom: 'g', cost: 3,   size: 1, hp: 1,    time: 1.5, line: 1, icon: '🛣️', name: 'Road' },
    station:  { dom: 's', cost: 250, r: 110, hp: 1800, time: 16, range: 650, dps: 10, inc: 1, icon: '🛰️', name: 'Station' },
    platform: { dom: 's', cost: 100, r: 65,  hp: 700,  time: 9,  range: 650, dps: 8, icon: '📡', name: 'Platform' },
    shipyard: { dom: 's', cost: 220, r: 110, hp: 1200, time: 16, prod: 'ship', icon: '⚓', name: 'Shipyard' },
    harvester:{ dom: 's', cost: 110, r: 70,  hp: 500,  time: 10, inc: 1, icon: '☄️', name: 'Harvester' },
  };
  OC.U = {
    inf:     { dom: 'g', cost: 50,  hp: 160, time: 8,  speed: 26, range: 190, dps: 3.2, str: 1,   r: 26, from: 'barracks', name: 'Squad' },
    veh:     { dom: 'g', cost: 100, hp: 320, time: 12, speed: 38, range: 230, dps: 5.5, str: 2,   r: 20, from: 'factory', name: 'Tank' },
    arty:    { dom: 'g', cost: 120, hp: 140, time: 13, speed: 20, range: 380, dps: 6, str: 2, r: 18, from: 'factory', name: 'Artillery', vsB: 2 },
    corv:    { dom: 's', cost: 80,  hp: 240, time: 10, speed: 110, range: 520, dps: 5,  str: 1,   r: 34, from: 'shipyard', name: 'Corvette' },
    cruiser: { dom: 's', cost: 180, hp: 600, time: 16, speed: 70,  range: 620, dps: 10, str: 2.5, r: 58, from: 'shipyard', name: 'Cruiser' },
    frig:    { dom: 's', cost: 120, hp: 360, time: 12, speed: 90, range: 560, dps: 7, str: 1.6, r: 44, from: 'shipyard', name: 'Frigate' },
  };
})(window.OC);
