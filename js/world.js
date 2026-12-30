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
  const CLASSIC = OC.PLANETS.map(p => Object.assign({}, p)), CLANES = OC.LANES.slice();
  // Biome character: gameplay modifiers and the shape of the battlefield
  OC.BIO = {
    terra:  { i: '🌍', n: 'Plains', d: 'Mixed ground', speed: 1, sight: 1, cover: 0.8, range: 1, posts: [5, 5], kind: 'lake', groves: 5, hills: 3, names: ['Ford', 'Mill', 'Farm', 'Cross', 'Orchard'] },
    desert: { i: '🏜️', n: 'Desert', d: 'Open dunes, long sight', speed: 1.1, sight: 1.3, cover: 0.85, range: 1.1, posts: [6, 7], kind: 'mesa', groves: 2, hills: 5, names: ['Oasis', 'Dune', 'Well', 'Mesa', 'Bazaar'] },
    ice:    { i: '❄️', n: 'Ice', d: 'Crevasse crossings, slow', speed: 0.9, sight: 1.1, cover: 0.85, range: 1.05, posts: [4, 6], kind: 'rift', groves: 3, hills: 3, names: ['Shelf', 'Glacier', 'Fjord', 'Span', 'Drift'] },
    jungle: { i: '🌴', n: 'Jungle', d: 'Thick cover, short sight', speed: 0.9, sight: 0.75, cover: 0.7, range: 0.9, posts: [5, 6], kind: 'river', groves: 10, hills: 2, names: ['Temple', 'Grove', 'Ferry', 'Ruins', 'Canopy'] },
    rock:   { i: '⛰️', n: 'Rock', d: 'Narrow passes, high ground', speed: 1, sight: 1, cover: 0.75, range: 1, posts: [5, 6], kind: 'pass', groves: 3, hills: 6, names: ['Pass', 'Peak', 'Quarry', 'Gorge', 'Spire'] },
    ember:  { i: '🌋', n: 'Ember', d: 'Lava bridges', speed: 1, sight: 1, cover: 0.8, range: 1, posts: [5, 6], kind: 'river', groves: 3, hills: 4, names: ['Vent', 'Forge', 'Caldera', 'Cinder', 'Gate'] },
  };
  OC.bio = p => OC.BIO[OC.PLANETS[p].biome];
  OC.layout = function (portrait) {
    OC.portrait = portrait;
    const U = 12500, V = 5600;
    OC.pos = OC.PLANETS.map(p => portrait ? { x: p.v * V, y: -p.u * U } : { x: p.u * U, y: p.v * V });
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of OC.pos) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    OC.bounds = { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  };
  OC.nextHop = (a, b) => OC.ADJ[a].reduce((best, n) => OC.hops[n][b] < OC.hops[best][b] ? n : best, OC.ADJ[a][0]);
  OC.cellC = i => (i - OC.GN / 2 + 0.5) * OC.CELL;
  OC.cellI = v => Math.floor(v / OC.CELL + OC.GN / 2);
  OC.POST_R = 115;

  // Battlefield generator. Mirrored west/east (or rotated 180°) so neither side gets the better ground.
  function genTerrain(p) {
    const r = OC.rng(p.seed * 17 + 3), bio = OC.BIO[p.biome], kind = bio.kind;
    const n = bio.posts[0] + Math.floor(r() * (bio.posts[1] - bio.posts[0] + 1));
    const flip = r() < 0.5 ? 1 : -1, spin = r() < 0.5;
    // about half the worlds are mirrored; the rest keep fair distances but a different shape on each side
    const asym = r() < 0.55, tilt = (r() - 0.5) * 0.5, sq = 0.86 + r() * 0.28;
    const mir = asym ? (x, y) => { const a = Math.atan2(y, -x) + tilt, d = Math.hypot(x, y); return [Math.cos(a) * d * sq, Math.sin(a) * d / sq]; } : (x, y) => [-x, spin ? -y : y];
    const mid = n - 2, pairs = mid >> 1, odd = mid & 1;
    const rocks = [], chokes = [], groves = [], hills = [];
    const rock = (x, y, rr, k) => { rocks.push({ x, y, r: rr, k }); if (Math.abs(x) > 1) { const [a, b] = mir(x, y); rocks.push({ x: a, y: b, r: rr, k }); } };
    // barrier down the middle with gaps
    const gaps = [];
    const barrier = kind === 'rift' || kind === 'river' || kind === 'pass';
    if (barrier) {
      const ng = kind === 'pass' ? (odd && p.u !== 0 ? 1 : odd ? 3 : 2) : odd ? 3 : 2;
      if (ng === 1) gaps.push(0);
      else if (ng === 2) { const g = 230 + r() * 120; gaps.push(-g, g); }
      else { const g = 360 + r() * 80; gaps.push(-g, 0, g); }
      const half = ng === 1 ? 170 : 125, amp = kind === 'pass' ? 0 : 25 + r() * 30, ph = r() * 6;
      const bx = y => amp * Math.sin(y / 180 + ph);
      for (let y = -860; y <= 860; y += 40) {
        if (gaps.some(g => Math.abs(y - g) < half)) continue;
        rock(bx(y) + 0.001, y, kind === 'pass' ? 62 : 48, kind === 'pass' ? 'rock' : 'water');
        if (Math.abs(bx(y)) > 1) rocks.pop();
      }
      for (const g of gaps) chokes.push({ x: bx(g), y: g, w: half });
    }
    const pts = [];
    const hy = (r() - 0.5) * 160, hx = -470;
    const ok = (x, y) => Math.hypot(x, y) < 640 && OC.dist(x, y, hx, hy) > 260 && pts.every(q => OC.dist(x, y, q[0], q[1]) > 270);
    if (barrier) {
      // posts sit on the crossings, the rest guard the flanks
      const used = [];
      if (odd) { const g = gaps.includes(0) ? 0 : gaps[0]; pts.push([0, g]); used.push(g); }
      let k0 = 0;
      if (!odd && spin && pairs) { pts.push([0, -gaps[1]], [0, gaps[1]]); k0 = 1; }
      for (let k = k0; k < pairs; k++) {
        let best = null;
        for (let i = 0; i < 300 && !best; i++) {
          const side = (k % 2 ? -1 : 1) * flip;
          const x = -110 - r() * 260, y = (i < 200 ? side : -side) * (260 + r() * 330);
          if (ok(x, y) && rocks.every(q => OC.dist(x, y, q.x, q.y) > q.r + 70)) best = [x, y];
        }
        if (best) pts.push(best, mir(best[0], best[1]));
      }
    } else {
      if (odd) pts.push([0, Math.round((r() - 0.5) * 200)]);
      if (kind === 'lake') { const ly = (odd ? 330 : 0) * flip; if (odd) { rock(0, -ly, 70, 'water'); rock(0, ly, 70, 'water'); } else { rock(0, 0, 110, 'water'); rock(0, -90, 80, 'water'); rock(0, 90, 80, 'water'); } }
      else { for (let k = 0; k < 3; k++) { const x = -60 - r() * 300, y = (r() - 0.5) * 1100; if (Math.hypot(x, y) < 620 && OC.dist(x, y, hx, hy) > 200 && (Math.abs(x) < 170 || Math.abs(y) > 430)) rock(x, y, 40 + r() * 25, 'rock'); } }
      for (let k = 0; k < pairs; k++) {
        let best = null;
        for (let i = 0; i < 400 && !best; i++) {
          const side = (k % 2 ? -1 : 1) * flip;
          const x = -130 - r() * 280, y = (i < 250 ? side : -side) * (150 + r() * 450);
          if (ok(x, y) && rocks.every(q => OC.dist(x, y, q.x, q.y) > q.r + 70)) best = [x, y];
        }
        if (best) pts.push(best, mir(best[0], best[1]));
      }
    }
    // fallback filler if a layout came out short
    for (const [x, y] of [[-150, 480], [-150, -480], [-380, 450], [-380, -450]]) if (pts.length < 2 && ok(x, y)) pts.push([x, y], mir(x, y));
    // the two home posts always mirror each other, even on asymmetric worlds, so both bases start equally placed
    const all = [[hx, hy]].concat(pts, [[-hx, hy]]);
    const nm = bio.names.slice().sort(() => r() - 0.5);
    const spots = all.map(([x, y], i) => {
      const dir = Math.abs(y) > 200 ? (y < 0 ? 'North' : 'South') : x < -80 ? 'West' : x > 80 ? 'East' : 'Mid';
      return { x: Math.round(x), y: Math.round(y), n: (dir + ' ' + nm[i % nm.length]).toLowerCase() };
    });
    spots.forEach((s, i) => { if (spots.findIndex(q => q.n === s.n) < i) s.n = s.n.replace(/(north|south)/, s.x < 0 ? '$1west' : '$1east'); });
    const free = (x, y, d) => Math.hypot(x, y) < 700 && spots.every(s => OC.dist(x, y, s.x, s.y) > d) && !(Math.abs(x) > 200 && Math.abs(y) < 420);
    for (let i = 0, c = 0; i < 200 && c < (kind === 'pass' ? 3 : 1); i++) { const x = -150 - r() * 400, y = (r() < 0.5 ? -1 : 1) * (450 + r() * 200); if (free(x, y, 190)) { rock(x, y, 35 + r() * 20, 'rock'); c++; } }
    for (let i = 0, c = 0; i < 300 && c < bio.groves; i++) { const x = -80 - r() * 520, y = (r() - 0.5) * 1300, rr = 70 + r() * 60; if (Math.hypot(x, y) > 760 || rocks.some(q => OC.dist(x, y, q.x, q.y) < q.r + 30)) continue; const [a, b] = mir(x, y); groves.push({ x, y, r: rr }, { x: a, y: b, r: rr }); c++; }
    for (let i = 0; i < bio.hills; i++) { const x = -100 - r() * 450, y = (r() - 0.5) * 1100, rr = 100 + r() * 60; const [a, b] = mir(x, y); hills.push({ x, y, r: rr }, { x: a, y: b, r: rr }); }
    // drop loose rocks that crowd a post
    const keep = rocks.filter(q => spots.every(s => OC.dist(s.x, s.y, q.x, q.y) > q.r + 50));
    const N = OC.GN, block = new Uint8Array(N * N);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = OC.cellC(i), y = OC.cellC(j); if (Math.hypot(x, y) > 820 || keep.some(q => OC.dist(x, y, q.x, q.y) < q.r + 8)) block[i * N + j] = 1; }
    // keep crossings open on the grid
    for (const c of chokes) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (Math.abs(OC.cellC(i) - c.x) < 150 && Math.abs(OC.cellC(j) - c.y) < 65 && Math.hypot(OC.cellC(i), OC.cellC(j)) < 820) block[i * N + j] = 0;
    return { spots, rocks: keep, chokes, groves, hills, block, kind, belt: r() * 6.283 };
  }
  OC.genTerrain = genTerrain;
  function mirrorT(T) {
    const fx = o => Object.assign({}, o, { x: -o.x });
    const swap = n => n.replace(/west|east/, w => (w === 'west' ? 'east' : 'west'));
    const N = OC.GN, block = new Uint8Array(N * N);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) block[i * N + j] = T.block[(N - 1 - i) * N + j];
    return { spots: T.spots.slice().reverse().map(q => Object.assign(fx(q), { n: swap(q.n) })), rocks: T.rocks.map(fx), chokes: T.chokes.map(fx), groves: T.groves.map(fx), hills: T.hills.map(fx), block, kind: T.kind, belt: T.belt };
  }

  const SYL = [['Ka', 'Ve', 'Or', 'Tal', 'Mi', 'Ze', 'Ith', 'Nor', 'Cal', 'Ser', 'Lu', 'Dra'], ['ra', 'lis', 'dun', 'mos', 'via', 'thea', 'kar', 'nis', 'dor', 'eon']];
  const BTR = { desert: ['💰', 'Rich ore', 'ore'], jungle: ['🌿', 'Recruits', 'rec'], rock: ['🛡️', 'Fortress', 'fort'], ice: ['⚓', 'Docks', 'dock'], terra: ['🌿', 'Recruits', 'rec'] };
  // seed 0 = classic map. Random maps keep the same nine roles so both sides start equal.
  OC.setMap = function (seed) {
    seed = seed || 0;
    if (OC.mapSeed === seed && OC.terrain) return;
    OC.mapSeed = seed;
    OC.PLANETS = CLASSIC.map(p => Object.assign({}, p)); OC.LANES = CLANES.slice();
    if (seed) {
      const r = OC.rng(seed), used = new Set();
      const name = () => { for (;;) { const n = SYL[0][r() * 12 | 0] + SYL[1][r() * 10 | 0]; if (!used.has(n)) { used.add(n); return n; } } };
      const bios = ['desert', 'jungle', 'rock', 'ice', 'terra'].sort(() => r() - 0.5);
      const set = (i, b, u, v) => { const p = OC.PLANETS[i]; p.name = name(); p.seed = 1 + (r() * 99999 | 0); p.u = u; p.v = v; if (b) { p.biome = b; [p.ti, p.tn, p.tr] = BTR[b]; } };
      const j = a => (r() - 0.5) * a;
      // skeletons: each keeps the nine roles (0 blue capital, 1-2 blue colonies, 3-5 contested, 6-7 red colonies, 8 red capital)
      // but changes where they sit and which lanes join them. Sides stay mirrored in role so the start is fair.
      const SK = [
        { n: 'diamond', pos: [[-1, 0], [-0.55, -0.9], [-0.55, 0.9], [0, 0], [0, -1.25], [0, 1.25], [0.55, -0.9], [0.55, 0.9], [1, 0]], lanes: CLANES },
        { n: 'ladder', pos: [[-1.05, -0.5], [-0.6, -0.55], [-0.62, 0.6], [-0.05, 0.05], [0.0, -1.2], [-0.02, 1.25], [0.6, -0.55], [0.62, 0.6], [1.05, 0.5]], lanes: [[0, 1], [0, 2], [1, 2], [1, 4], [1, 3], [2, 5], [2, 3], [3, 4], [3, 5], [4, 6], [6, 7], [5, 7], [3, 6], [3, 7], [6, 8], [7, 8]] },
        { n: 'cross', pos: [[-1, 0], [-0.5, -0.55], [-0.5, 0.55], [0, 0], [-0.12, -1.3], [0.12, 1.3], [0.5, -0.55], [0.5, 0.55], [1, 0]], lanes: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3], [1, 4], [2, 5], [4, 5], [3, 6], [3, 7], [6, 7], [4, 6], [5, 7], [6, 8], [7, 8], [3, 4], [3, 5]] },
        { n: 'ring', pos: [[-1.0, 0.1], [-0.62, -0.8], [-0.62, 0.85], [0, -0.35], [0.02, 0.75], [0, -1.35], [0.62, -0.8], [0.62, 0.85], [1.0, -0.1]], lanes: [[0, 1], [0, 2], [1, 5], [2, 4], [5, 6], [4, 7], [1, 3], [2, 3], [3, 6], [3, 7], [6, 8], [7, 8], [4, 3]] },
        { n: 'corridor', pos: [[-1.1, 0], [-0.7, -0.35], [-0.66, 0.45], [-0.2, 0.05], [0.22, -0.1], [0, 1.2], [0.68, -0.4], [0.7, 0.42], [1.1, 0]], lanes: [[0, 1], [0, 2], [1, 3], [2, 3], [1, 2], [3, 4], [3, 5], [4, 5], [3, 6], [3, 7], [6, 7], [6, 8], [7, 8]] },
        { n: 'split', pos: [[-1, 0], [-0.45, -1.0], [-0.45, 1.0], [0, -0.55], [0, 0.55], [0, 0], [0.45, -1.0], [0.45, 1.0], [1, 0]], lanes: [[0, 1], [0, 2], [1, 3], [2, 4], [1, 5], [2, 5], [3, 4], [3, 6], [4, 7], [5, 6], [5, 7], [6, 8], [7, 8], [3, 5], [4, 5]] },
      ];
      const sk = SK[Math.floor(r() * SK.length)];
      OC.skeleton = sk.n;
      const flipV = r() < 0.5 ? -1 : 1, stretch = 0.9 + r() * 0.25;
      sk.pos.forEach(([u, v], i) => {
        const home = i === 0 || i === 8;
        set(i, home ? null : bios[i % bios.length], u * stretch + j(home ? 0.04 : 0.1), v * flipV + j(0.12));
      });
      OC.LANES = sk.lanes.map(l => l.slice());
      // sometimes open one extra cross lane, mirrored in role, so routes differ between seeds of one skeleton
      if (r() < 0.4) { const extra = [[[1, 5], [6, 5]], [[4, 7], [4, 2]], [[1, 6], [2, 7]]][Math.floor(r() * 3)]; for (const [a, b] of extra) if (!OC.LANES.some(l => (l[0] === a && l[1] === b) || (l[0] === b && l[1] === a))) OC.LANES.push([a, b]); }
    }
    OC.ADJ = OC.PLANETS.map(() => []);
    for (const [a, b] of OC.LANES) { OC.ADJ[a].push(b); OC.ADJ[b].push(a); }
    OC.hops = OC.PLANETS.map((_, s) => {
      const d = OC.PLANETS.map(() => 99); d[s] = 0; const q = [s];
      while (q.length) { const a = q.shift(); for (const b of OC.ADJ[a]) if (d[b] > d[a] + 1) { d[b] = d[a] + 1; q.push(b); } }
      return d;
    });
    OC.terrain = OC.PLANETS.map(genTerrain);
    // each red home world is the mirror image of its blue twin, so colony fights start on equal ground
    for (const [a, b] of [[0, 8], [1, 6], [2, 7]]) OC.terrain[b] = mirrorT(OC.terrain[a]);
    OC.layout(!!OC.portrait);
  };
  OC.setMap(0);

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
    inf:     { dom: 'g', cost: 25,  hp: 80,  time: 4,  speed: 28, range: 150, dps: 1.6, str: 0.5, r: 20, from: 'barracks', name: 'Squad' },
    veh:     { dom: 'g', cost: 50,  hp: 160, time: 6,  speed: 40, range: 180, dps: 2.75, str: 1,  r: 17, from: 'factory', name: 'Tank' },
    arty:    { dom: 'g', cost: 60,  hp: 70,  time: 6.5, speed: 22, range: 320, dps: 3, str: 1, r: 16, from: 'factory', name: 'Artillery', vsB: 2 },
    corv:    { dom: 's', cost: 80,  hp: 240, time: 10, speed: 110, range: 520, dps: 5,  str: 1,   r: 34, from: 'shipyard', name: 'Corvette' },
    cruiser: { dom: 's', cost: 180, hp: 600, time: 16, speed: 70,  range: 620, dps: 10, str: 2.5, r: 58, from: 'shipyard', name: 'Cruiser' },
    frig:    { dom: 's', cost: 120, hp: 360, time: 12, speed: 90, range: 560, dps: 7, str: 1.6, r: 44, from: 'shipyard', name: 'Frigate' },
  };
})(window.OC);
