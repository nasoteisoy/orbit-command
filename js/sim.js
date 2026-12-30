(function (OC) {
  const { B, U, dist, clamp } = OC;
  const S = OC.Sim = {};
  let G; // state
  S.TUNE = { cmd: 1.3, idle: 0.97, wb: 0.12, up: 0.05, edge: 0.07, inc: [0.68, 0.79, 0.89], dmg: [0.85, 0.91, 0.95] };
  const fx = S.fx = [];
  S.events = [];
  const rnd = Math.random;
  const other = s => 1 - s;
  const id = () => G.nid++;

  // ---------- caches rebuilt each tick ----------
  let C = null;
  function cache() {
    const n = OC.PLANETS.length;
    C = { g: [], s: [], b: [], grid: [], byOff: {}, off: {}, grp: {}, str: [] };
    for (let i = 0; i < n; i++) { C.g.push([]); C.s.push([]); C.b.push([]); C.grid.push(new Map()); C.str.push({ g: [0, 0], s: [0, 0], d: [0, 0], gd: [0, 0] }); }
    for (const o of G.offs) { C.off[o.id] = o; C.byOff[o.id] = []; }
    for (const o of G.offs) if (o.up) C.byOff[o.up].push(o);
    for (const u of G.units) {
      const o = C.off[u.o];
      (C.grp[u.o] = C.grp[u.o] || []).push(u);
      if (o.p >= 0 && !o.tr) { const d = U[u.t].dom; C[d][o.p].push(u); C.str[o.p][d][u.s] += U[u.t].str * (0.4 + 0.6 * u.hp / U[u.t].hp); }
    }
    for (const b of G.blds) {
      const d = B[b.t]; C.b[b.p].push(b);
      if (d.dom === 'g') forCells(b, k => C.grid[b.p].set(k, b));
      if (d.dps && b.pr >= 1) C.str[b.p][d.dom === 's' ? 'd' : 'gd'][b.s] += d.dps / 5;
    }
  }
  S.cache = () => C;
  function forCells(b, f) { const n = B[b.t].size; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) f((b.cx + i) * 100 + b.cy + j, b.cx + i, b.cy + j); }
  const cellAt = (p, x, y) => C.grid[p].get(OC.cellI(x) * 100 + OC.cellI(y));
  S.cellAt = cellAt;

  // ---------- setup ----------
  const NAMES = [
    { g: ['Hale', 'Vos', 'Reyes', 'Okafor', 'Lind', 'Marsh', 'Ito', 'Brandt', 'Sato', 'Cole', 'Nadir', 'Falk', 'Ruiz', 'Ames', 'Pike', 'Dorn'], s: ['Kade', 'Vey', 'Sorel', 'Thane', 'Ivers', 'Quill', 'Rook', 'Dace', 'Mira', 'Holt', 'Juno', 'Brisk', 'Wren', 'Ash', 'Lowe', 'Tarn'] },
    { g: ['Vark', 'Draven', 'Skarn', 'Mordo', 'Krell', 'Zed', 'Grim', 'Rusk', 'Vex', 'Tor', 'Brakk', 'Hask', 'Morn', 'Ulf', 'Gor', 'Rax'], s: ['Malik', 'Sorin', 'Krynn', 'Voss', 'Zara', 'Nyx', 'Corv', 'Rhex', 'Onyx', 'Skar', 'Drax', 'Ix', 'Vael', 'Kor', 'Zyn', 'Hex'] },
  ];
  OC.RANK = { g: ['Grand Gen.', 'Gen.', 'Cpt.'], s: ['Grand Adm.', 'Adm.', 'Cmdr.'] };
  OC.RANK_I = { g: ['🎖️', '⭐', '🔰'], s: ['🎖️', '🌟', '🔰'] };
  S.title = o => OC.RANK[o.d][o.l] + ' ' + o.n;

  const EXTRA = [['Yara', 'Bex', 'Nils', 'Oren', 'Tamsin', 'Kerr', 'Sol', 'Imani', 'Dax', 'Pell', 'Noor', 'Beck', 'Lark', 'Teo', 'Ines', 'Cato', 'Mott', 'Rhea', 'Jory', 'Esme', 'Garr', 'Lio', 'Sana', 'Wick', 'Bryn', 'Zev', 'Oda', 'Finn'], ['Skel', 'Vorn', 'Tusk', 'Maug', 'Grel', 'Oz', 'Krag', 'Syth', 'Murg', 'Zhak', 'Ulk', 'Drae', 'Koth', 'Yrr', 'Grath', 'Skov', 'Vhal', 'Ruk', 'Threx', 'Nok', 'Azh', 'Brog', 'Cyr', 'Ekh', 'Fyr', 'Gax', 'Hurn', 'Isk', 'Jex']];
  function freshName(s, d, l) {
    const k = s + d + l; const i = G.ni[k] = (G.ni[k] || 0); G.ni[k]++;
    const list = l === 0 ? NAMES[s][d].slice(0, 1) : l === 1 ? NAMES[s][d].slice(1, 6) : NAMES[s][d].slice(6).concat(EXTRA[s]);
    const taken = new Set(G.offs.filter(o => o.s === s).map(o => o.n));
    for (let j = 0; j < list.length; j++) { const n = list[(i + j) % list.length]; if (!taken.has(n)) return n; }
    if (l === 1) for (const n of EXTRA[s]) if (!taken.has(n)) return n;
    return list[i % list.length] + ' ' + (2 + Math.floor(i / list.length));
  }
  // lasting personality. Space officers have their own flavours.
  OC.TRAIT = {
    bold: { i: '🦁', n: 'Bold' }, careful: { i: '🛡️', n: 'Careful' }, steady: { i: '🗿', n: 'Steady' }, clever: { i: '🦊', n: 'Clever' },
    hunter: { i: '🎯', n: 'Hunter' }, warden: { i: '🛰️', n: 'Warden' }, raider: { i: '☄️', n: 'Raider' },
  };
  function pickTrait(d, l) {
    const pool = d === 's' ? ['bold', 'careful', 'steady', 'hunter', 'warden', 'raider'] : ['bold', 'careful', 'steady', 'clever'];
    return pool[Math.floor(rnd() * pool.length)];
  }
  S.trait = o => OC.TRAIT[o && o.trait] || OC.TRAIT.steady;
  function mkOff(s, d, l, up) {
    const o = { id: id(), s, d, l, up, n: freshName(s, d, l), stance: null, num: 1 + G.offs.filter(q => q.s === s && q.d === d && q.l === l).length, xp: 0, tasks: [], p: -1, tr: null, next: rnd() * 3, rep: null, plan: null, seed: Math.floor(rnd() * 1e6), lost: 0, lostT: 0, st: 'idle', cool: {} };
    o.trait = pickTrait(d, l);
    G.offs.push(o); return o;
  }
  function mkUnit(t, o, x, y) {
    const u = { id: id(), t, s: o.s, o: o.id, x, y, a: o.s ? Math.PI : 0, hp: U[t].hp, org: 1, cd: rnd(), tx: x, ty: y, el: 0, mode: 'go' };
    G.units.push(u); return u;
  }
  function spawnAt(o, t, x, y, k) {
    const sp = U[t].dom === 'g' ? 48 : 130;
    return mkUnit(t, o, x + ((k % 3) - 1) * sp * (o.s ? -1 : 1), y + (Math.floor(k / 3) - 0.5) * sp);
  }
  function mkB(t, s, p, x, y, done) {
    const d = B[t]; const b = { id: id(), t, s, p, x, y, hp: d.hp, pr: done ? 1 : 0, q: [], qt: 0, cd: 0, a: 0 };
    if (d.dom === 'g') { const sn = S.snap(t, x, y); b.cx = sn.cx; b.cy = sn.cy; b.x = sn.x; b.y = sn.y; }
    G.blds.push(b); return b;
  }
  S.snap = function (t, x, y) {
    const d = B[t];
    if (d.dom === 'g') {
      const n = d.size, h = OC.GN / 2;
      const cx = Math.round(x / OC.CELL + h - n / 2), cy = Math.round(y / OC.CELL + h - n / 2);
      return { cx, cy, x: (cx - h + n / 2) * OC.CELL, y: (cy - h + n / 2) * OC.CELL };
    }
    const r = Math.hypot(x, y); let ring = 0;
    OC.RINGS.forEach((R, i) => { if (Math.abs(R - r) < Math.abs(OC.RINGS[ring] - r)) ring = i; });
    const N = [16, 20, 24][ring], R = OC.RINGS[ring];
    if (r < OC.ORB_IN - 150 || r > OC.ORB_OUT + 200) return { x, y, out: 1 };
    const a = Math.round(Math.atan2(y, x) / (6.2832 / N)) * (6.2832 / N);
    return { x: Math.cos(a) * R, y: Math.sin(a) * R };
  };

  function base(p, s, full) {
    // laid out in cells from the west edge, mirrored exactly for red
    // laid out around this side's home post, so bases follow the posts outward
    const sp = OC.terrain[p].spots[s ? OC.terrain[p].spots.length - 1 : 0];
    const put = (t, i, j) => { const n = B[t].size; const dx = (i + n / 2 - 4.5) * OC.CELL * (s ? -1 : 1); return mkB(t, s, p, sp.x + dx, sp.y + (j + n / 2) * OC.CELL, 1); };
    put('hq', 3, -1);
    put('barracks', 5, -4);
    for (let i = 6; i < 10; i++) put('road', i, 0);
    for (let j = -2; j <= 2; j++) if (j) put('wall', 8, j);
    put('turret', 7, -3); put('turret', 7, 3);
    if (full) { put('factory', 5, 2); put('mine', 2, -4); put('mine', 2, 3); put('shield', 6, -6); }
    else put('mine', 4, 3);
  }
  function orbitBase(p, s, list) {
    const a0 = s ? 0 : Math.PI;
    list.forEach((t, i) => { const a = a0 + (i - (list.length - 1) / 2) * 0.7, R = OC.RINGS[i % 2]; const sn = S.snap(t, Math.cos(a) * R, Math.sin(a) * R); mkB(t, s, p, sn.x, sn.y, 1); });
  }

  S.create = function (opts) {
    opts = opts || {};
    OC.setMap(opts.seed || 0);
    G = S.G = { v: 4, seed: opts.seed || 0, fog: [[], []], probes: [], cards: [], ccool: {}, dest: { g: 0, s: 0 }, wire: [], lastCard: 20, lastCall: 10, lastFall: 0, t: 0, nid: 1, cr: [600, 600], ni: {}, planets: [], blds: [], units: [], offs: [], tasks: [], feed: [], reinf: [], wave: [150, 150], tech: [{ g: 0, s: 0, e: 0 }, { g: 0, s: 0, e: 0 }], post: { g: 1, s: 1 }, ai: [5, 5], auto: [true, true], over: -1, stats: { kills: [0, 0], built: [0, 0] }, speed: 1, inc: [0, 0], diff: opts.diff == null ? 1 : opts.diff };
    const own = [0, 0, 0, -1, -1, -1, 1, 1, 1];
    OC.PLANETS.forEach((P, i) => G.planets.push({ own: own[i], spots: OC.terrain[i].spots.map((q, k) => ({ x: q.x, y: q.y, n: q.n, own: own[i], c: own[i] < 0 ? 0 : own[i] ? -1 : 1 })), heat: { g: 0, s: 0 }, bomb: [0, 0], flip: 0 }));
    // contested fronts
    for (const p of [3, 4, 5]) { const pl = G.planets[p]; pl.spots[0].own = 0; pl.spots[0].c = 1; const L = pl.spots[pl.spots.length - 1]; L.own = 1; L.c = -1; }
    for (const s of [0, 1]) {
      const home = s ? 8 : 0, c1 = s ? 6 : 1, c2 = s ? 7 : 2;
      base(home, s, 1); base(c1, s, 0); base(c2, s, 0);
      orbitBase(home, s, ['station', 'shipyard', 'harvester', 'platform']);
      orbitBase(c1, s, ['shipyard', 'platform']);
      orbitBase(c2, s, ['harvester', 'platform']);
      for (const p of [3, 4, 5]) { base(p, s, p === 3); orbitBase(p, s, ['platform']); }
      const fronts = [3, 4, 5, home];
      for (const d of ['g', 's']) {
        const m = mkOff(s, d, 0, 0);
        fronts.forEach((p, gi) => {
          const gen = mkOff(s, d, 1, m.id); gen.p = p; gen.prev = 'Aattack' + p; gen.tasks = [{ key: gen.prev, k: 'attack', p, x: null, y: null }];
          const nc = d === 'g' ? 3 : 2;
          for (let k = 0; k < nc; k++) {
            const cp = mkOff(s, d, 2, gen.id); cp.p = p;
            const I = 'inf', Vh = 'veh';
            const comp = d === 'g' ? (p === 3 ? [I, I, I, I, k === 2 ? 'arty' : Vh].concat(k === 1 ? [Vh] : []) : p === home ? [I, I, I, I, Vh] : [I, I, I, I, Vh].concat(k === 1 ? [Vh] : [])) : (p === 3 ? ['corv', 'corv', 'cruiser'] : ['corv', 'corv']);
            const dir = s ? -1 : 1;
            comp.forEach((t, i) => {
              if (d === 'g') spawnAt(cp, t, -dir * (k === 1 ? 470 : 400), (k - 1) * 300, i);
              else { const a = s ? (k ? 0.8 : -0.8) : Math.PI - (k ? 0.8 : -0.8); spawnAt(cp, t, Math.cos(a) * 1700, Math.sin(a) * 1700, i); }
            });
          }
        });
      }
    }
    // colony garrisons: each side keeps a small guard on its two colonies, so raids there become fights
    for (const s of [0, 1]) {
      const m = G.offs.find(o => o.s === s && o.d === 'g' && o.l === 0);
      const gens = G.offs.filter(o => o.up === m.id);
      const host = gens.find(k => k.p === (s ? 8 : 0)) || gens[0];
      for (const p of s ? [6, 7] : [1, 2]) {
        const cp = mkOff(s, 'g', 2, host.id); cp.p = p; cp.dest = p; cp.guard = p;
        const hq = G.blds.find(b => b.p === p && b.s === s && b.t === 'hq');
        const hx = hq ? hq.x : (s ? 470 : -470), hy = hq ? hq.y : 0;
        for (let i = 0; i < 3; i++) { const u = spawnAt(cp, i === 2 ? 'veh' : 'inf', hx + (s ? -110 : 110), hy, i); fixPos(u); }
      }
      const sm = G.offs.find(o => o.s === s && o.d === 's' && o.l === 0);
      const sgens = G.offs.filter(o => o.up === sm.id);
      const shost = sgens.find(k => k.p === (s ? 8 : 0)) || sgens[0];
      for (const p of s ? [6, 7] : [1, 2]) {
        const cp = mkOff(s, 's', 2, shost.id); cp.p = p; cp.dest = p; cp.guard = p;
        for (let i = 0; i < 2; i++) spawnAt(cp, 'corv', (s ? 1 : -1) * 1700, (i - 0.5) * 160, i);
      }
    }
    // drop rocks conflicts: remove overlapping buildings later placed
    const seen = new Set();
    G.blds = G.blds.filter(b => { if (B[b.t].dom !== 'g') return true; let ok = Math.hypot(b.x, b.y) < OC.BUILD_R + 20; const ks = []; forCells(b, k => { ks.push(b.p + ':' + k); if (seen.has(b.p + ':' + k)) ok = false; }); if (ok) ks.forEach(k => seen.add(k)); return ok; });
    cache(); supply(); initFog();
    for (const o of G.offs) if (o.l === 0) think(o, true);
    S.rollupAll();
    return G;
  };
  S.load = function (st) { OC.setMap(st.seed || 0); G = S.G = st; for (const o of G.offs) if (!o.trait) o.trait = pickTrait(o.d, o.l); G.pulses = G.pulses || []; hist = [[], []]; G.reinf = G.reinf || []; G.tech = G.tech || [{ g: 0, s: 0, e: 0 }, { g: 0, s: 0, e: 0 }]; G.post = G.post || { g: 1, s: 1 }; G.wave = G.wave || [0, G.t + 120]; fx.length = 0; cache(); supply(); };

  // ---------- queries ----------
  S.kids = o => C.byOff[o.id] || [];
  S.unitsOf = function (o) { if (o.l === 2) return C.grp[o.id] || []; let r = []; for (const k of S.kids(o)) r = r.concat(S.unitsOf(k)); return r; };
  S.master = (s, d) => G.offs.find(o => o.s === s && o.d === d && o.l === 0);
  S.off = i => C.off[i];
  const ustr = u => U[u.t].str * (0.4 + 0.6 * u.hp / U[u.t].hp);
  S.strength = o => { if (o.l === 2) { const g = C.grp[o.id]; let a = 0; if (g) for (const u of g) a += ustr(u); return a; } let a = 0; for (const k of S.kids(o)) if (k.guard == null) a += S.strength(k); return a; };
  S.force = (p, d, s) => C.str[p][d][s] + (d === 's' ? C.str[p].d[s] : 0);
  S.orbitCtl = p => { const a = S.force(p, 's', 0), b = S.force(p, 's', 1); return a > 0.2 && b < 0.2 ? 0 : b > 0.2 && a < 0.2 ? 1 : -1; };
  // landings are denied only while enemy warships dominate the orbit
  S.denied = (p, s) => C.str[p].s[other(s)] > 0.5 && C.str[p].s[other(s)] > C.str[p].s[s];
  S.leaves = o => o.l === 2 ? [o] : S.kids(o).flatMap(S.leaves);
  function center(list) { let x = 0, y = 0; for (const u of list) { x += u.x; y += u.y; } return list.length ? { x: x / list.length, y: y / list.length } : { x: 0, y: 0 }; }
  S.center = center;
  S.where = function (o) { // planet where most of this officer is
    if (o.l === 2) return o.tr ? o.tr.to : o.p;
    const c = {}; let best = o.p, bn = 0;
    for (const l of S.leaves(o)) { const n = (C.grp[l.id] || []).length; if (!n) continue; const p = l.tr ? l.dest : l.p; c[p] = (c[p] || 0) + n; if (c[p] > bn) { bn = c[p]; best = p; } }
    return best;
  };

  // ---------- building ----------
  S.canBuildOn = function (s, p, d) {
    const pl = G.planets[p];
    if (pl.own === s) return true;
    if (d === 'g') return pl.spots.some(q => q.own === s) && C.b[p].some(b => b.s === s && b.t === 'hq') || (pl.own < 0 && C.str[p].g[s] > 0);
    return S.orbitCtl(p) === s || (pl.own < 0 && C.b[p].some(b => b.s === s));
  };
  S.valid = function (t, s, p, x, y) {
    const d = B[t], sn = S.snap(t, x, y);
    if (!S.canBuildOn(s, p, d.dom)) return false;
    if (d.dom === 'g') {
      let ok = true;
      forCells({ t, cx: sn.cx, cy: sn.cy }, (k, i, j) => {
        const cx = OC.cellC(i), cy = OC.cellC(j);
        if (Math.hypot(cx, cy) > OC.BUILD_R || C.grid[p].has(k)) ok = false;
        for (const r of OC.terrain[p].rocks) if (dist(cx, cy, r.x, r.y) < r.r + 15) ok = false;
      });
      if (!ok) return false;
      if (G.planets[p].own !== s) { // contested: stay on your half, near your foothold
        const mine = G.planets[p].spots.filter(q => q.own === s);
        if (!mine.some(q => dist(q.x, q.y, sn.x, sn.y) < 520)) return false;
        if (C.b[p].some(b => b.s !== s && B[b.t].dom === 'g' && b.t !== 'road' && dist(b.x, b.y, sn.x, sn.y) < 200)) return false;
      }
      return true;
    }
    if (sn.out) return false;
    return !C.b[p].some(b => B[b.t].dom === 's' && dist(b.x, b.y, sn.x, sn.y) < (b.s === s ? B[b.t].r + d.r + 40 : 700));
  };
  S.build = function (t, s, p, x, y) {
    const d = B[t];
    if (G.cr[s] < d.cost || !S.valid(t, s, p, x, y)) return null;
    const sn = S.snap(t, x, y);
    G.cr[s] -= d.cost; G.stats.built[s]++;
    const b = mkB(t, s, p, sn.x, sn.y, 0); b.hp = d.hp * 0.3;
    cache(); return b;
  };
  S.lineCells = function (x0, y0, x1, y1) {
    let i = OC.cellI(x0), j = OC.cellI(y0); const i1 = OC.cellI(x1), j1 = OC.cellI(y1); const out = [[i, j]];
    while ((i !== i1 || j !== j1) && out.length < 30) {
      const ex = Math.abs(i1 - i), ey = Math.abs(j1 - j);
      // 4-connected so walls have no diagonal gaps
      const tx = (i - OC.cellI(x0)), ty = (j - OC.cellI(y0)), DX = i1 - OC.cellI(x0), DY = j1 - OC.cellI(y0);
      if (ex && (!ey || Math.abs((tx + Math.sign(DX)) * DY - ty * DX) <= Math.abs(tx * DY - (ty + Math.sign(DY)) * DX))) i += Math.sign(DX); else j += Math.sign(DY);
      out.push([i, j]);
    }
    return out.map(([a, b]) => ({ x: OC.cellC(a), y: OC.cellC(b) }));
  };
  S.sell = function (b) { if (b.t === 'hq') return; G.cr[b.s] += Math.round(B[b.t].cost * 0.5); for (const q of b.q) G.cr[b.s] += U[q].cost; b.hp = 0; b.sold = 1; cleanup(); };
  S.producer = function (t, s, p) {
    let best = null;
    for (const b of C.b[p]) if (b.s === s && b.t === U[t].from && b.pr >= 1 && b.q.length < qmax(b) && (!best || b.q.length < best.q.length)) best = b;
    return best;
  };
  const qmax = b => B[b.t].dom === 'g' ? 8 : 5;
  S.train = function (t, s, p, b, to) {
    b = b || S.producer(t, s, p);
    if (!b || b.q.length >= qmax(b) || G.cr[s] < U[t].cost || S.used(s) + U[t].str > S.cap(s)) return false;
    G.cr[s] -= U[t].cost; b.q.push(t); b.to = b.to || []; b.to[b.q.length - 1] = to || 0; return true;
  };
  S.cap = s => 68 + 4 * G.planets.filter(p => p.own === s).length + 3 * Math.max(0, -lead(s) - 1);
  S.used = s => { let n = 0; for (const u of G.units) if (u.s === s) n += U[u.t].str; for (const b of G.blds) if (b.s === s) for (const q of b.q) n += U[q].str; for (const r of G.reinf || []) if (r.s === s) n += U[r.t].str; return n; };
  S.techCost = (s, k) => [400, 800, 1400, 2200, 3200][G.tech[s][k]] || 0;
  S.research = (s, k) => { const c = S.techCost(s, k); if (!c || G.cr[s] < c) return false; G.cr[s] -= c; G.tech[s][k]++; return true; };
  S.setPost = (d, v) => { G.post[d] = v; const m = S.master(0, d); m.cool = {}; S.say(m, ['🐢', '⚖️', '🔥'][v], ['digging in, holding our worlds', 'balanced posture', 'all-out attack'][v], -1, d, 3); for (const k of S.kids(m)) k.stance = null; think(m, true); };
  const post = (s, d) => s === 0 ? G.post[d] : 1;
  const lead = s => G.planets.reduce((a, p) => a + (p.own === s ? 1 : p.own === 1 - s ? -1 : 0), 0);
  S.stance = o => { if (!o) return 1; if (o.l === 2) o = C.off[o.up]; return o.l === 1 && o.stance != null ? o.stance : post(o.s, o.d); };
  S.setStance = (o, v) => { if (o.l === 0) return S.setPost(o.d, v); o.stance = v; o.call = null; S.say(o, ['🐢', '⚖️', '🔥'][v], ['digging in', 'steady as planned', 'pressing the attack'][v], S.where(o), o.d, 3); think(o, true); };
  S.setDest = (d, oid) => { G.dest[d] = oid || 0; };
  const onRoad = b => { const n = B[b.t].size; for (let i = -1; i <= n; i++) for (let j = -1; j <= n; j++) { const c = C.grid[b.p].get((b.cx + i) * 100 + b.cy + j); if (c && c.t === 'road' && c.pr >= 1) return true; } return false; };

  const CAPN = { g: 8, s: 7 }, MAXK = { g: 4, s: 3 };
  function sendTo(t, gen, p, x, y) {
    const d = gen.d, s = gen.s, cnt = o => (C.grp[o.id] || []).length + G.reinf.filter(r => r.o === o.id).length;
    let kids = S.kids(gen).filter(k => k.guard == null).sort((a, b) => (cnt(b) > 0) - (cnt(a) > 0) || cnt(a) - cnt(b));
    let o = kids[0];
    if (!o) { o = mkOff(s, d, 2, gen.id); o.p = p; o.dest = p; cache(); }
    if (o && cnt(o) >= CAPN[d]) { const e = kids.find(k => !cnt(k)); if (e) o = e; else if (kids.length < MAXK[d]) { const at = cnt(o) ? (o.dest == null ? o.p : o.dest) : p; o = mkOff(s, d, 2, gen.id); o.p = at; o.dest = at; cache(); } }
    if (!cnt(o)) { const w = S.strength(gen) ? S.where(gen) : p; o.p = w; o.dest = w; o.tr = null; o.wait = 0; o.fall = 0; o.emb = 0; o.tasks = []; if (!S.strength(gen)) gen.tasks = []; }
    const to = o.dest == null ? o.p : o.dest;
    if (o.p === p && !o.tr && to === p) return join(t, o, x, y);
    G.reinf.push({ t, s, o: o.id, from: p, t0: G.t, at: G.t + 6 + 10 * OC.hops[p][to] });
    if (s === 0) S.say(gen, '➕', 'reinforcements en route to ' + PN(to), to, d);
    return null;
  }
  function recruit(t, s, p, x, y, to) {
    const d = U[t].dom, full = CAPN[d];
    const pick = C.off[to || (s === 0 ? G.dest[d] : 0)];
    if (pick) return sendTo(t, pick, p, x, y);
    const caps = G.offs.filter(o => o.s === s && o.d === d && o.l === 2 && o.guard == null);
    const cnt = o => (C.grp[o.id] || []).length;
    const here = caps.filter(o => o.p === p && !o.tr && (o.dest == null || o.dest === p || !cnt(o))).sort((a, b) => cnt(a) - cnt(b));
    let o = here[0];
    if (o && S.strength(C.off[o.up]) > S.strength(S.master(s, d)) / 4 + 5) o = null, here.length = 0;
    const isFull = !o && caps.some(c => c.p === p && !c.tr && cnt(c));
    if (!isFull && (!o || cnt(o) >= full)) {
      const empty = caps.filter(o => !cnt(o) && !G.reinf.some(r => r.o === o.id)).sort((a, b) => S.strength(C.off[a.up]) - S.strength(C.off[b.up]))[0];
      if (empty) { o = empty; o.p = p; o.tr = null; o.dest = p; o.wait = 0; o.fall = 0; o.emb = 0; o.tasks = []; const gen = C.off[o.up]; if (!S.strength(gen)) gen.tasks = []; }
      else if (!o || cnt(o) >= full + 2) {
        const gens = S.kids(S.master(s, d)).slice().sort((a, b) => (S.where(b) === p) - (S.where(a) === p) || S.kids(a).length - S.kids(b).length);
        const gen = gens.find(g => S.kids(g).length < MAXK[d] && (S.where(g) === p || S.strength(g) < 3));
        if (gen && !o) { o = mkOff(s, d, 2, gen.id); o.p = p; o.dest = p; cache(); }
      }
    }
    if (!o || cnt(o) >= full + 3) {
      // no room here: ferry the reinforcement to the front that needs it most
      const tgt = caps.slice().sort((a, b) => need(b) - need(a))[0];
      const tp = tgt.dest == null ? tgt.p : tgt.dest;
      G.reinf.push({ t, s, o: tgt.id, from: p, t0: G.t, at: G.t + 8 + 14 * OC.hops[p][tp] });
      if (s === 0 && !G.qm) S.say(C.off[tgt.up], '➕', 'reinforcements en route to ' + PN(tp), tp, d);
      return null;
    }
    return join(t, o, x, y);
  }
  const need = o => { const n = ((C.grp[o.id] || []).length + G.reinf.filter(r => r.o === o.id).length) * (o.d === 'g' ? 0.6 : 1); const gt = C.off[o.up].tasks[0]; return -S.strength(C.off[o.up]) - n * 2 + (gt && gt.src ? (gt.prio > 1 ? 8 : 3) : 0); };
  function join(t, o, x, y) {
    const u = spawnAt(o, t, x, y, (C.grp[o.id] || []).length % 6);
    if (U[t].dom === 'g') { fixPos(u); unstick(o.p, u); u.fresh = G.t; }
    o.next = 0; const gen = C.off[o.up]; gen.next = Math.min(gen.next, G.t + 1);
    if (!gen.tasks[0]) S.master(o.s, o.d).next = G.t;
    cache(); return u;
  }
  // scouts mark targets: +15% damage on that world for a minute
  function intel() {
    for (const o of G.offs) {
      if (o.l !== 2 || o.tr || !o.tasks[0] || o.tasks[0].k !== 'scout' || o.tasks[0].p !== o.p || !C.grp[o.id]) continue;
      const pl = G.planets[o.p]; pl.intel = pl.intel || [0, 0];
      if (pl.intel[o.s] < G.t) S.say(C.off[o.up], '🎯', PN(o.p) + ' scouted, targets marked', o.p, o.d, 1);
      pl.intel[o.s] = G.t + 60;
    }
  }
  // direction on the local map that the lane from `from` arrives by
  function laneAngle(p, from, s) {
    if (from == null || from === p || from < 0) return s ? 0 : Math.PI;
    const nb = OC.nextHop(p, from), A = OC.pos[nb], Bp = OC.pos[p];
    return Math.atan2(A.y - Bp.y, A.x - Bp.x);
  }
  function deliver() {
    if (!G.reinf.length) return;
    G.reinf = G.reinf.filter(r => {
      if (G.t < r.at) return true;
      const o = C.off[r.o]; if (!o) return false; if (o.tr) return true;
      const p = o.p, us = C.grp[o.id];
      let c, kind;
      if (o.d === 's') { // ships fly in from the lane they came by
        const a = laneAngle(p, r.from, o.s); c = { x: Math.cos(a) * 2150, y: Math.sin(a) * 2150 }; kind = 'ship';
      } else {
        const base = C.b[p].find(b => b.s === o.s && (b.t === 'barracks' || b.t === 'hq'));
        if (base && (r.from == null || r.from === p)) { c = { x: base.x + (o.s ? -100 : 100), y: base.y + 20 }; kind = 'base'; }
        else if (base && G.planets[p].own === o.s) { c = { x: base.x + (o.s ? -100 : 100), y: base.y + 20 }; kind = 'base'; }
        else { // no base of ours: dropship lands at a landing zone away from the fight, then they march to their officer
          const a = laneAngle(p, r.from, o.s);
          const spots = G.planets[p].spots.filter(q => q.own === o.s);
          const lz = spots.sort((x, y) => Math.hypot(x.x, x.y) - Math.hypot(y.x, y.y)).pop();
          c = lz ? { x: lz.x, y: lz.y } : { x: Math.cos(a) * 640, y: Math.sin(a) * 640 };
          kind = 'drop';
        }
      }
      const u = join(r.t, o, c.x, c.y);
      if (u) { u.arrive = kind; fx.push({ k: kind === 'drop' ? 'land' : kind === 'base' ? 'exit' : 'warp', d: o.d, p, x: u.x, y: u.y, s: o.s, t: 0, T: kind === 'drop' ? 2.4 : 1.6 }); }
      return false;
    });
  }
  function fixPos(u) { const r = Math.hypot(u.x, u.y); if (r > 830) { u.x *= 830 / r; u.y *= 830 / r; } }
  const rockAt = (p, x, y) => { const R = OC.terrain[p].rocks; for (let i = 0; i < R.length; i++) { const r = R[i], dx = x - r.x, dy = y - r.y; if (dx * dx + dy * dy < r.r * r.r) return r; } return null; };
  function unstick(p, u) {
    if (!rockAt(p, u.x, u.y)) return;
    for (let r = 30; r < 400; r += 30) for (let a = 0; a < 6.28; a += 0.5) { const x = u.x + Math.cos(a) * r, y = u.y + Math.sin(a) * r; if (Math.hypot(x, y) < 800 && !rockAt(p, x, y)) { u.x = x; u.y = y; return; } }
  }

  // ---------- fog of war ----------
  // Each side keeps a last-known picture per planet. Reports climb the chain with a delay per level.
  let hist = [[], []];
  S.PROBE = 40;
  const sightR = p => 400 * OC.bio(p).sight;
  const probed = (s, p) => G.probes.some(q => q.s === s && q.p === p && G.t >= q.at);
  function eyes(s, p, d) { // 2 = full view, 1 = partial, 0 = blind
    const pl = G.planets[p], st = C.str[p];
    if (pl.own === s || probed(s, p) || (pl.intel && pl.intel[s] > G.t)) return 2;
    const hasB = C.b[p].some(b => b.s === s && B[b.t].dom === d && b.t !== 'road');
    if (d === 's') return st.s[s] > 0 || hasB ? 2 : st.g[s] > 0 ? 1 : 0;
    return st.g[s] > 0 || hasB ? 1 : 0;
  }
  function seenUnits(s, p) {
    const mine = C.g[p].filter(u => u.s === s), R = sightR(p), R2 = R * R;
    const bl = C.b[p].filter(b => b.s === s && B[b.t].dom === 'g' && !B[b.t].line);
    return C.g[p].filter(u => u.s !== s && (mine.some(v => (v.x - u.x) ** 2 + (v.y - u.y) ** 2 < R2) || bl.some(v => (v.x - u.x) ** 2 + (v.y - u.y) ** 2 < 90000)));
  }
  function observe(s, p, d) {
    const e = other(s), f = G.fog[s][p][d], v = eyes(s, p, d);
    f.v = v;
    if (!v) return;
    const list = C[d][p].filter(u => u.s === e);
    if (v === 2) { f.str = S.force(p, d, e); f.n = list.length; f.t = G.t; f.full = 1; f.kt = G.t; f.gh = list.map(u => [Math.round(u.x), Math.round(u.y)]); return; }
    if (d === 's') { f.str = S.force(p, d, e); f.n = list.length; f.t = G.t; f.full = 0; f.gh = null; return; }
    const seen = seenUnits(s, p);
    const str = seen.reduce((a, u) => a + ustr(u), 0);
    // remember what slipped out of view for a while
    if (f.kt == null) f.kt = f.t;
    const keep = f.t >= 0 && G.t - f.kt < 40 && f.n > seen.length;
    if (keep) { f.str = Math.max(str, f.str * 0.97); f.n = Math.max(seen.length, Math.round(f.n * 0.97)); }
    else { f.str = str; f.n = seen.length; f.kt = G.t; }
    if (seen.length >= f.n) f.kt = G.t;
    f.t = G.t; f.full = 0;
    f.gh = seen.map(u => [Math.round(u.x), Math.round(u.y)]);
  }
  // last-known enemy buildings and ownership, updated only while this side can see the planet
  function observeStatic(s, p) {
    const f = G.fog[s][p], pl = G.planets[p];
    const vg = eyes(s, p, 'g'), vs = eyes(s, p, 's');
    if (pl.own === s || vg === 2 || vs === 2 || probed(s, p)) {
      f.own = pl.own; f.sp = pl.spots.map(q => q.own); f.ot = G.t;
      f.bl = C.b[p].filter(b => b.s !== s).map(b => [b.id, b.t, Math.round(b.x), Math.round(b.y), b.s]);
      f.bv = 1; return;
    }
    if (vg === 1) {
      // partial: only buildings near our troops or buildings, and only the spots we can see
      const mine = C.g[p].filter(u => u.s === s), R = sightR(p);
      const bl = C.b[p].filter(b => b.s === s && B[b.t].dom === 'g');
      const canSee = (x, y) => mine.some(v => dist(v.x, v.y, x, y) < R) || bl.some(v => dist(v.x, v.y, x, y) < 320);
      const prev = (f.bl || []).filter(k => !canSee(k[2], k[3]) && C.b[p].some(b => b.id === k[0]));
      const now = C.b[p].filter(b => b.s !== s && B[b.t].dom === 'g' && canSee(b.x, b.y)).map(b => [b.id, b.t, Math.round(b.x), Math.round(b.y), b.s]);
      f.bl = prev.concat(now); f.bv = 1;
      f.sp = f.sp || pl.spots.map(() => -2);
      pl.spots.forEach((q, i) => { if (canSee(q.x, q.y)) f.sp[i] = q.own; });
    }
  }
  // what side s believes about a building: 2 seen now, 1 remembered, 0 unknown
  S.bldVis = function (b) {
    if (b.s === 0 || S.omni) return 2;
    const f = G.fog[0][b.p]; if (!f) return 2;
    const d = B[b.t].dom;
    if (G.planets[b.p].own === 0 || eyes(0, b.p, d) === 2 || probed(0, b.p)) return 2;
    if (d === 'g' && eyes(0, b.p, 'g') === 1) {
      const mine = C.g[b.p].filter(u => !u.s), R = sightR(b.p);
      const bl = C.b[b.p].filter(q => !q.s && B[q.t].dom === 'g');
      if (mine.some(v => dist(v.x, v.y, b.x, b.y) < R) || bl.some(v => dist(v.x, v.y, b.x, b.y) < 320)) return 2;
    }
    return (f.bl || []).some(k => k[0] === b.id) ? 1 : 0;
  };
  S.knownOwn = function (p) {
    const f = G.fog[0][p]; if (!f || S.omni) return G.planets[p].own;
    if (G.planets[p].own === 0 || eyes(0, p, 'g') > 0 || eyes(0, p, 's') > 0 || probed(0, p)) return G.planets[p].own;
    return f.own == null ? G.planets[p].own : f.own;
  };
  S.knownSpot = function (p, i) {
    const f = G.fog[0][p]; if (!f || S.omni) return G.planets[p].spots[i].own;
    if (G.planets[p].own === 0 || eyes(0, p, 'g') === 2 || probed(0, p)) return G.planets[p].spots[i].own;
    if (f.sp && f.sp[i] != null && f.sp[i] !== -2) return f.sp[i];
    return eyes(0, p, 'g') > 0 ? G.planets[p].spots[i].own : -1;
  };
  S.ghostBlds = function (p) {
    const f = G.fog[0][p]; if (!f || !f.bl) return [];
    return f.bl.filter(k => { const b = G.blds.find(b => b.id === k[0]); return !b || S.bldVis(b) !== 2; }).map(k => ({ t: k[1], x: k[2], y: k[3], s: k[4], gone: !G.blds.some(b => b.id === k[0]) }));
  };
  function initFog() {
    hist = [[], []];
    for (const s of [0, 1]) G.fog[s] = G.planets.map((pl, p) => {
      const f = { g: { str: 0, n: 0, t: -1, v: 0 }, s: { str: 0, n: 0, t: -1, v: 0 }, own: pl.own, sp: pl.spots.map(q => q.own) };
      // pre-war briefing on the neighbouring enemy worlds
      if (pl.own === other(s) && p !== 0 && p !== 8) for (const d of ['g', 's']) { f[d].str = S.force(p, d, other(s)); f[d].n = C[d][p].length; f[d].t = 0; }
      return f;
    });
    sense();
  }
  function sense() {
    G.probes = G.probes.filter(q => {
      if (G.t >= q.at && !q.on) { q.on = 1; if (q.s === 0) { const n = C.g[q.p].filter(u => u.s).length + C.s[q.p].filter(u => u.s).length; S.say(S.master(0, 's'), '👁️', 'probe at ' + PN(q.p) + ': ' + n + ' enemy', q.p, 's', 3); } }
      return G.t < q.at + 30;
    });
    for (const s of [0, 1]) for (let p = 0; p < G.planets.length; p++) {
      const h = hist[s][p] = hist[s][p] || [];
      const row = { t: G.t };
      for (const d of ['g', 's']) { observe(s, p, d); const f = G.fog[s][p][d]; row[d] = { str: f.str, n: f.n, t: f.t, v: f.v, full: f.full }; }
      observeStatic(s, p);
      h.push(row); if (h.length > 40) h.shift();
    }
    vis = {};
  }
  // seconds a report needs to reach this level of command
  S.delay = (s, p, l) => l === 2 ? 0 : l === 1 ? 4 : 8 + 4 * OC.hops[s ? 8 : 0][p];
  // What side s believes about the enemy at planet p, as known at command level l (0 master .. 2 field)
  S.known = function (s, p, d, l) {
    l = l == null ? 0 : l;
    const h = hist[s][p]; let f = G.fog[s][p][d];
    const lag = S.delay(s, p, l);
    if (lag && h && h.length) { f = h[0][d]; for (let i = h.length - 1; i >= 0; i--) if (h[i].t <= G.t - lag) { f = h[i][d]; break; } }
    if (f.t < 0) return { unk: 1, str: 0, n: 0, age: 0, live: 0, sure: 0, est: G.planets[p].own === other(s) ? (d === 'g' ? 5 : 4) : 0 };
    const age = Math.max(0, G.t - f.t), live = f.v > 0 && age <= lag + 2.5;
    const sure = clamp((f.full ? 1 : 0.8) - Math.max(0, age - lag) / 240, 0.1, 1);
    return { unk: 0, str: f.str, n: f.n, age, live, sure, est: f.str, full: f.full };
  };
  S.age = a => a < 60 ? Math.max(1, Math.round(a / 5) * 5) + 's' : Math.floor(a / 60) + 'm';
  S.intelText = k => k.unk ? '? enemy' : (k.live && k.age < 6 && k.full ? '' : '~') + Math.round(k.n) + ' enemy' + (k.age >= 6 ? ' (' + S.age(k.age) + ' old)' : '');
  const est = (s, p, d) => S.known(s, p, d, 0).est;
  const estDenied = (s, p) => { const k = S.known(s, p, 's', 0); return k.est > 2 && k.est > S.force(p, 's', s) && (k.unk || !k.live || S.denied(p, s)); };
  S.probe = function (s, p) {
    if (G.cr[s] < S.PROBE || G.probes.some(q => q.s === s && q.p === p)) return false;
    G.cr[s] -= S.PROBE;
    let h = 4; G.planets.forEach((pl, i) => { if (pl.own === s) h = Math.min(h, OC.hops[i][p]); });
    G.probes.push({ s, p, at: G.t + 3 + 3 * h }); return true;
  };
  S.probing = p => G.probes.find(q => q.s === 0 && q.p === p);
  // per-unit visibility for drawing
  let vis = {};
  S.sees = function (p, d, u) {
    if (!u.s || S.omni) return true;
    const f = G.fog[0][p][d];
    const so = C.off[u.o], stl = so && (so.stl || (C.off[so.up] && C.off[so.up].stl));
    if (stl && (stl.m === 'hide' || (stl.m === 'ambush' && !stl.sprung)) && !(u.shot && G.t - u.shot < 2) && !(u.hit && G.t - u.hit < 2)) {
      // hidden: only seen by our units close by
      const near = C[d][p].some(q => q.s === 0 && dist(q.x, q.y, u.x, u.y) < (d === 'g' ? 170 : 900));
      if (!near) return false;
    }
    if (d === 's') return f.v > 0;
    if (f.v === 2) return true;
    if (!f.v) return false;
    const set = vis[p] = vis[p] || new Set(seenUnits(0, p).map(x => x.id));
    return set.has(u.id) || (u.hit && G.t - u.hit < 2);
  };
  S.seesMove = o => !o.s || S.omni || [o.tr.from, o.tr.to].some(p => G.fog[0][p].s.v > 0 || G.fog[0][p].g.v > 0);
  function aiProbe(s) {
    if (G.cr[s] < 200 || G.probes.some(q => q.s === s)) return;
    const c = G.planets.map((_, i) => i).filter(i => G.planets[i].own !== s && OC.ADJ[i].some(n => G.planets[n].own === s) && S.known(s, i, 'g', 2).sure < 0.4);
    if (c.length && rnd() < 0.05) S.probe(s, c[Math.floor(rnd() * c.length)]);
  }

  // ---------- feed ----------
  // imp: 0 chatter, 1 notable, 2 major, 3 instant reply to the player
  S.say = function (o, icon, text, p, d, imp) {
    if (o.s !== 0) return;
    imp = imp || 0;
    const key = icon + (p == null ? '' : p);
    const cd = imp > 1 ? 1 : imp ? 30 : 70;
    if (o.cool[key] != null && G.t - o.cool[key] < cd) return;
    o.cool[key] = G.t;
    (o.log = o.log || []).push({ t: G.t, icon, text }); if (o.log.length > 6) o.log.shift();
    o.bub = { icon, t: G.t };
    G.fc = G.fc || {};
    const gk = icon + p;
    // merge repeats into the line already on screen
    const prev = imp <= 1 && G.feed.slice(-8).reverse().find(e => e.icon === icon && e.p === p && G.t - e.t < 45);
    if (prev) { prev.n = (prev.n || 1) + 1; S.events.push({ merge: prev }); return; }
    if (imp <= 1) {
      if (G.fc[gk] != null && G.t - G.fc[gk] < (icon === '🆘' || icon === '❌' ? 75 : imp ? 25 : 60)) return;
      if (G.t - (G.fl || -99) < (imp ? 9 : 16)) return;
      if (!imp && G.fc['i' + icon] != null && G.t - G.fc['i' + icon] < 25) return;
    }
    G.fc[gk] = G.t; G.fc['i' + icon] = G.t; G.fl = G.t;
    const e = { id: id(), t: G.t, o: o.id, who: S.title(o), l: o.l, icon, text, p: p == null ? -1 : p, d: d || o.d, imp: Math.min(2, imp), n: 1 };
    // field reports climb the chain before reaching the player
    const lag = imp === 3 || o.l === 0 ? 0 : o.l === 2 ? 5 : 2.5;
    if (lag) G.wire.push({ at: G.t + lag, e }); else post1(e);
  };
  // a report climbing the chain, or an order going down it, shown as a pulse on the tree
  S.pulse = function (from, to, kind) {
    if (!from || !to || from.s !== 0) return;
    G.pulses = G.pulses || [];
    G.pulses.push({ a: from.id, b: to.id, k: kind, t: G.t });
    if (G.pulses.length > 30) G.pulses.shift();
  };
  function post1(e) { e.at = G.t; G.feed.push(e); if (G.feed.length > 50) G.feed.shift(); S.events.push(e); if (S.events.length > 80) S.events.splice(0, 40); }
  function wire() { if (!G.wire.length) return; G.wire = G.wire.filter(w => { if (G.t < w.at) return true; post1(w.e); return false; }); }
  const PN = p => OC.PLANETS[p].name;
  function spotName(p, x, y) {
    const sp = G.planets[p].spots; let bi = 0;
    sp.forEach((q, i) => { if (dist(q.x, q.y, x, y) < dist(sp[bi].x, sp[bi].y, x, y)) bi = i; });
    if (dist(sp[bi].x, sp[bi].y, x, y) < 150) return sp[bi].n;
    const T = OC.terrain[p];
    if (T.chokes.some(c => dist(c.x, c.y, x, y) < 150)) return T.kind === 'pass' ? 'the pass' : 'the crossing';
    if (Math.abs(y) > Math.abs(x) * 0.8) return y < 0 ? 'north ridge' : 'south ridge';
    return x < 0 ? 'west flank' : 'east flank';
  }
  S.spotName = spotName;

  // ---------- orders ----------
  OC.TASK_I = { attack: '⚔️', defend: '🛡️', scout: '👁️', reserve: '🪑' };
  OC.PURPOSE = { g: { attack: 'Take the planet', defend: 'Keep the enemy out', scout: 'Watch for enemies', reserve: 'Be ready to help' }, s: { attack: 'Win the orbit', defend: 'Guard the orbit', scout: 'Watch the lanes', reserve: 'Be ready to jump' } };
  // order: {d, k, p, x, y, prio, who}
  S.order = function (s, ord) {
    const t = { id: id(), s, d: ord.d, k: ord.k, p: ord.p, x: ord.x == null ? null : ord.x, y: ord.y == null ? null : ord.y, prio: ord.prio || 1, who: ord.who || 0, at: G.t, why: ord.why || OC.PURPOSE[ord.d][ord.k] };
    if (t.x != null && t.d === 'g') t.why = (t.k === 'attack' ? 'Seize ' : t.k === 'defend' ? 'Hold ' : 'Watch ') + spotName(t.p, t.x, t.y);
    G.tasks = G.tasks.filter(q => !(q.s === s && q.d === t.d && ((t.who && q.who === t.who) || (q.p === t.p && (q.x == null) === (t.x == null) && (q.x == null || dist(q.x, q.y, t.x, t.y) < 150)))));
    if (t.prio > 1) for (const q of G.tasks) if (q.s === s && q.d === t.d && q.p !== t.p) q.prio = 1;
    G.tasks.push(t);
    const mine = G.tasks.filter(q => q.s === s && q.d === t.d);
    if (mine.length > 4) G.tasks.splice(G.tasks.indexOf(mine[0]), 1);
    if (s === 0 && !G.fair && t.k !== 'scout') rally(t.p, t.d);
    const m = S.master(s, t.d);
    think(m, true);
    return t;
  };
  // A direct order from the player rallies everyone already fighting there.
  function rally(p, d) {
    const pl = G.planets[p]; if ((pl.rallyCd || 0) > G.t) return;
    pl.rally = G.t + 60; pl.rallyCd = G.t + 90;
    for (const u of C[d][p]) if (u.s === 0) { u.org = Math.min(1, u.org + 0.4); const o = C.off[u.o]; if (o.fall) { o.fall = 0; o.next = 0; } }
  }
  S.cancel = function (tid) { const t = G.tasks.find(q => q.id === tid); if (!t) return; G.tasks.splice(G.tasks.indexOf(t), 1); think(S.master(t.s, t.d), true); };

  // ---------- the one commander template ----------
  // Every level: read tasks -> expand at own resolution -> split direct subordinates -> pass down.
  function think(o, cascade) {
    o.next = G.t + [10, 6, 3][o.l] + rnd() * 2;
    const kids = o.l < 2 ? S.kids(o).filter(k => k.guard == null && S.strength(k) > 0) : elements(o);
    if (!kids.length) { o.tasks = o.l ? o.tasks : []; o.plan = null; return; }
    let subs = EXPAND[o.l](o, kids);
    if (!subs.length) return;
    subs.sort((a, b) => (b.prio + (b.opt ? 0 : 2) + (b.w || 0)) - (a.prio + (a.opt ? 0 : 2) + (a.w || 0)));
    subs = subs.slice(0, o.l === 0 ? 5 : 4);
    const total = kids.reduce((a, k) => a + str(k), 0);
    // pinned assignments (player named an officer)
    const fixed = {}, free = [];
    for (const k of kids) { const f = subs.findIndex(q => q.who && q.who === k.id); if (f >= 0) fixed[k.id] = f; else free.push(k); }
    if (o.l === 0) {
      for (let i = free.length - 1; i >= 0; i--) { const k = free[i], f = subs.findIndex(q => q.src && !q.who && q.key === k.prev); if (f >= 0 && subs[f].cap && Object.values(fixed).filter(v => v === f).length < Math.min(subs[f].cap, subs[f].prio > 1 ? 2 : 1) && !(S.strength(k) < 2.5 && Object.values(fixed).includes(f))) { fixed[k.id] = f; free.splice(i, 1); } }
      // generals locked in a live fight hold their front; free hands answer new orders first
      const held = new Set();
      const urgent = false;
      for (let i = free.length - 1; i >= 0; i--) {
        const k = free[i], f = subs.findIndex(q => q.key === k.prev && !q.src && (q.threat > 0.5 || (q.k === 'attack' && G.t - (k.since || 0) < 90)));
        if (f < 0 || held.has(f) || urgent) continue;
        if (subs[f].threat > 0.5 && (S.where(k) !== subs[f].p || S.force(subs[f].p, o.d, o.s) > subs[f].threat * 2.5)) continue;
        held.add(f); fixed[k.id] = f; free.splice(i, 1);
      }
      subs.forEach((q, f) => {
        if (!q.src || q.who) return;
        const have = Object.values(fixed).filter(v => v === f).length;
        const n = q.cap === 0 ? 0 : q.cap === 1 || q.k === 'scout' ? 1 : q.prio > 1 ? 2 : 1;
        for (let c = have; c < n; c++) {
          const cost = k => { const w = Math.max(0, S.where(k)); const live = est(o.s, w, o.d) > 1 && w !== q.p; const alone = live && !kids.some(z => z !== k && S.where(z) === w && fixed[z.id] !== f); const st = S.stance(k); return (w === q.p ? -20 : OC.hops[w][q.p] * 1.5) + (live ? 6 : 0) + (alone ? 8 : 0) - S.strength(k) * 0.4 + (q.k === 'attack' && w !== q.p ? (1 - st) * 3 : 0); };
          let pool = free.filter(k => !(k.prev && k.prev.startsWith('T') && subs.some(z => z.key === k.prev)));
          if (c && !pool.length) { pool = Object.keys(fixed).filter(i => held.has(fixed[i]) && (subs[fixed[i]].threat < 1 || (q.k === 'defend' && G.planets[q.p].own === o.s && G.planets[subs[fixed[i]].p].own !== o.s))).map(i => kids.find(k => k.id == i)); }
          if (!pool.length && !c) pool = Object.keys(fixed).filter(i => held.has(fixed[i])).map(i => kids.find(k => k.id == i));
          if (c) pool = pool.filter(k => S.strength(k) >= 4);
          if (!pool.length) break;
          const k = pool.sort((a, b) => cost(a) - cost(b))[0];
          if (free.includes(k)) free.splice(free.indexOf(k), 1); else held.delete(fixed[k.id]);
          fixed[k.id] = f;
        }
      });
      subs.forEach((q, f) => {
        if (!q.esc || Object.values(fixed).includes(f)) return;
        let pool = free.length ? free : Object.keys(fixed).filter(i => held.has(fixed[i])).map(i => kids.find(k => k.id == i));
        if (!pool.length) return;
        const k = pool.slice().sort((a, b) => (OC.hops[Math.max(0, S.where(a))][q.p] * 3 - S.strength(a)) - (OC.hops[Math.max(0, S.where(b))][q.p] * 3 - S.strength(b)))[0];
        if (free.includes(k)) free.splice(free.indexOf(k), 1); else held.delete(fixed[k.id]);
        fixed[k.id] = f; held.add(f);
      });
      subs.forEach((q, f) => {
        if (q.src || q.k !== 'defend' || q.threat < 2 || Object.values(fixed).includes(f) || !free.length) return;
        const k = free.slice().sort((a, b) => (OC.hops[Math.max(0, S.where(a))][q.p] * 4 - S.strength(a)) - (OC.hops[Math.max(0, S.where(b))][q.p] * 4 - S.strength(b)))[0];
        free.splice(free.indexOf(k), 1); fixed[k.id] = f; held.add(f);
      });
      // commit the reserve where a front is losing
      for (const k of free.slice()) {
        const cntF = i => Object.values(fixed).filter(v => v === i).length;
        let f = subs.findIndex((q, i) => !q.src && q.key === k.prev && q.threat > 0.5 && cntF(i) < 2 && S.force(q.p, o.d, o.s) < q.threat * 2);
        if (f < 0 && G.t > 45) { let worst = 1.25; subs.forEach((q, i) => { if (q.src || q.threat < 2 || cntF(i) >= 2) return; const r = q.threat / Math.max(1, S.force(q.p, o.d, o.s)); if (r > worst) { worst = r; f = i; } }); }
        if (f >= 0) { free.splice(free.indexOf(k), 1); fixed[k.id] = f; }
      }
      // make sure every fresh order has someone to take it
      const want = subs.filter((q, i) => q.src && !q.who && !Object.values(fixed).includes(i)).length;
      const wantN = subs.reduce((a, q, i) => a + (q.src && !q.who && !Object.values(fixed).includes(i) ? (q.prio > 1 && q.cap > 1 ? 2 : 1) : 0), 0);
      while (free.length < Math.max(want, wantN) && held.size) {
        const tgtP = subs.find(q => q.src).p; const ids = Object.keys(fixed).filter(i => held.has(fixed[i])).sort((a, b) => OC.hops[subs[fixed[a]].p][tgtP] - OC.hops[subs[fixed[b]].p][tgtP] || subs[fixed[a]].threat - subs[fixed[b]].threat);
        const k = kids.find(k => k.id == ids[0]); held.delete(fixed[k.id]); delete fixed[k.id]; free.push(k);
      }
    }
    const open = subs.map((q, i) => i).filter(i => !Object.values(fixed).includes(i));
    let assign = Object.assign({}, fixed);
    if (free.length) {
      let use = open.filter(i => !subs[i].who);
      if (o.l === 0) {
        // a second general only joins a front that is losing
        use = use.filter(i => subs[i].src || !Object.values(fixed).includes(i));
        for (const i of open) if (!use.includes(i) && !subs[i].who && subs[i].cap > 1) use.push(i);
      }
      if (!use.length && o.l > 0) use = subs.map((q, i) => i);
      if (o.l === 0 && free.length > 3) use = use.slice(0, 3); else if (o.l === 0) use = use.slice(0, 4);
      if (o.l === 0 && use.reduce((a, i) => a + (subs[i].cap || 99), 0) < free.length) {
        if (use.length > 3) use.pop();
        let hp = o.resP != null && G.planets[o.resP].own === o.s ? o.resP : (o.s ? 8 : 0);
        subs.push(sub(o, { key: 'R', k: 'reserve', p: hp, x: null, y: null, prio: 1, need: 1, threat: 0, opt: 1, why: OC.PURPOSE[o.d].reserve }));
        use.push(subs.length - 1);
      }
      const tasks = use.map(i => { const q = subs[i]; return { key: q.key, x: q.bx, y: q.by, prio: q.prio, need: Math.max(0.5, q.need || total / use.length), threat: q.threat || 0, q: q.q == null ? 0.7 : q.q, opt: q.opt, cap: q.cap }; });
      const units = free.map(k => { const c = bpos(o, k); return { id: k.id, str: str(k), x: c.x, y: c.y, prev: k.prev }; });
      const res = subs.some(q => q.key === 'R') ? null : reserveFor(o, subs);
      let top = [];
      if (o.l === 1 && S.stance(o) === 2) for (const t of tasks) if (t.threat) t.threat *= 0.7;
      if (units.length <= 5) top = OC.Brain.plan(units, tasks, res, (ax, ay, bx, by) => dist(ax, ay, bx, by), { support: 15, slack: 1 });
      if (!top.length) { // caps too tight: fill in order, overflow to reserve or the last task
        const used = tasks.map(() => 0);
        top = [{ a: units.map(() => { let i = tasks.findIndex((t, j) => !t.cap || used[j] < t.cap); if (i < 0) return res ? -1 : 0; used[i]++; return i; }), score: 0.5, f: {} }];
      }
      // every player order gets at least one taker
      if (o.l < 2) use.forEach((si, i) => {
        if (!subs[si].src || top[0].a.includes(i) || (o.l === 1 && subs[si].opt)) return;
        let pick = top[0].a.findIndex((v, j) => v < 0 || !subs[use[v]].src || top[0].a.filter(w => w === v).length > 1);
        if (pick >= 0) top[0].a[pick] = i;
      });
      units.forEach((u, i) => { assign[u.id] = top[0].a[i] < 0 ? -1 : use[top[0].a[i]]; });
      o.plan = { alts: top.map(a => ({ score: a.score, f: a.f, split: [].concat(subs.map((q, si) => ({ k: q.k, label: q.label, n: Object.values(fixed).filter(v => v === si).length + a.a.filter(v => v >= 0 && use[v] === si).length })).concat(a.a.includes(-1) ? [{ k: 'reserve', label: 'Reserve', n: 1 }] : [])) })) };
      o.res = res;
    } else o.plan = { alts: [{ score: 1, f: {}, split: Object.values(fixed).map(i => ({ k: subs[i].k, label: subs[i].label, n: 1 })) }] };
    for (const k of kids) {
      const i = assign[k.id];
      const q = i < 0 ? Object.assign({ key: 'R', k: 'reserve', why: OC.PURPOSE[o.d].reserve, prio: 1 }, o.res.task) : subs[i];
      k.prev = q.key;
      const task = { key: q.key, k: q.k, p: q.p, x: q.x, y: q.y, prio: q.prio, why: q.why, label: q.label, src: q.src || 0, role: q.role || '' };
      if (o.l < 2) {
        const changed = !k.tasks[0] || k.tasks[0].key !== task.key;
        if (changed) k.since = G.t;
        k.tasks = [task];
        // extra player tasks on the same planet ride along
        if (q.more) k.tasks = k.tasks.concat(q.more);
        if (o.l === 0) k.p = q.p;
        if (changed && o.l === 0 && G.t > 1 && q.k !== 'reserve') S.say(k, OC.TASK_I[q.k], verb(q) + ' ' + PN(q.p), q.p, o.d, q.src ? 3 : 0);
        if (changed && o.s === 0 && G.t > 1) { S.pulse(o, k, 'down'); if (o.l === 0) for (const c of S.kids(k)) S.pulse(k, c, 'down'); }
        if (changed || cascade) think(k, true);
      } else applyElement(o, k, task);
    }
  }
  S.think = think;
  const verb = q => ({ attack: q.role === 'flank' ? 'flanking' : 'attacking', defend: 'holding', scout: 'scouting', reserve: 'in reserve at' })[q.k];
  const str = k => k.units ? k.units.reduce((a, u) => a + ustr(u), 0) : S.strength(k);
  const gpos = p => ({ x: OC.PLANETS[p].u * 90, y: OC.PLANETS[p].v * 60 });
  const lscale = d => d === 'g' ? 1 / 25 : 1 / 60;
  function bpos(o, k) {
    if (o.l === 0) return gpos(Math.max(0, S.where(k)));
    if (o.l === 1) { const p = o.tasks[0] ? o.tasks[0].p : 0; const here = (C.grp[k.id] || []); if (k.p !== p || k.tr) return { x: 0, y: 0 }; const c = center(here), f = lscale(o.d); return { x: c.x * f, y: c.y * f }; }
    const c = center(k.units), f = lscale(o.d); return { x: c.x * f, y: c.y * f };
  }
  function sub(o, q) {
    if (o.l === 0) { const g = gpos(q.p); q.bx = g.x; q.by = g.y; q.label = q.label || PN(q.p); }
    else { const f = lscale(o.d); q.bx = q.x * f; q.by = q.y * f; }
    q.why = q.why || OC.PURPOSE[o.d][q.k];
    return q;
  }
  function threatAt(p, d, s, x, y, r) { let t = 0; for (const u of C[d][p]) if (u.s !== s && dist(u.x, u.y, x, y) < r) t += ustr(u); return t; }
  // what this side's officers on the ground can actually see (or last saw) of the enemy
  function perceived(s, p, d) {
    const f = G.fog[s] && G.fog[s][p]; if (!f) return C[d][p].filter(u => u.s !== s);
    const v = eyes(s, p, d);
    if (v === 2) return C[d][p].filter(u => u.s !== s);
    if (d === 'g' && v === 1) {
      const seen = seenUnits(s, p);
      if (seen.length) return seen;
    }
    const gh = f[d].gh;
    if (gh && gh.length && f[d].t >= 0 && G.t - f[d].t < 90) return gh.map(q => ({ x: q[0], y: q[1], s: other(s), t: d === 'g' ? 'inf' : 'corv', hp: U[d === 'g' ? 'inf' : 'corv'].hp, ghost: 1 }));
    return [];
  }
  function seenThreat(p, d, s, x, y, r) { let t = 0; for (const u of perceived(s, p, d)) if (dist(u.x, u.y, x, y) < r) t += u.ghost ? U[u.t].str : ustr(u); return t; }
  function homeOf(s, d, p) {
    const dir = s ? 1 : -1;
    if (d === 'g') { const hq = C.b[p].find(b => b.s === s && b.t === 'hq'); if (hq) return { x: hq.x - dir * 260, y: hq.y }; const sp = G.planets[p].spots.find(q => q.own === s); return sp ? { x: sp.x, y: sp.y } : { x: dir * 560, y: 0 }; }
    const st = C.b[p].find(b => b.s === s && B[b.t].dom === 's'); if (st) return { x: st.x * 1.05, y: st.y * 1.05 };
    return { x: dir * 1700, y: 0 };
  }

  const EXPAND = [
    // Master: thinks in planets and lanes
    function (o, kids) {
      const s = o.s, e = other(s), d = o.d, out = [], byP = {};
      const total = S.strength(o);
      const mine = G.tasks.filter(t => t.s === s && t.d === d);
      for (const t of mine) {
        const th = est(s, t.p, d);
        const key = 'T' + t.id;
        const avg = total / kids.length;
        let cap = t.k === 'scout' ? 1 : Math.max(1, Math.ceil(th * 1.3 / avg));
        if (t.prio > 1 && t.k !== 'scout') cap = Math.max(cap, t.k === 'attack' || th > 1 ? 2 : 1);
        if (G.auto[s]) cap = Math.min(cap, t.prio > 1 ? Math.max(2, kids.length - 1) : Math.max(1, kids.length - 2)); else if (t.k !== 'scout') cap = 0;
        const q = sub(o, { key, k: t.k, p: t.p, x: t.x, y: t.y, prio: t.prio, why: t.why, src: t.id, who: t.who, threat: th, need: t.k === 'scout' ? 1 : Math.max(avg * (t.prio > 1 && cap > 1 ? 1.8 : 0.9), th * 1.3), cap, w: 1 });
        if (!t.who && byP[t.p] && !byP[t.p].who) { (byP[t.p].more = byP[t.p].more || []).push({ key, k: t.k, p: t.p, x: t.x, y: t.y, prio: t.prio, why: t.why, src: t.id, label: PN(t.p) }); byP[t.p].prio = Math.max(byP[t.p].prio, t.prio); continue; }
        if (!t.who) byP[t.p] = q; out.push(q);
      }
      // support requests from the other branch: ground waiting on orbit
      const auto = [];
      const add = (p, k, w, why, extra) => { if (byP[p] || out.some(q => q.p === p && q.k === k)) return; const th = est(s, p, d); const q = sub(o, Object.assign({ key: 'A' + k + p, k, p, x: null, y: null, prio: 1, why, threat: th, need: Math.max(2, th * 1.2), w }, extra)); byP[p] = q; auto.push(q); };
      if (d === 's') for (const t of G.tasks) if (t.s === s && t.d === 'g' && t.k === 'attack' && (estDenied(s, t.p) || G.offs.some(x => x.s === s && x.d === 'g' && x.wait && x.dest === t.p))) add(t.p, 'attack', 1.5, 'Clear orbit for the landing', { prio: t.prio, cap: 2, esc: 1 });
      const autoOn = G.auto[s] || !mine.length;
      G.planets.forEach((pl, p) => {
        const me = C.str[p][d][s], th = est(s, p, d);
        const presence = d === 'g' ? (pl.own === s || pl.spots.some(q => q.own === s)) : (pl.own === s || C.b[p].some(b => b.s === s));
        const cur = kids.some(k => k.tasks[0] && k.tasks[0].p === p) ? 0.4 : 0;
        if (presence && th > 0.3 && !(post(s, d) === 0 && pl.own !== s && me < 0.5)) add(p, pl.own === s ? 'defend' : 'attack', 0.5 + cur + Math.min(0.3, th / 30) + (pl.own === s ? 0.3 : 0) + (p === 0 || p === 8 ? 0.6 : 0), pl.own === s ? 'Throw back the invaders' : 'Win the ' + PN(p) + ' front', { need: Math.max(total / kids.length * 0.8, th * 1.1), cap: post(s, d) === 2 || (th > me * 1.4 && me > 0) || (pl.own === s && th > 5) ? 2 : 1 });
        else if (autoOn) {
          const near = OC.ADJ[p].some(n => G.planets[n].own === s);
          if (!near || (d === 'g' && G.avoid && G.avoid[s + ':' + p] > G.t)) return;
          const ps = post(s, d);
          if (ps === 0) return;
          if (pl.own === e && ((ps === 1 && (G.t < 180 || total < 25)) || (d === 'g' && estDenied(s, p) && ps === 1) || (ps === 2 && th > total * 0.4))) return;
          if (d === 'g' && pl.own !== s && (OC.PLANETS[p].tr !== 'cap' || S.exposed(p))) {
            const blocked = estDenied(s, p) ? -0.5 : 0;
            add(p, 'attack', (pl.own < 0 ? 0.45 : 0.1) + cur + blocked - th / 40, pl.own < 0 ? 'Claim ' + PN(p) : 'Invade ' + PN(p), { need: Math.max(3, th * 1.5), cap: ps === 2 || th > total / kids.length ? 2 : 1 });
          }
          if (d === 's' && pl.own !== s && (th > 0.3 || C.str[p].g[s] > 0 || G.offs.some(x => x.s === s && x.d === 'g' && x.l === 2 && x.dest === p && x.wait))) add(p, 'attack', 0.3 + cur - th / 40, 'Open the way at ' + PN(p), { need: Math.max(2, th * 1.4), cap: th > total / kids.length ? 2 : 1 });
        }
      });
      auto.sort((a, b) => b.w - a.w);
      const room = Math.max(0, Math.min(kids.length, 4) - out.length);
      const picked = autoOn ? auto.slice(0, Math.min(room, kids.length)) : auto.filter(q => q.k === 'defend' || q.why.startsWith('Clear')).slice(0, room);
      for (const q of picked) { if (out.length && !q.why.startsWith('Clear')) q.opt = 1; out.push(q); }
      if (!out.length || (out.every(q => q.k === 'scout'))) {
        let hp = s ? 8 : 0; if (G.planets[hp].own !== s) { const f = G.planets.findIndex(pl => pl.own === s); hp = f >= 0 ? f : Math.max(0, S.where(kids[0])); }
        out.push(sub(o, { key: 'H' + hp, k: 'defend', p: hp, x: null, y: null, prio: 1, need: 2, threat: 0, why: 'Guard the homeworld' }));
      }
      return out;
    },
    // General / Admiral: regions and key spots
    function (o, kids) {
      const out = [], s = o.s, e = other(s), d = o.d;
      const total = S.strength(o);
      for (const t of o.tasks) {
        const p = t.p, pl = G.planets[p];
        const mk = (key, k, x, y, label, ex) => out.push(sub(o, Object.assign({ key: t.key + ':' + key, k, p, x, y, prio: t.prio, why: t.why, src: t.src, label, threat: threatAt(p, d, s, x, y, d === 'g' ? 320 : 900), need: total / Math.max(1, kids.length) }, ex)));
        if (d === 'g') {
          if (t.x != null) {
            const nm = spotName(p, t.x, t.y);
            if (t.k === 'attack') {
              mk('m', 'attack', t.x, t.y, nm, { w: 1, need: total * 0.6 });
              if (o.tasks.length === 1) { const h = homeOf(s, d, p); const a = Math.atan2(t.y - h.y, t.x - h.x) + 1.4; mk('f', 'attack', ...cl(t.x + Math.cos(a) * 200, t.y + Math.sin(a) * 200), nm, { role: 'flank', opt: 1, cap: 1 }); }
            } else if (t.k === 'defend') {
              // purpose: if the spot is overrun, fall back toward base and block
              const th = seenThreat(p, d, s, t.x, t.y, 300);
              if (th > total * [1.3, 1.8, 3][S.stance(o)] && th > 3) { const h = homeOf(s, d, p); mk('fb', 'defend', (t.x + h.x) / 2, (t.y + h.y) / 2, 'fallback line', { w: 1, need: total }); S.say(o, '🔙', nm + ' overrun, blocking behind it', p, d, 1); }
              else mk('m', 'defend', t.x, t.y, nm, { w: 1, need: total });
            } else mk('m', 'scout', t.x, t.y, nm, { cap: 1, need: 1, w: 1 });
            continue;
          }
          const idx = pl.spots.map((q, i) => i);
          const foes = idx.filter(i => pl.spots[i].own !== s);
          const own = idx.filter(i => pl.spots[i].own === s);
          const nm = i => pl.spots[i].n;
          const h = homeOf(s, d, p), st = S.stance(o), share = total / Math.max(1, kids.length);
          const en = perceived(s, p, 'g');
          const call = o.call && o.call.until > G.t && o.call.p === p ? o.call : null;
          if (call && (t.k === 'attack' || t.k === 'defend')) {
            mk('c' + call.kind, call.k, call.x, call.y, call.label, { w: 3, need: call.all ? total : share * 1.2, cap: call.all ? 0 : 1, role: call.kind === 'flank' ? 'flank' : '', prio: 2 });
            if (call.all) continue;
          }
          const hd = i => dist(h.x, h.y, pl.spots[i].x, pl.spots[i].y);
          const th = (i, r) => seenThreat(p, d, s, pl.spots[i].x, pl.spots[i].y, r || 300);
          const myAll = C.str[p].g[s], theirAll = S.known(s, p, 'g', 1).est;
          // cautious generals, or badly outnumbered ones, hold their line instead of pushing
          const dig = t.k === 'attack' && own.length && en.length && ((st === 0 && theirAll > myAll * 0.8) || (st === 1 && theirAll > myAll * (t.src ? 3 : 2)));
          if (t.k === 'attack' && !dig) {
            // prefer posts on the front edge; spread across lanes
            foes.sort((a, b) => (hd(a) + th(a) * 25 * (2 - st)) - (hd(b) + th(b) * 25 * (2 - st)));
            if (st < 2 && foes.length > 1) { // pick targets in different lanes so the fight spreads
              const picked = [foes.shift()];
              while (foes.length) { const sc = i => hd(i) - 1.2 * Math.min(...picked.map(j => Math.abs(pl.spots[j].y - pl.spots[i].y))); foes.sort((a, b) => sc(a) - sc(b)); picked.push(foes.shift()); }
              foes.push(...picked);
            }
            const nA = Math.max(1, Math.min(foes.length, st === 2 ? 2 : kids.length));
            foes.slice(0, nA).forEach((i, n) => { const q = pl.spots[i], x = th(i); mk('s' + i, 'attack', q.x, q.y, nm(i), { w: 1.5 - n * 0.3, threat: x, need: st === 2 ? Math.max(total * 0.6, x * 1.2) : Math.max(share * 0.9, Math.min(x * 1.1, share * 2)), opt: n ? 1 : 0, cap: st < 2 && nA > 1 ? Math.ceil(kids.length / nA) : 0 }); });
            // when targets are few, extra captains work the ground between posts
            if (st < 2 && foes.length && foes.length < kids.length && en.length) {
              const q = pl.spots[foes[0]], sd = q.y > 0 ? -1 : 1, pt = { x: (q.x + h.x) / 2 + (s ? -60 : 60), y: clamp(q.y + sd * 320, -560, 560) }; unstick(p, pt);
              mk('ln', 'attack', Math.round(pt.x), Math.round(pt.y), spotName(p, pt.x, pt.y), { w: 1.3, need: share, opt: 1, cap: 1, role: 'flank' });
            }
            // skirmish lines between our posts and theirs
            if (st < 2 && own.length && foes.length && kids.length > 2 && en.length) {
              const taken = foes.slice(0, nA);
              const rest = foes.filter(i => !taken.includes(i));
              const tgtI = rest.length ? rest[0] : foes[foes.length > 1 && nA === 1 ? 1 : foes.length - 1];
              if (!taken.includes(tgtI)) mk('sk' + tgtI, 'attack', pl.spots[tgtI].x, pl.spots[tgtI].y, nm(tgtI), { w: 1.2, need: share, opt: 1, cap: 1 });
            }
            if (!foes.length) { const c = en.length ? center(en) : pl.spots[1]; mk('clr', en.length ? 'attack' : 'defend', c.x, c.y, spotName(p, c.x, c.y), { w: 1, need: total }); }
            else if (own.length && kids.length > 1 && st < 2) {
              const i = own.slice().sort((a, b) => th(b, 320) - th(a, 320))[0], q = pl.spots[i], x = th(i, 320);
              if (x > 2 && en.some(u => dist(u.x, u.y, q.x, q.y) < 180)) mk('g' + i, 'defend', q.x, q.y, nm(i), { w: 1.4, need: Math.min(x, share * 1.5), cap: 1 });
            }
          } else if (t.k === 'defend' || dig) {
            if (foes.length && (pl.own === s || !en.length)) {
              foes.sort((a, b) => hd(a) - hd(b));
              foes.slice(0, en.length ? 1 : 3).forEach((i, n) => mk('rt' + i, 'attack', pl.spots[i].x, pl.spots[i].y, nm(i), { w: en.length ? 1.3 : 2 - n * 0.2, need: share, cap: 1, opt: n ? 1 : 0 }));
              if (!en.length) continue;
            }
            const list = own.length ? own : [1];
            const nD = Math.max(1, Math.min(list.length, kids.length));
            list.map(i => ({ i, th: th(i, 420) })).sort((a, b) => (b.th + hd(b.i) / 300) - (a.th + hd(a.i) / 300)).slice(0, nD)
              .forEach(({ i, th: x }, n) => mk('d' + i, 'defend', pl.spots[i].x, pl.spots[i].y, nm(i), { w: 1.5 - n * 0.3, threat: x, need: Math.max(share * 0.9, Math.min(x, share * 2)), opt: n ? 1 : 0, cap: nD > 1 ? Math.ceil(kids.length / nD) : 0 }));
            if (en.length && !own.some(i => th(i, 420) > 0)) { const c = center(en); mk('int', 'attack', Math.round(c.x / 150) * 150, Math.round(c.y / 150) * 150, spotName(p, c.x, c.y), { w: 2, need: total * 0.6 }); }
          } else if (t.k === 'scout') mk('sc', 'scout', 0, -450, 'north ridge', { cap: 1, need: 1 });
          else mk('r', 'reserve', h.x, h.y, 'base', { need: total });
        } else {
          const en = perceived(s, p, 's');
          const defs = C.b[p].filter(b => b.s !== s && B[b.t].dom === 's');
          const h = homeOf(s, d, p);
          const st = S.stance(o), call = o.call && o.call.until > G.t && o.call.p === p ? o.call : null;
          if (call && (t.k === 'attack' || t.k === 'defend')) { mk('c' + call.kind, call.k, call.x, call.y, call.label, { w: 3, need: total, prio: 2 }); continue; }
          if (st === 0 && t.k === 'attack' && en.length && C.str[p].s[e] > C.str[p].s[s] * 1.2) { mk('dg', 'defend', h.x, h.y, 'dock cover', { w: 2, need: total }); continue; }
          if (t.k === 'attack' || (t.k === 'defend' && en.length)) {
            if (t.x != null && t.k === 'attack') { mk('m', 'attack', t.x, t.y, 'marked sector', { w: 1, need: total }); continue; }
            // cluster enemies into up to 2 sectors
            const secs = [];
            for (const u of en) { let c = secs.find(c => dist(c.x, c.y, u.x, u.y) < 1000); if (!c) secs.push(c = { x: u.x, y: u.y, l: [] }); c.l.push(u); }
            secs.sort((a, b) => b.l.length - a.l.length);
            secs.slice(0, 2).forEach((c, n) => { const m = center(c.l); const quad = sector(m.x, m.y); const th = c.l.reduce((a, u) => a + ustr(u), 0); mk('e' + quad, 'attack', m.x, m.y, quad + ' sector', { w: 1 - n * 0.4, threat: th, need: Math.max(total * 0.6, th * 1.2), opt: n ? 1 : 0 }); });
            if (!secs.length) { if (defs.length && t.k === 'attack') { const b = defs[0]; mk('b', 'attack', b.x, b.y, 'enemy stations', { need: total }); } else mk('o', 'defend', h.x, h.y, 'high orbit', { need: total }); }
          } else if (t.k === 'defend') {
            const x = t.x != null ? t.x : h.x, y = t.x != null ? t.y : h.y;
            mk('d', 'defend', x, y, sector(x, y) + ' sector', { w: 1, need: total * 0.6 });
            if (t.x == null) { const a = Math.atan2(y, x) + 2.2; mk('d2', 'defend', Math.cos(a) * 1700, Math.sin(a) * 1700, sector(Math.cos(a), Math.sin(a)) + ' sector', { opt: 1, cap: 1 }); }
          } else if (t.k === 'scout') mk('sc', 'scout', t.x != null ? t.x : 0, t.x != null ? t.y : -2000, 'outer orbit', { cap: 1, need: 1 });
          else mk('r', 'reserve', h.x, h.y, 'dock', { need: total });
        }
      }
      if (out.length && out.every(q => q.k === 'scout') && kids.length > 1) { let p = o.stayP != null && o.stayK === o.tasks[0].key ? o.stayP : Math.max(0, S.where(o)); o.stayP = p; o.stayK = o.tasks[0].key; const h = homeOf(s, d, p); out.push(sub(o, { key: 'stay', k: 'defend', p, x: h.x, y: h.y, prio: 1, label: 'base', need: total, opt: 1 })); }
      return out;
    },
    // Captain / Commodore: local positions
    function (o, els) {
      const t = o.tasks[0]; if (!t || o.tr || o.p !== t.p) return [];
      const d = o.d, f = d === 'g' ? 1 : 3.2, total = str({ units: C.grp[o.id] });
      const c = center(C.grp[o.id]);
      let a = Math.atan2(t.y - c.y, t.x - c.x); if (dist(c.x, c.y, t.x, t.y) < 80 * f) a = o.s ? Math.PI : 0;
      const at = (fw, sd) => { let x = t.x + (Math.cos(a) * fw - Math.sin(a) * sd) * f, y = t.y + (Math.sin(a) * fw + Math.cos(a) * sd) * f; if (d !== 'g') return ring(x, y); const q = cl(x, y); return rockAt(t.p, q[0], q[1]) ? [t.x, t.y] : q; };
      const th = seenThreat(t.p, d, o.s, t.x, t.y, 300 * f);
      const mk = (key, k, pos, label, ex) => sub(o, Object.assign({ key, k, p: t.p, x: pos[0], y: pos[1], prio: 1, why: t.why, label, threat: th, need: total / els.length, role: key }, ex));
      const side = o.id % 2 ? 1 : -1;
      const wide = d === 'g' ? 1.6 : 1;
      if (t.k === 'attack') return [mk('push', 'attack', at(0, 0), 'main push', { w: 1 }), mk('flank', 'attack', at(-20, 120 * side * wide), 'flank', { opt: 1, q: 0.8 }), mk('cover', 'attack', at(-90, -70 * side * wide), 'fire support', { opt: 1, q: 0.9, threat: th * 0.5 })];
      if (t.k === 'scout') return [mk('watch', 'scout', at(-60, 0), 'lookout', {})];
      return [mk('line', t.k, at(30, 0), 'front line', { w: 1 }), mk('left', t.k, at(0, 130 * wide), 'left wing', { opt: 1, q: 0.8 }), mk('right', t.k, at(0, -130 * wide), 'right wing', { opt: 1, q: 0.8 })];
    },
  ];
  function cl(x, y) { const r = Math.hypot(x, y); return r > 760 ? [x * 760 / r, y * 760 / r] : [x, y]; }
  function ring(x, y) { const r = Math.hypot(x, y) || 1; const n = clamp(r, 1250, 2100); return [x / r * n, y / r * n]; }
  const sector = (x, y) => Math.abs(x) > Math.abs(y) ? (x < 0 ? 'west' : 'east') : (y < 0 ? 'north' : 'south');
  function reserveFor(o, subs) {
    if (o.l === 2 || subs.every(q => q.k === 'reserve') || (o.l === 1 && S.stance(o) === 2)) return null;
    const q = subs[0];
    if (o.l === 0) {
      let best = -1, bs = 1e9;
      G.planets.forEach((pl, p) => { if (pl.own !== o.s) return; const sc = subs.reduce((a, t) => a + OC.hops[p][t.p], 0) - (o.resP === p ? 3 : 0) - (p === (o.s ? 8 : 0) ? 1 : 0); if (sc < bs) { bs = sc; best = p; } });
      if (best < 0) return null; o.resP = best; const g = gpos(best);
      return { x: g.x, y: g.y, q: 0.8, reach: 120, task: { p: best, x: null, y: null, label: PN(best) } };
    }
    const h = homeOf(o.s, o.d, q.p), f = lscale(o.d);
    return { x: h.x * f, y: h.y * f, q: S.stance(o) === 0 ? 1 : 0.5, reach: 60, task: { p: q.p, x: h.x, y: h.y, label: 'reserve' } };
  }
  function elements(o) {
    const us = C.grp[o.id] || []; if (!us.length) return [];
    const n = Math.min(3, us.length); const els = [];
    o.elPrev = o.elPrev || {};
    for (let i = 0; i < n; i++) els.push({ id: 'e' + i, i, units: [], get prev() { return o.elPrev[i]; }, set prev(v) { o.elPrev[i] = v; } });
    us.forEach((u, i) => { u.el = i % n; els[i % n].units.push(u); });
    return els;
  }
  function applyElement(o, el, t) {
    const f = o.d === 'g' ? 70 : 140;
    el.units.forEach((u, i) => { const a = i * 2.4 + el.i + o.id; const r = i ? f * (1 + (i > 5 ? 0.8 : 0)) : 0; u.tx = t.x + Math.cos(a) * r; u.ty = t.y + Math.sin(a) * r; u.role = t.k; });
  }

  // ---------- roll-up reports ----------
  function rollup(o) {
    const r = { n: 0, hp: 0, max: 0, str: 0, threat: 0, en: 0, age: 0, lost: 0, req: [], fronts: {}, st: 'idle', moving: 0 };
    if (o.l === 2) {
      const us = C.grp[o.id] || [];
      for (const u of us) { r.n++; r.hp += u.hp; r.max += U[u.t].hp; r.str += ustr(u); }
      r.lost = o.lost;
      const t = o.tasks[0];
      if (!r.n) r.st = 'empty';
      else if (o.wait) { r.st = 'blocked'; r.req.push({ i: '🚀', text: 'Need orbit cleared at ' + PN(o.dest), p: o.dest, d: 's' }); }
      else if (o.tr) { r.st = 'moving'; r.moving = r.n; }
      else {
        const c = center(us); r.threat = seenThreat(o.p, o.d, o.s, c.x, c.y, o.d === 'g' ? 300 : 900);
        const org = us.reduce((a, u) => a + u.org, 0) / us.length;
        r.st = o.fall ? 'retreat' : r.threat > 0.2 ? (org < 0.45 ? 'pinned' : 'fight') : t ? (t.k === 'attack' ? 'advance' : t.k === 'scout' ? 'scout' : 'hold') : 'idle';
        if (r.threat > r.str * 1.8 && r.threat > 3) r.req.push({ i: '🆘', text: 'Outnumbered at ' + PN(o.p), p: o.p, d: o.d });
      }
      if (r.n) { const p = o.tr ? o.dest : o.p; r.fronts[p] = { p, str: r.str, st: r.st }; r.en = Math.round(r.threat * (o.d === 'g' ? 1.5 : 0.7)); }
      // local reports upward
      if (o.pst !== r.st && G.t > 3 && r.n) {
        const up = C.off[o.up];
        if (r.st === 'fight' && o.pst !== 'pinned' && o.pst !== 'retreat') { S.say(up, '👁️', 'contact at ' + PN(o.p), o.p); if (o.s === 0) { S.pulse(o, up, 'up'); const m = C.off[up.up]; if (m) S.pulse(up, m, 'up'); } }
        if (r.st === 'pinned' && rnd() < 0.3) S.say(o, '📌', 'pinned down on ' + PN(o.p), o.p);
        o.pst = r.st;
      } else o.pst = r.st;
    } else {
      const rank = { empty: 0, idle: 1, hold: 2, scout: 3, moving: 4, advance: 5, blocked: 6, fight: 7, pinned: 8, retreat: 9 };
      const tally = {};
      for (const k of S.kids(o)) {
        const c = rollup(k);
        r.n += c.n; r.hp += c.hp; r.max += c.max; r.str += c.str; r.lost += c.lost; r.moving += c.moving;
        for (const q of c.req) if (!r.req.some(z => z.i === q.i && z.p === q.p)) r.req.push(q);
        for (const p in c.fronts) { const f = c.fronts[p]; const m = r.fronts[p] = r.fronts[p] || { p: +p, str: 0, st: 'idle' }; m.str += f.str; if (rank[f.st] > rank[m.st]) m.st = f.st; }
        if (rank[c.st] > rank[r.st]) r.st = c.st;
        tally[c.st] = (tally[c.st] || 0) + c.n;
      }
      if (r.n) { // dominant status, weighted toward combat
        const w = { fight: 2, pinned: 1.5, retreat: 1, blocked: 1.2 };
        r.st = Object.keys(tally).filter(k => tally[k]).sort((a, b) => tally[b] * (w[b] || 1) - tally[a] * (w[a] || 1))[0];
      }
      for (const p in r.fronts) { const f = r.fronts[p], k = S.known(o.s, +p, o.d, o.l); f.threat = k.str; f.en = k.n; f.age = k.age; f.unk = k.unk; f.sure = k.sure; r.threat += f.threat; r.en += k.n; if (k.n) r.age = Math.max(r.age, k.age); }
      r.pct = r.max ? r.hp / r.max : 0;
      if (o.l === 1) {
        r.req = r.req.filter(q => q.i !== '🆘');
        for (const p in r.fronts) { const f = r.fronts[p], all = S.force(+p, o.d, o.s); if (f.threat > 3 && all > 0 && f.threat > all * 1.6 && !(o.s === 0 && G.planets[p].rally > G.t) && !G.tasks.some(t => t.s === o.s && t.d === o.d && t.p === +p && t.prio > 1)) r.req.push({ i: '🆘', text: 'Outnumbered at ' + PN(+p), p: +p, d: o.d, o: o.id }); }
        if (r.n && (r.pct < 0.55 || (r.str < 3 && r.threat > 1))) { const p = S.where(o); r.req.push({ i: '➕', text: 'Need fresh ' + (o.d === 'g' ? 'troops' : 'ships') + ' at ' + PN(p), p, d: o.d, o: o.id }); }
        const q = r.req.find(q => q.i === '🆘'); if (q) S.say(o, '🆘', 'outnumbered at ' + PN(q.p) + ', need help', q.p, o.d, 1);
        const w = r.req.find(q => q.i === '🚀'); if (w) S.say(o, '❌', 'can\'t land on ' + PN(w.p) + ', orbit held', w.p, 's', 1);
      }
    }
    r.pct = r.max ? r.hp / r.max : 0;
    o.rep = r; return r;
  }
  S.rollupAll = () => { for (const o of G.offs) if (o.l === 0) rollup(o); };

  // ---------- movement between planets ----------
  function travel(o, dt) {
    const us = C.grp[o.id]; if (!us || !us.length) { o.tr = null; o.wait = 0; return; }
    const t = o.tasks[0]; if (t) o.dest = t.p;
    if (o.guard != null) {
      // a colony guard stays home unless its general is ordered there by the player or the colony is lost and quiet
      const gp = o.guard;
      if (G.planets[gp].own === o.s || C.str[gp].g[o.s] > 0) o.dest = gp; else o.guard = null;
    }
    if (o.raidP != null) {
      const home = o.guard != null ? o.guard : -1;
      if (G.t > o.raidUntil || (o.p === o.raidP && !o.tr && G.t > (o.raidUntil - 110) && C.str[o.p][o.d][other(o.s)] < 0.3)) {
        o.raidP = null;
        if (home >= 0) o.dest = home;
      } else o.dest = o.raidP;
    }
    if (o.tr && o.tr.hold) {
      o.wt = (o.wt || 0) + dt;
      const gen = C.off[o.up];
      if (o.wt > 75 && t && !t.src && C.str[o.tr.to].s[o.s] < 1) { (G.avoid = G.avoid || {})[o.s + ':' + o.tr.to] = G.t + 120; S.master(o.s, 'g').next = G.t; gen.prev = ''; }
      if (o.dest !== o.tr.to) { const back = o.tr.from; o.tr = { from: o.tr.to, to: back, k: 0.05 }; o.wait = 0; o.wt = 0; return; }
    } else o.wt = 0;
    if (o.tr) {
      o.tr.k += dt / (o.d === 's' ? 14 : 18);
      if (o.tr.k >= 1) {
        const to = o.tr.to, from = o.tr.from; o.tr = null; o.p = to;
        const A = OC.pos[from], Bp = OC.pos[to], a = Math.atan2(A.y - Bp.y, A.x - Bp.x);
        if (o.d === 's') us.forEach((u, i) => { u.x = Math.cos(a) * 2100 + Math.cos(i * 2.4) * 120; u.y = Math.sin(a) * 2100 + Math.sin(i * 2.4) * 120; u.tx = u.x; u.ty = u.y; });
        else if (o.raidP !== to && S.denied(to, o.s) && G.planets[to].own !== o.s || (o.dest !== to)) {
          if (o.dest !== to) { o.tr = { from: to, to: OC.nextHop(to, o.dest), k: 0 }; return; }
          o.wait = 1; o.tr = { from, to, k: 0.97, hold: 1 }; return;
        } else land(o, us);
        o.next = 0; cache();
      }
      return;
    }
    if (o.dest == null || o.dest === o.p) { o.wait = 0; o.emb = 0; return; }
    // don't abandon a fight instantly; gather first
    o.emb = (o.emb || 0) + dt;
    if (o.emb < 3) return;
    if (o.d === 'g' && S.denied(o.p, o.s) && G.planets[o.p].own !== o.s) { o.wait = 1; return; }
    if (o.d === 'g' && OC.nextHop(o.p, o.dest) === o.dest && G.planets[o.dest].own !== o.s && S.denied(o.dest, o.s)) {
      o.wait = 1; o.stage = (o.stage || 0) + dt;
      if (o.stage > 90 && t && !t.src) { (G.avoid = G.avoid || {})[o.s + ':' + o.dest] = G.t + 120; S.master(o.s, 'g').next = G.t; C.off[o.up].prev = ''; o.stage = 0; }
      return;
    }
    o.stage = 0;
    o.wait = 0; o.emb = 0; o.fall = 0;
    o.tr = { from: o.p, to: OC.nextHop(o.p, o.dest), k: 0 };
    cache();
  }
  function land(o, us) {
    o.wait = 0; o.emb = 0;
    const h = homeOf(o.s, 'g', o.p);
    us.forEach((u, i) => { u.x = h.x + Math.cos(i * 2.4) * 80; u.y = h.y + Math.sin(i * 2.4) * 80; fixPos(u); unstick(o.p, u); u.path = null; u.tx = u.x; u.ty = u.y; fx.push({ k: 'drop', p: o.p, x: u.x, y: u.y, s: o.s, t: 0, T: 1.5 }); });
    if (G.planets[o.p].own !== o.s) S.say(C.off[o.up], '🪂', 'landed on ' + PN(o.p), o.p, 'g', 1);
    else if (o.s === 1 && G.planets[o.p].own === 0) S.say(S.master(0, 'g'), '🚨', 'enemy landing on ' + PN(o.p), o.p, 'g', 1);
  }

  // ---------- combat ----------
  function nearest(list, s, x, y, r) { let best = null, bd = r * r; for (let i = 0; i < list.length; i++) { const u = list[i]; if (u.s === s || u.hp <= 0) continue; const dx = x - u.x, dy = y - u.y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = u; } } return best; }
  function nearB(p, d, s, x, y, r, walls) { let best = null, bd = r; for (const b of C.b[p]) { if (b.s === s || b.hp <= 0 || B[b.t].dom !== d || b.t === 'road' || (!walls && b.t === 'wall')) continue; const dd = dist(x, y, b.x, b.y); if (dd < bd) { bd = dd; best = b; } } return best; }
  function shielded(p, s, x, y) { for (const b of C.b[p]) if (b.t === 'shield' && b.s === s && b.pr >= 1 && dist(b.x, b.y, x, y) < B.shield.dome) return true; return false; }
  function cover(p, u) {
    let m = 1;
    for (const g of OC.terrain[p].groves) if (dist(g.x, g.y, u.x, u.y) < g.r) { m = OC.bio(p).cover; break; }
    if (OC.PLANETS[p].biome === 'rock') for (const g of OC.terrain[p].hills) if (dist(g.x, g.y, u.x, u.y) < g.r * 0.7) { m *= 0.9; break; }
    const i = OC.cellI(u.x), j = OC.cellI(u.y);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = C.grid[p].get((i + a) * 100 + j + b); if (c && c.s === u.s && c.t === 'wall') { m *= 0.7; break; } }
    if (shielded(p, u.s, u.x, u.y)) m *= 0.5;
    return m;
  }
  function hurt(p, tgt, dmg, src) {
    if (src && src.o) { const vs = OC.VS[src.t]; if (tgt.o && vs && vs[tgt.t]) dmg *= vs[tgt.t]; if (!tgt.o && U[src.t].vsB) dmg *= U[src.t].vsB; const gen = C.off[C.off[src.o].up]; dmg *= (1 + 0.06 * S.rank(gen)) * (1 + 0.08 * G.tech[src.s][U[src.t].dom]) * (G.planets[p].intel && G.planets[p].intel[src.s] > G.t ? 1.15 : 1) * (src.s === 0 && !G.fair ? ((gen.tasks[0] && gen.tasks[0].src) || G.planets[p].rally > G.t ? S.TUNE.cmd : S.TUNE.idle) : 1) * [0.92, 1, 1.1][S.stance(gen)] * traitDmg(gen) * (G.edge ? G.edge[src.s] : 1); }
    if (tgt.o) { const tg = C.off[C.off[tgt.o].up]; dmg *= [0.85, 1, 1.08][S.stance(tg)]; }
    if (tgt.o) {
      if (U[tgt.t].dom === 'g') { dmg *= cover(p, tgt); if (G.planets[p].own === tgt.s) dmg *= OC.PLANETS[p].tr === 'cap' ? 0.7 : OC.PLANETS[p].tr === 'fort' ? 0.8 : 0.85; }
      tgt.hp -= dmg; if (tgt.hp <= 0 && src && src.o) gainXp(C.off[C.off[src.o].up], U[tgt.t].str); tgt.org = Math.max(0, tgt.org - dmg / U[tgt.t].hp * 2.2); tgt.hit = G.t;
    } else { if (B[tgt.t].dom === 'g' && shielded(p, tgt.s, tgt.x, tgt.y)) dmg *= 0.5; tgt.hp -= dmg * (tgt.t === 'wall' ? 2 : 1.6); tgt.hit = G.t; }
  }
  function traitDmg(gen) { const t = gen && gen.trait; return t === 'bold' || t === 'hunter' ? 1.04 : t === 'careful' || t === 'warden' ? 0.98 : 1; }
  S.rank = o => Math.min(3, Math.floor((o.xp || 0) / 15));
  function gainXp(o, n) { const r = S.rank(o); o.xp = (o.xp || 0) + n; if (S.rank(o) > r) { S.say(o, '🏅', 'promoted to veteran ' + '★'.repeat(S.rank(o)), S.where(o), o.d, 1.5); flash({ k: 'promo', o, text: 'Promoted ' + '★'.repeat(S.rank(o)) }); } }
  function flash(f) { if (f.o.s !== 0) return; const c = o => ({ n: S.title(o), seed: o.seed, d: o.d, l: o.l }); S.events.push({ flash: { k: f.k, o: f.o.id, now: c(f.o), was: f.was, text: f.text, p: S.where(f.o) } }); }
  // An officer falls: a captain steps up to replace a general, a newcomer fills the gap.
  function fall(o) {
    const was = { n: S.title(o), seed: o.seed, d: o.d, l: o.l };
    let text = 'takes command';
    if (o.l === 1) {
      const heir = S.kids(o).slice().sort((a, b) => (b.xp || 0) - (a.xp || 0) || S.strength(b) - S.strength(a))[0];
      o.n = heir.n; o.seed = heir.seed; o.trait = heir.trait; o.xp = Math.floor((o.xp || 0) * 0.5); o.call = null; o.log = []; o.cool = {};
      heir.n = freshName(o.s, o.d, 2); heir.seed = Math.floor(rnd() * 1e6); heir.trait = pickTrait(o.d, 2); heir.xp = 0; heir.log = [];
      text = 'promoted, takes command';
    } else { o.n = freshName(o.s, o.d, 2); o.seed = Math.floor(rnd() * 1e6); o.trait = pickTrait(o.d, 2); o.xp = 0; o.log = []; o.cool = {}; }
    S.say(o, '⚰️', was.n + ' fell. I have command', S.where(o), o.d, o.l === 1 ? 2 : 1);
    flash({ k: 'fall', o, was, text });
  }
  S.fall = fall;
  function shoot(p, d, src, tgt, dmg) {
    hurt(p, tgt, dmg, src);
    G.planets[p].heat[d] = Math.min(1, G.planets[p].heat[d] + (d === 'g' ? 0.05 : 0.08));
    if (S.view === p && fx.length < 400) fx.push({ k: 'shot', d, p, x: src.x, y: src.y, x2: tgt.x + (rnd() - 0.5) * 16, y2: tgt.y + (rnd() - 0.5) * 16, s: src.s, t: 0, T: 0.35, big: src.t !== 'inf' && src.t !== 'corv' });
  }
  function moveU(u, p, tx, ty, dt, mul) {
    const D = U[u.t]; let dx = tx - u.x, dy = ty - u.y; const L = Math.hypot(dx, dy);
    if (L < 6) return null;
    let sp = D.speed * (mul || 1);
    if (D.dom === 'g') { const c = cellAt(p, u.x, u.y); sp *= c && c.t === 'road' ? 1.7 : OC.bio(p).speed; }
    const st = Math.min(L, sp * dt); dx /= L; dy /= L;
    if (D.dom === 's') {
      // steer around the planet
      const r = Math.hypot(u.x, u.y);
      if (r < 1350 && (dx * u.x + dy * u.y) < 0) { const sg = (u.x * dy - u.y * dx) > 0 ? 1 : -1; dx = -u.y / r * sg + u.x / r * 0.3; dy = u.x / r * sg + u.y / r * 0.3; }
      u.x += dx * st; u.y += dy * st;
      const r2 = Math.hypot(u.x, u.y); if (r2 < 1150) { u.x *= 1150 / r2; u.y *= 1150 / r2; } else if (r2 > 2250) { u.x *= 2250 / r2; u.y *= 2250 / r2; }
    } else {
      const blocked = (x, y) => { const c = cellAt(p, x, y); if (c && c.s !== u.s && c.t !== 'road' && c.hp > 0) return c; return rockAt(p, x, y); };
      const ahead = blocked(u.x + dx * 25, u.y + dy * 25);
      if (!u.chk || G.t > u.chk) { u.chk = G.t + 1 + rnd(); u.obs = OC.terrain[p].rocks.length && !clearLine((x, y) => rockAt(p, x, y), u.x, u.y, tx, ty) ? 1 : 0; }
      if ((ahead || u.obs || (u.path && u.path.length)) && !blocked(u.x, u.y)) {
        if (!u.path || G.t > u.pathT || Math.hypot(u.pgx - tx, u.pgy - ty) > 120) { u.path = route(p, u, tx, ty); u.pathT = G.t + 5 + rnd() * 2; u.pgx = tx; u.pgy = ty; }
        while (u.path.length && Math.hypot(u.path[0][0] - u.x, u.path[0][1] - u.y) < 14) u.path.shift();
        if (u.path.length) {
          const wx = u.path[0][0] - u.x, wy = u.path[0][1] - u.y, wl = Math.hypot(wx, wy) || 1; dx = wx / wl; dy = wy / wl;
          const hitB = blocked(u.x + dx * 20, u.y + dy * 20);
          if (hitB && hitB.t) return hitB; // breaching is the cheaper way through
          if (!ahead && u.obs && u.path.length > 1 && Math.hypot(tx - u.x, ty - u.y) < 200 && clearLine(blocked, u.x, u.y, tx, ty)) { u.path = []; u.obs = 0; }
        } else if (ahead && ahead.t) return ahead;
      }
      u.x += dx * st; u.y += dy * st; fixPos(u);
    }
    turn(u, Math.atan2(dy, dx), dt);
    return null;
  }
  function clearLine(bl, x, y, tx, ty) { const L = Math.hypot(tx - x, ty - y), n = Math.ceil(L / 30); for (let i = 1; i <= n; i++) if (bl(x + (tx - x) * i / n, y + (ty - y) * i / n)) return false; return true; }
  // Dijkstra over the build grid; enemy walls are passable at a high cost so attackers breach when boxed in
  const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]];
  function route(p, u, tx, ty) {
    const N = OC.GN, NN = N * N, cost = new Float32Array(NN), prev = new Int16Array(NN).fill(-1), dd = new Float64Array(NN).fill(1e9);
    const blk = OC.terrain[p].block;
    for (let k = 0; k < NN; k++) cost[k] = blk[k] ? 1e9 : 1;
    for (const [key, b] of C.grid[p]) { const k = ((key / 100) | 0) * N + key % 100; if (k < 0 || k >= NN || cost[k] >= 1e9) continue; if (b.t === 'road') cost[k] = 0.6; else if (b.s !== u.s) cost[k] = u.role === 'attack' ? 14 : 40; }
    const si = clamp(OC.cellI(u.x), 0, N - 1) * N + clamp(OC.cellI(u.y), 0, N - 1), ti = clamp(OC.cellI(tx), 0, N - 1) * N + clamp(OC.cellI(ty), 0, N - 1);
    cost[ti] = 1; dd[si] = 0;
    const heap = [[0, si]]; let last = si, lastD = 1e9;
    const push = e => { heap.push(e); let i = heap.length - 1; while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= e[0]) break; heap[i] = heap[q]; i = q; } heap[i] = e; };
    const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
    const gi = (ti / N) | 0, gj = ti % N;
    while (heap.length) {
      const [f, c] = pop(); if (f > dd[c]) continue;
      const ci = (c / N) | 0, cj = c % N, rem = Math.abs(ci - gi) + Math.abs(cj - gj);
      if (rem < lastD) { lastD = rem; last = c; }
      if (c === ti) break;
      for (const [a, b, w] of NB) {
        const i = ci + a, j = cj + b; if (i < 0 || j < 0 || i >= N || j >= N) continue;
        const n = i * N + j; if (cost[n] >= 1e9) continue;
        if (a && b && (cost[ci * N + j] > 1 || cost[i * N + cj] > 1)) continue;
        const nd = f + cost[n] * w; if (nd < dd[n]) { dd[n] = nd; prev[n] = c; push([nd, n]); }
      }
    }
    const out = []; for (let c = last; c !== si && c >= 0; c = prev[c]) out.push([OC.cellC((c / N) | 0), OC.cellC(c % N)]);
    return out.reverse();
  }
  function turn(u, a, dt) { let d = (a - u.a) % 6.283185; if (d > 3.1416) d -= 6.283185; else if (d < -3.1416) d += 6.283185; u.a += clamp(d, -4 * dt, 4 * dt); }

  function fight(p, d, dt) {
    const list = C[d][p]; if (!list.length) return;
    const both = C.str[p][d][0] > 0 && C.str[p][d][1] > 0;
    const rev = rnd() < 0.5;
    for (let ui = 0; ui < list.length; ui++) {
      const u = list[rev ? list.length - 1 - ui : ui];
      const D = U[u.t], o = C.off[u.o], RG = d === 'g' ? D.range * OC.bio(p).range : D.range;
      u.cd -= dt;
      const en = both ? nearest(list, u.s, u.x, u.y, RG * (d === 'g' ? 1.3 : 1.5)) : null;
      let tgt = en && dist(u.x, u.y, en.x, en.y) < RG ? en : null;
      let tx = u.tx, ty = u.ty, mul = 1;
      const leash = d === 'g' ? 200 : 700;
      if (o.fall) { const h = homeOf(u.s, d, p); tx = h.x + (u.id % 5 - 2) * 30; ty = h.y + (u.id % 3 - 1) * 40; mul = 1.3; }
      else if (en && u.role !== 'scout') {
        const de = dist(u.x, u.y, en.x, en.y);
        if (de < RG * (d === 's' ? 0.9 : 0.8)) { tx = u.x; ty = u.y;
          if (d === 'g') { // jockey for position along the line
            const a = Math.atan2(u.y - en.y, u.x - en.x) + Math.sin(G.t * 0.25 + u.id) * 0.5, keep = RG * (u.org < 0.5 ? 0.85 : 0.65);
            tx = en.x + Math.cos(a) * keep; ty = en.y + Math.sin(a) * keep; mul = 0.35;
          }
          if (d === 's') { const a = Math.atan2(u.y - en.y, u.x - en.x) + (u.id % 2 ? 0.25 : -0.25), keep = D.range * 0.75; tx = en.x + Math.cos(a) * keep; ty = en.y + Math.sin(a) * keep; mul = de < keep * 0.7 ? 0.8 : 0.4; } }
        else if ((u.role === 'attack' && (d === 's' || dist(en.x, en.y, u.tx, u.ty) < 300)) || dist(en.x, en.y, u.tx, u.ty) < leash + RG * 0.5) { tx = en.x; ty = en.y; }
      } else if (!en && u.role === 'attack') {
        const b = nearB(p, d, u.s, u.x, u.y, d === 'g' ? 450 : 3000);
        if (b && (d === 's' || G.planets[p].spots.every(q => q.own === u.s))) { if (dist(u.x, u.y, b.x, b.y) > RG * 0.8) { tx = b.x; ty = b.y; } else { tx = u.x; ty = u.y; } }
      }
      if (d === 's' && !en && !o.fall && dist(u.x, u.y, tx, ty) < 200) { tx += Math.cos(G.t * 0.2 + u.id) * 60; ty += Math.sin(G.t * 0.2 + u.id) * 60; mul = 0.3; }
      const wall = moveU(u, p, tx, ty, dt, mul);
      if (!tgt && !o.fall) tgt = wall || nearB(p, d, u.s, u.x, u.y, RG);
      if (tgt) {
        const stl = o.stl || (C.off[o.up] && C.off[o.up].stl);
        let fire = 1, dmul = 1;
        if (stl && u.s === 0) {
          const de = tgt.x != null ? dist(u.x, u.y, tgt.x, tgt.y) : 0;
          if (stl.m === 'hide') { if (!u.hit || G.t - u.hit > 3) fire = 0; }
          else if (stl.m === 'ambush') { if (de > RG * 0.55 && !stl.sprung) fire = 0; else { stl.sprung = 1; dmul = 1.5; } }
        }
        if (!o.fall) turn(u, Math.atan2(tgt.y - u.y, tgt.x - u.x), dt);
        if (fire && u.cd <= 0) { u.cd = 0.8 + rnd() * 0.6; u.shot = G.t; shoot(p, d, u, tgt, D.dps * 0.85 * (0.6 + 0.4 * u.org) * (o.fall ? 0.4 : 1) * dmul); }
      }
      if (!u.hit || G.t - u.hit > 5) { u.org = Math.min(1, u.org + dt * 0.05); if (G.planets[p].own === u.s || o.fall || !en) u.hp = Math.min(D.hp, u.hp + D.hp * dt * 0.006); }
    }
    // separation
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j]; const m = (U[a.t].r + U[b.t].r) * (d === 's' ? 2.2 : 1.4); const dx = b.x - a.x, dy = b.y - a.y; const L = Math.hypot(dx, dy);
      if (L < m && L > 0.01) { const k = (m - L) * 0.5 * Math.min(1, dt * 4) / L; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; }
    }
  }
  function morale(o) {
    const us = C.grp[o.id]; if (!us || !us.length || o.tr) return;
    const org = us.reduce((a, u) => a + u.org, 0) / us.length;
    if (!o.fall && org < [0.38, 0.3, 0.22][S.stance(o)]) {
      o.fall = 1; const up = C.off[o.up];
      const n = o.recent || 0; o.recent = 0;
      S.say(up, n ? '💀' : '🔙', (n ? n + (o.d === 's' ? ' ship' : ' squad') + (n > 1 ? 's' : '') + ' lost, ' : '') + 'pulling back the ' + ord(o.num), o.p, o.d, n >= (o.d === 'g' ? 4 : 2) ? 1 : 0);
      up.next = G.t;
    } else if (o.fall && org > 0.85) { o.fall = 0; o.next = 0; o.recent = 0; }
    else if (!o.fall && org > 0.95) o.recent = 0;
  }

  let sup = [new Set([0]), new Set([8])];
  const supplied = (s, p) => sup[s].has(p);
  S.supplied = supplied;
  function supply() {
    sup = [0, 1].map(s => { const h = s ? 8 : 0, seen = new Set([h]), q = [h]; while (q.length) { const a = q.shift(); for (const b of OC.ADJ[a]) if (!seen.has(b) && G.planets[b].own === s) { seen.add(b); q.push(b); } } return seen; });
  }
  function buildings(dt) {
    const inc = [0, 0];
    G.planets.forEach((pl, i) => { if (pl.own >= 0) inc[pl.own] += (OC.PLANETS[i].tr === 'ore' ? 3 : OC.PLANETS[i].tr === 'cap' ? 3 : 1.5) * (supplied(pl.own, i) ? 1 : 0.4); else for (const q of pl.spots) if (q.own >= 0) inc[q.own] += 0.9 / pl.spots.length; });
    for (const b of G.blds) {
      const D = B[b.t];
      if (b.pr < 1) { const k = dt / D.time; b.pr = Math.min(1, b.pr + k); b.hp = Math.min(D.hp, b.hp + D.hp * 0.7 * k); if (b.pr >= 1 && b.s === 0 && !D.line) S.events.push({ built: b }); continue; }
      if (D.line) continue;
      if (b.rdT == null || G.t > b.rdT) { b.rd = D.dom === 'g' && onRoad(b) ? 1 : 0; b.rdT = G.t + 5; }
      const boost = b.rd ? 1.25 : 1;
      if (D.inc) inc[b.s] += D.inc * boost;
      if (b.hp < D.hp && (!b.hit || G.t - b.hit > 10)) b.hp = Math.min(D.hp, b.hp + D.hp * 0.01 * dt);
      if (D.dps) {
        b.cd -= dt;
        if (b.cd <= 0) { const t = nearest(C[D.dom][b.p], b.s, b.x, b.y, D.range); b.cd = 1; if (t) { b.a = Math.atan2(t.y - b.y, t.x - b.x); shoot(b.p, D.dom, b, t, D.dps * (D.dom === 'g' ? 0.75 : 1) * (b.t === 'hq' && G.planets[b.p].own === b.s ? 1.8 : 1) * (G.edge ? G.edge[b.s] : 1)); } }
      }
      if (b.q.length) {
        const tr = OC.PLANETS[b.p].tr; b.qt += dt * boost * ((tr === 'rec' && D.dom === 'g') || (tr === 'dock' && D.dom === 's') ? 1.5 : 1);
        const t = b.q[0];
        if (b.qt >= U[t].time) { b.qt = 0; b.q.shift(); const to = b.to ? b.to.shift() : 0; const dir = b.s ? -1 : 1; recruit(t, b.s, b.p, b.x + (D.dom === 'g' ? dir * 90 : 0), b.y + (D.dom === 'g' ? 0 : 160), to); }
      }
    }
    // the side behind digs in (war bonds, home defence); the leader pays upkeep for its conquests
    const L = lead(0), gap = Math.max(0, Math.abs(L) - 1), late = G.t > 1700 ? 0 : 1;
    const wb = S.TUNE.wb * late;
    if (gap) { const lo = L > 0 ? 1 : 0; inc[lo] *= 1 + wb * gap; inc[1 - lo] *= Math.max(0.7, 1 - S.TUNE.up * late * gap); }
    G.edge = [1, 1]; if (gap) G.edge[L > 0 ? 1 : 0] = 1 + Math.min(0.2, S.TUNE.edge * late * gap);
    if (!G.fair) { inc[1] *= S.TUNE.inc[G.diff]; G.edge[1] *= S.TUNE.dmg[G.diff]; }
    inc[0] *= 1 + 0.12 * G.tech[0].e; inc[1] *= 1 + 0.12 * G.tech[1].e;
    G.inc = inc; G.cr[0] += inc[0] * dt; G.cr[1] += inc[1] * dt;
  }

  function territory(dt) {
    G.planets.forEach((pl, p) => {
      pl.heat.g = Math.max(0, pl.heat.g - dt * 0.15); pl.heat.s = Math.max(0, pl.heat.s - dt * 0.15);
      // siege: the owner is outnumbered more than 2:1 on the ground and has lost the orbit or its supply line
      const so = pl.own, sa = so >= 0 ? other(so) : -1;
      pl.siege = so >= 0 && C.str[p].g[sa] > 2 * C.str[p].g[so] + 1 && (S.orbitCtl(p) === sa || !supplied(so, p)) ? sa + 1 : 0;
      if (pl.siege && OC.PLANETS[p].tr !== 'cap') { const hq = C.b[p].find(b => b.s === so && b.t === 'hq'); if (hq) hq.hp -= dt * 14; }
      for (const q of pl.spots) {
        const n = [0, 0]; for (const u of C.g[p]) if (dist(u.x, u.y, q.x, q.y) < OC.POST_R + 15) n[u.s] += U[u.t].str;
        const s = n[0] && !n[1] ? 0 : n[1] && !n[0] ? 1 : -1;
        if (s < 0) { if (pl.own >= 0 && !n[other(pl.own)] && C.str[p].g[other(pl.own)] < 0.1) { q.c = clamp(q.c + (pl.own ? -1 : 1) * dt * 0.06, -1, 1); if (Math.abs(q.c) > 0.6 && (q.c > 0) === (pl.own === 0)) q.own = pl.own; } continue; }
        q.c = clamp(q.c + (s ? -1 : 1) * dt * (pl.own === other(s) ? (OC.PLANETS[p].tr === 'cap' || OC.PLANETS[p].tr === 'fort' ? 0.025 : 0.035) : 0.04) * (0.8 + pl.spots.length * 0.15) * (G.t > 1000 ? 1.6 : 1) * (pl.siege === s + 1 ? 1.8 : 1) * Math.min(2, 0.7 + n[s] * 0.2), -1, 1);
        const was = q.own;
        if (q.own === 0 && q.c <= 0) q.own = -1; if (q.own === 1 && q.c >= 0) q.own = -1;
        if (q.c >= 0.6) q.own = 0; if (q.c <= -0.6) q.own = 1;
        if (was !== q.own && q.own >= 0) {
          const cap = G.offs.find(o => o.s === 0 && o.d === 'g' && o.l === 1 && S.where(o) === p) || S.master(0, 'g');
          if (q.own === 0) S.say(cap, '✅', spotName(p, q.x, q.y) + ' taken on ' + PN(p), p, 'g', 0);
          else S.say(cap, '🚩', 'lost ' + spotName(p, q.x, q.y) + ' on ' + PN(p), p, 'g', pl.own === 0 ? 1 : 0);
        }
      }
      for (const s of [0, 1]) {
        if (pl.own === s) continue;
        const held = pl.spots.filter(q => q.own === s).length;
        const hqUp = C.b[p].some(b => b.s !== s && b.t === 'hq');
        if (OC.PLANETS[p].tr === 'cap' && !S.exposed(p)) continue;
        const N = pl.spots.length, theirs = pl.spots.filter(q => q.own === other(s)).length;
        if (((held === N || (held >= N - 1 && C.str[p].g[other(s)] < 1.5 && C.str[p].g[s] > 2 && OC.PLANETS[p].tr !== 'cap')) && !(hqUp && pl.own >= 0 && C.str[p].g[other(s)] > 2 && pl.siege !== s + 1) && !(hqUp && OC.PLANETS[p].tr === 'cap')) || (held >= Math.ceil(N * 0.6) && !theirs && C.str[p].g[other(s)] < 0.1 && !hqUp)) {
          pl.flip += dt;
          if (pl.flip > (pl.own >= 0 ? (pl.siege === s + 1 ? 8 : 15) : 8)) capture(p, s);
        }
      }
      if (pl.spots.filter(q => q.own === 0).length > 1 && pl.spots.filter(q => q.own === 1).length > 1) pl.flip = 0;
      // bombardment
      const oc = S.orbitCtl(p);
      if (oc >= 0 && C.str[p].s[oc] > 1) {
        pl.bomb[oc] -= dt;
        if (pl.bomb[oc] <= 0) {
          const want = pl.bombOn === oc || G.offs.some(o => o.s === oc && o.d === 's' && o.l === 2 && o.p === p && !o.tr && o.tasks[0] && o.tasks[0].k === 'attack');
          const foes = C.g[p].filter(u => u.s !== oc);
          const tgt = foes[Math.floor(rnd() * foes.length)] || C.b[p].find(b => b.s !== oc && B[b.t].dom === 'g' && !B[b.t].line);
          if (want && tgt) { bombard(p, oc, tgt.x, tgt.y); pl.bomb[oc] = pl.bombOn === oc ? 4 : 9; } else pl.bomb[oc] = 3;
        }
      }
    });
  }
  function bombard(p, s, x, y) {
    for (const u of C.g[p]) if (u.s !== s && dist(u.x, u.y, x, y) < 90) hurt(p, u, 12);
    for (const b of C.b[p]) if (b.s !== s && B[b.t].dom === 'g' && b.t !== 'road' && dist(b.x, b.y, x, y) < 90) hurt(p, b, 30);
    if (S.view === p) fx.push({ k: 'bomb', d: 'g', p, x, y, s, t: 0, T: 1.2 });
    G.planets[p].heat.g = Math.min(1, G.planets[p].heat.g + 0.3);
  }
  // a capital can only fall once the attacker controls 5 worlds
  S.need = () => G.t > 1200 ? 5 : 6;
  S.exposed = p => { const a = p === 0 ? 1 : 0; return G.planets.filter(q => q.own === a).length >= S.need(); };
  // sudden death after 25 minutes: whoever leads by 3 worlds wins; smaller leads decide later matches
  function suddenDeath() {
    if (G.t < 1500 || G.over >= 0) return;
    const L = lead(0);
    const need = G.t >= 1860 ? 1 : G.t >= 1680 ? 2 : 3;
    if (L >= need) { G.over = 0; return; }
    if (L <= -need) { G.over = 1; return; }
    // After 34 minutes of stalemate, decide by captured posts, then army strength, then kills.
    if (G.t >= 2040) {
      const score = [0, 1].map(s => [
        G.planets.reduce((a, pl) => a + pl.spots.filter(q => q.own === s).length, 0),
        G.units.reduce((a, u) => a + (u.s === s && u.hp > 0 ? ustr(u) : 0), 0),
        G.stats.kills[s]
      ]);
      for (let i = 0; i < score[0].length; i++) {
        if (score[0][i] !== score[1][i]) { G.over = score[0][i] > score[1][i] ? 0 : 1; return; }
      }
    }
  }
  S.canBomb = (p, s) => S.orbitCtl(p) === s && C.str[p].s[s] > 1;
  function capture(p, s) {
    const pl = G.planets[p]; const was = pl.own; pl.own = s; pl.flip = 0; pl.bombOn = -1; pl.milN = 0; supply();
    for (const q of pl.spots) { q.own = s; q.c = s ? -1 : 1; }
    for (const b of C.b[p]) if (b.s !== s && B[b.t].dom === 'g') { if (b.t === 'road') b.s = s; else { b.hp = 0; } }
    cleanup();
    if (!C.b[p].some(b => b.s === s && b.t === 'hq')) { const q = pl.spots[s ? pl.spots.length - 1 : 0]; const spot = findSpot('hq', s, p, q.x, q.y); if (spot) mkB('hq', s, p, spot.x, spot.y, 1); cache(); }
    if (was >= 0) G.cr[s] += 100;
    for (const o of G.offs) if (o.s === s && o.l >= 1 && S.where(o) === p) gainXp(o, o.l === 1 ? 8 : 4);
    const m = S.master(0, 'g'); m.cool = {};
    S.say(m, s === 0 ? '🏆' : '💥', s === 0 ? PN(p) + ' is ours!' : PN(p) + ' has fallen', p, 'g', 2);
    for (const o of G.offs) if (o.l === 0) o.next = G.t + 1;
    const cnt = [0, 1].map(k => G.planets.filter(q => q.own === k).length);
    if (G.planets[8].own === 0 || cnt[0] >= 8 || (G.t > 1200 && cnt[0] >= 7)) G.over = 0; else if (G.planets[0].own === 1 || cnt[1] >= 8 || (G.t > 1200 && cnt[1] >= 7)) G.over = 1;
  }
  function findSpot(t, s, p, x, y) {
    for (let r = 0; r < 700; r += 60) for (let a = 0; a < 6.28; a += r ? 60 / r : 7) { const X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r; if (S.valid(t, s, p, X, Y)) return S.snap(t, X, Y); }
    return null;
  }
  S.findSpot = findSpot;
  function findOrbit(t, s, p) {
    const a0 = s ? 0 : Math.PI;
    for (let i = 0; i < 40; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.floor(i / 4) * 0.4, R = OC.RINGS[(i >> 1) % 2]; const x = Math.cos(a) * R, y = Math.sin(a) * R; if (S.valid(t, s, p, x, y)) return { x, y }; }
    return null;
  }
  S.findOrbit = findOrbit;

  function cleanup() {
    let ch = false, fell = null;
    for (const u of G.units) if (u.hp <= 0) {
      ch = true; const o = C.off[u.o]; o.lost++; o.recent = (o.recent || 0) + 1; G.stats.kills[other(u.s)]++; (fell = fell || []).push(o);
      if (S.view === o.p) fx.push({ k: 'boom', d: U[u.t].dom, p: o.p, x: u.x, y: u.y, s: u.s, t: 0, T: 0.9, r: U[u.t].r * 2 });
    }
    for (const b of G.blds) if (b.hp <= 0) { ch = true; if (!b.sold && S.view === b.p) fx.push({ k: 'boom', d: B[b.t].dom, p: b.p, x: b.x, y: b.y, s: b.s, t: 0, T: 1.2, r: (B[b.t].r || B[b.t].size * 30) * 1.6 }); }
    if (ch) { G.units = G.units.filter(u => u.hp > 0); G.blds = G.blds.filter(b => b.hp > 0); cache(); }
    if (fell) for (const o of fell) {
      const gen = C.off[o.up], w = o.d === 'g' ? 0.5 : 1;
      gen.toll = (gen.toll || 0) + w;
      if (o.s === 0 && G.t - G.lastFall < 90) continue;
      if (gen.toll > 14 && rnd() < 0.04 * w) { gen.toll = 0; if (!o.s) G.lastFall = G.t; fall(gen); }
      else if (!C.grp[o.id] && o.lost >= 3 && rnd() < 0.35) { if (!o.s) G.lastFall = G.t; fall(o); }
    }
  }

  function expire() {
    G.tasks = G.tasks.filter(t => {
      const pl = G.planets[t.p], age = G.t - t.at; let done = false;
      if (t.k === 'attack' && age > 5) {
        if (t.d === 'g') done = t.x == null ? pl.own === t.s : (age > 20 && threatAt(t.p, 'g', t.s, t.x, t.y, 250) === 0 && threatAt(t.p, 'g', other(t.s), t.x, t.y, 200) > 0 && !pl.spots.some(q => q.own !== t.s && dist(q.x, q.y, t.x, t.y) < 150));
        else done = S.force(t.p, 's', other(t.s)) < 0.1 && S.force(t.p, 's', t.s) > 0 && age > 15;
      }
      if (t.k === 'scout' && age > 90) done = true;
      if (!done && t.k === 'attack' && age > 200) {
        const me = S.force(t.p, t.d, t.s), th = S.force(t.p, t.d, other(t.s));
        if (me < th * 0.6 || (me < 0.5 && age > 240)) { const o = G.offs.find(o => o.l === 1 && o.tasks.some(q => q.src === t.id)) || S.master(t.s, t.d); S.say(o, '❌', 'attack on ' + PN(t.p) + ' stalled, regrouping', t.p, t.d, 2); S.master(t.s, t.d).next = G.t; return false; }
      }
      if (done) { const o = G.offs.find(o => o.l === 1 && o.tasks.some(q => q.src === t.id)) || S.master(t.s, t.d); S.say(o, '✅', (t.d === 's' ? 'orbit clear at ' : 'done at ') + PN(t.p), t.p, t.d, 1); S.master(t.s, t.d).next = G.t; }
      return !done;
    });
  }

  // ---------- strategic AI (red, and optional blue quartermaster) ----------
  // Home guard: an invaded world with no defenders musters militia from its HQ.
  function militia() {
    G.planets.forEach((pl, p) => {
      if (pl.milN && pl.own >= 0 && C.str[p].g[other(pl.own)] < 0.1 && G.t > (pl.mil || 0) + 120) { pl.milN--; pl.mil = G.t; }
      const s = pl.own; if (s < 0 || C.str[p].g[other(s)] < 0.5 || C.str[p].g[s] > 2) return;
      if ((pl.milN || 0) >= (OC.PLANETS[p].tr === 'cap' ? 4 : 2)) return;
      if ((pl.mil || 0) > G.t) return;
      const hq = C.b[p].find(b => b.s === s && b.t === 'hq'); if (!hq) return;
      pl.mil = G.t + (OC.PLANETS[p].tr === 'cap' ? 30 : lead(s) < -1 ? 60 : 90);
      if (S.used(s) > S.cap(s) + 6) return;
      const cap = G.offs.find(o => o.s === s && o.d === 'g' && o.l === 2 && !(C.grp[o.id] || []).length && !G.reinf.some(r => r.o === o.id));
      if (!cap) return;
      cap.p = p; cap.dest = p; cap.tr = null; cap.wait = 0; cap.fall = 0; cap.emb = 0; cap.tasks = [];
      pl.milN = (pl.milN || 0) + 1;
      for (let i = 0; i < 3; i++) { const u = join('inf', cap, hq.x + (s ? -40 : 40), hq.y + (i - 1) * 30); if (u) { u.arrive = 'base'; fx.push({ k: 'exit', d: 'g', p, x: u.x, y: u.y, s, t: 0, T: 1.6 }); } }
      S.master(s, 'g').next = G.t;
    });
  }
  // Strategic offensives: mass two generals on the weakest reachable world.
  function strategy(s) {
    if (G.t < G.wave[s]) return;
    const dk = s === 1 && !G.fair ? G.diff : 1;
    G.wave[s] = G.t + [230, 150, 120][dk] + rnd() * 60;
    const e = other(s), m = S.master(s, 'g'), total = S.strength(m);
    const foeEst = G.planets.reduce((a, _, p) => a + est(s, p, 'g'), 0);
    if (total < 20 || total < foeEst * [1.1, 0.8, 0.7][dk]) return;
    let best = -1, bs = -1e9;
    G.planets.forEach((pl, p) => {
      if (pl.own === s || !OC.ADJ[p].some(n => G.planets[n].own === s) || (OC.PLANETS[p].tr === 'cap' && !S.exposed(p))) return;
      const sc = -est(s, p, 'g') - est(s, p, 's') * 0.6 + (pl.own < 0 ? 4 : 0) + (OC.PLANETS[p].tr === 'ore' ? 2 : 0) + (OC.PLANETS[p].tr === 'cap' ? 30 : 0) + rnd() * 6;
      if (sc > bs) { bs = sc; best = p; }
    });
    if (best < 0) return;
    G.tasks = G.tasks.filter(t => t.s !== s || t.raid);
    S.order(s, { d: 'g', k: 'attack', p: best, prio: 2, why: 'Grand offensive on ' + PN(best) });
    S.order(s, { d: 's', k: 'attack', p: best, prio: 2, why: 'Escort the offensive' });
    if (s === 1) S.say(S.master(0, 'g'), '🚨', 'enemy offensive aimed at ' + PN(best), best, 'g', 2);
  }
  // Secondary operations: a spare captain slips away to raid a lightly held enemy or neutral world,
  // so skirmishes and raids break out away from the main fronts.
  function raids(s) {
    G.raidT = G.raidT || [80, 110];
    if (G.t < G.raidT[s]) return;
    G.raidT[s] = G.t + (s === 1 && !G.fair ? [75, 45, 38][G.diff] : 45) + rnd() * 30;
    const e = other(s);
    // finish old raids
    for (const o of G.offs) if (o.raidP != null && (G.t > o.raidUntil || !(C.grp[o.id] || []).length || o.tr == null && o.p === o.raidP && C.str[o.p][o.d][e] < 0.3 && G.t > o.raidUntil - 60)) o.raidP = null;
    let d = rnd() < 0.4 ? 's' : 'g';
    const caps = G.offs.filter(o => o.s === s && o.d === d && o.l === 2 && o.raidP == null && !o.guard && !o.tr && (C.grp[o.id] || []).length >= 2);
    // a colony guard slips out to raid when its own world is quiet
    const guards = G.offs.filter(o => o.s === s && o.l === 2 && o.guard != null && o.raidP == null && !o.tr && o.p === o.guard && G.planets[o.p].own === s && C.str[o.p][o.d][e] < 0.5 && (C.grp[o.id] || []).length >= 2);
    const spare = caps.filter(o => {
      const p = o.p;
      if (C.str[p][d][e] > 0.5) return false;
      if (G.planets[p].own !== s) return false;
      const friends = C[d][p].filter(u => u.s === s).length;
      return friends - (C.grp[o.id] || []).length >= 2;
    }).sort((a, b) => S.strength(b) - S.strength(a));
    const pool = guards.length && (d === 'g' || !spare.length) ? guards : spare;
    if (!pool.length) return;
    const k = pool[0];
    const targets = [];
    G.planets.forEach((pl, p) => {
      if (pl.own === s || p === k.p) return;
      if (OC.PLANETS[p].tr === 'cap' && !S.exposed(p)) return;
      if (OC.hops[k.p][p] > 3) return;
      if (!OC.ADJ[p].some(n => G.planets[n].own === s) && OC.hops[k.p][p] > 2) return;
      const busy = C.str[p][d][0] > 0.5 && C.str[p][d][1] > 0.5;
      if (busy) return;
      if (G.offs.some(o => o.s === s && o.raidP === p)) return;
      const th = est(s, p, d);
      if (th > S.strength(k) * 1.6 + 1) return;
      targets.push({ p, sc: -th - OC.hops[k.p][p] + (C.str[p][d][e] > 0.3 ? 3 : 0) + rnd() * 2 });
    });
    if (!targets.length) return;
    targets.sort((a, b) => b.sc - a.sc);
    const p = targets[0].p;
    k.raidP = p; k.raidUntil = G.t + 150; k.dest = p;
    if (d === 'g' && S.denied(p, s)) {
      const esc = G.offs.find(o => o.s === s && o.d === 's' && o.l === 2 && o.guard != null && o.raidP == null && !o.tr && o.p === o.guard && (C.grp[o.id] || []).length >= 2 && C.str[o.p].s[e] < 0.5);
      if (esc) { esc.raidP = p; esc.raidUntil = G.t + 150; esc.dest = p; }
    }
    if (s === 0) S.say(C.off[k.up], '🏃', 'the ' + ord(k.num) + (d === 's' ? ' wing raiding the orbit of ' : ' raiding ') + PN(p), p, d, 1);
  }
  function economy(s, budget) {
    const spend = c => G.cr[s] - c >= budget;
    const mineB = G.blds.filter(b => b.s === s);
    const count = (t, p) => mineB.filter(b => b.t === t && (p == null || b.p === p)).length;
    const owned = G.planets.map((pl, i) => i).filter(i => G.planets[i].own === s);
    let ng = 0, ns = 0; const foe = {};
    for (const u of G.units) { if (u.s === s) { if (U[u.t].dom === 'g') ng += U[u.t].str; else ns += U[u.t].str; } else foe[u.t] = (foe[u.t] || 0) + 1; }
    const tryB = (t, p) => { if (!spend(B[t].cost)) return false; let sp; if (B[t].dom === 'g') { const hq = C.b[p].find(b => b.s === s && b.t === 'hq') || homeOf(s, 'g', p); sp = findSpot(t, s, p, hq.x + (rnd() - 0.5) * 400, hq.y + (rnd() - 0.5) * 500); } else sp = findOrbit(t, s, p); return sp && S.build(t, s, p, sp.x, sp.y); };
    const full = S.used(s) > S.cap(s) - 4;
    if (G.qm !== 1 || s === 1) { const k = ['g', 's', 'e'].sort((a, b) => G.tech[s][a] - G.tech[s][b])[0], c = S.techCost(s, k); if (c && G.cr[s] > c + (full ? 50 : 250)) { S.research(s, k); return; } }
    if (owned.length) {
      const p = owned[Math.floor(rnd() * owned.length)];
      if (!count('barracks') && tryB('barracks', p)) return;
      if (!count('shipyard') && tryB('shipyard', p)) return;
      if (count('mine') < 3 + owned.length * 1.5 && count('mine', p) < 3 && rnd() < 0.5 && tryB('mine', p)) return;
      if (!count('barracks', p) && count('barracks') < 4 && tryB('barracks', p)) return;
      if (count('shipyard') < 2 && tryB('shipyard', p)) return;
      if (count('factory') < 1 + (owned.length > 3) && tryB('factory', p)) return;
      if (full || rnd() < 0.15) { const front = owned.find(i => OC.ADJ[i].some(n => G.planets[n].own !== s)); const q = front == null ? p : front; const t = ['turret', 'platform', 'harvester', 'shield', 'station', 'turret'][Math.floor(rnd() * 6)]; if (count(t, q) < (t === 'turret' || t === 'platform' ? 3 : 1) && tryB(t, q)) return; }
    }
    for (let i = 0; i < 3; i++) {
      const r = rnd(); let t;
      if (ns < ng * 0.65) t = (foe.corv || 0) > 6 && r < 0.5 ? 'frig' : r < 0.4 ? 'corv' : r < 0.7 ? 'frig' : 'cruiser';
      else t = !count('factory') || r < 0.5 ? 'inf' : r < 0.82 ? 'veh' : 'arty';
      if (!spend(U[t].cost)) return;
      const prods = mineB.filter(b => b.t === U[t].from && b.pr >= 1 && b.q.length < (U[t].dom === 'g' ? 3 : 2));
      if (!prods.length) continue;
      const score = b => (C.str[b.p][U[t].dom][s] > 0 ? 1 : 0) + rnd();
      prods.sort((a, b) => score(b) - score(a));
      S.train(t, s, prods[0].p, prods[0]);
      if (U[t].dom === 's') i++;
    }
  }
  S.economy = economy;

  // ---------- independent calls ----------
  const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  S.ord = ord;
  function initiative(o) {
    if (o.l !== 1 || G.t < (o.callT || 25 + (o.id % 20))) return;
    o.callT = G.t + 50 + rnd() * 40;
    const t = o.tasks[0]; if (!t || t.x != null || (t.k !== 'attack' && t.k !== 'defend')) return;
    const p = t.p, s = o.s, d = o.d, st = S.stance(o);
    const kids = S.kids(o).filter(k => k.p === p && !k.tr && C.grp[k.id]);
    if (!kids.length) return;
    const en = perceived(s, p, d); if (!en.length) return;
    const me = C.str[p][d][s], th = C.str[p][d][other(s)], h = homeOf(s, d, p), ec = center(en);
    const weak = kids.slice().sort((a, b) => (a.rep ? a.rep.pct : 1) - (b.rep ? b.rep.pct : 1))[0];
    const strong = kids.slice().sort((a, b) => S.strength(b) - S.strength(a))[0];
    let c = null;
    const tr = o.trait;
    const boldK = tr === 'bold' || tr === 'raider' || tr === 'hunter' ? 1.15 : tr === 'careful' || tr === 'warden' ? 0.85 : 1;
    if (d === 'g') {
      const pl = G.planets[p], wc = center(C.grp[weak.id]);
      if (th > me * [0.9, 1.25, 1.8][st] * boldK * (t.src ? 1.4 : 1) || (!t.src && weak.rep && weak.rep.pct < 0.5 && th > me && st < 2)) {
        const [x, y] = cl((wc.x + h.x) / 2, (wc.y + h.y) / 2); const q = { x, y }; unstick(p, q);
        c = { kind: 'back', k: 'defend', x: q.x, y: q.y, label: 'fallback ridge', all: 1, i: '🔙', text: 'pulling back to the ridge to save the ' + ord(weak.num) };
      } else {
        const open = pl.spots.filter(q => q.own !== s && seenThreat(p, d, s, q.x, q.y, 260) < 1).sort((a, b) => dist(b.x, b.y, h.x, h.y) - dist(a.x, a.y, h.x, h.y))[0];
        const r = rnd();
        if (me > th * [1.6, 1.2, 0.9][st] / boldK && r < (tr === 'steady' ? 0.3 : 0.5)) { const q = { x: ec.x, y: ec.y }; unstick(p, q); c = { kind: 'charge', k: 'attack', x: q.x, y: q.y, label: 'breakthrough', all: 1, i: '⚡', text: 'I see a gap, all units pushing through' }; }
        else if (open && kids.length > 1 && r < (tr === 'clever' || tr === 'raider' ? 0.9 : 0.75)) c = { kind: 'raid', k: 'attack', x: open.x, y: open.y, label: open.n, i: '🏃', text: 'sending the ' + ord(strong.num) + ' to raid ' + open.n };
        else if (kids.length > 1) {
          const a = Math.atan2(ec.y - h.y, ec.x - h.x) + (rnd() < 0.5 ? 1.3 : -1.3); const [x, y] = cl(ec.x + Math.cos(a) * 260, ec.y + Math.sin(a) * 260); const q = { x, y }; unstick(p, q);
          c = { kind: 'flank', k: 'attack', x: q.x, y: q.y, label: spotName(p, q.x, q.y), i: '↪️', text: 'swinging the ' + ord(strong.num) + ' around ' + spotName(p, q.x, q.y) };
        }
      }
    } else {
      if (th > me * [1, 1.4, 2][st]) c = { kind: 'back', k: 'defend', x: h.x, y: h.y, label: 'dock cover', all: 1, i: '🔙', text: 'falling back to cover, saving the ' + ord(weak.num) + ' wing' };
      else if (me > th * [1.6, 1.2, 0.9][st]) c = { kind: 'charge', k: 'attack', x: ec.x, y: ec.y, label: 'spearhead', all: 1, i: '⚡', text: 'all ships, spearhead into the ' + sector(ec.x, ec.y) + ' sector' };
    }
    if (!c) return;
    c.p = p; c.until = G.t + 22 + rnd() * 10; o.call = c;
    c.text += ({ bold: ', no hesitation', careful: ', carefully', steady: ', as planned', clever: ', they will not see it', hunter: ', hunting them down', warden: ', holding the line', raider: ', hit and run' })[tr] || '';
    if (s === 0 && G.t - G.lastCall > 20) { G.lastCall = G.t; o.cool = {}; S.say(o, c.i, c.text, p, d, 1.5); }
    else if (s === 0) { (o.log = o.log || []).push({ t: G.t, icon: c.i, text: c.text }); if (o.log.length > 6) o.log.shift(); o.bub = { icon: c.i, t: G.t }; }
    think(o, true);
  }
  S.initiative = initiative;

  // ---------- shaping the command structure ----------
  // Promote a captain to lead a new task force (a new general under the master), taking their company along.
  S.canPromote = function (c) {
    if (!c || c.l !== 2 || c.s !== 0 || !(C.grp[c.id] || []).length) return false;
    const m = S.master(0, c.d);
    return S.kids(m).length < 6 && S.kids(C.off[c.up]).length > 1;
  };
  S.promote = function (cid) {
    const c = C.off[cid]; if (!S.canPromote(c)) return '';
    const m = S.master(0, c.d), old = C.off[c.up];
    const gen = mkOff(0, c.d, 1, m.id);
    gen.n = c.n; gen.seed = c.seed; gen.trait = c.trait; gen.xp = c.xp || 0;
    gen.p = c.tr ? c.tr.to : c.p; gen.stance = old.stance;
    c.up = gen.id;
    c.n = freshName(0, c.d, 2); c.seed = Math.floor(rnd() * 1e6); c.trait = pickTrait(c.d, 2); c.xp = 0;
    const t = old.tasks[0];
    gen.tasks = [{ key: 'N' + gen.id, k: t ? t.k : 'defend', p: gen.p, x: null, y: null, prio: 1, why: t ? t.why : OC.PURPOSE[c.d].defend }];
    gen.prev = '';
    cache();
    S.say(gen, '⬆️', 'promoted to lead a new ' + (c.d === 'g' ? 'task force' : 'fleet group'), gen.p, c.d, 3);
    S.pulse(m, gen, 'down');
    think(m, true); S.rollupAll();
    return '⬆️ ' + S.title(gen) + ' leads a new command';
  };
  // Merge general b into general a: b's captains join a, and b's post is closed.
  S.canMerge = function (a, b) {
    return a && b && a !== b && a.l === 1 && b.l === 1 && a.s === 0 && b.s === 0 && a.d === b.d && S.kids(S.master(0, a.d)).length > 2;
  };
  S.merge = function (aid, bid) {
    const a = C.off[aid], b = C.off[bid]; if (!S.canMerge(a, b)) return '';
    for (const k of S.kids(b).slice()) k.up = a.id;
    G.tasks = G.tasks.filter(t => t.who !== b.id);
    if (G.dest[a.d] === b.id) G.dest[a.d] = a.id;
    G.offs.splice(G.offs.indexOf(b), 1);
    cache();
    S.say(a, '🔗', 'took over ' + b.n + '\'s ' + (a.d === 'g' ? 'companies' : 'wings'), S.where(a), a.d, 3);
    think(S.master(0, a.d), true); S.rollupAll();
    return '🔗 ' + b.n + ' merged into ' + S.title(a);
  };

  // ---------- request cards ----------
  function addCard(q) {
    const key = q.i + q.p + q.d;
    if ((G.ccool[key] || 0) > G.t || G.cards.length >= 2 || G.t < G.lastCard) return false;
    G.ccool[key] = G.t + 180; G.lastCard = G.t + 60;
    G.cards.push(Object.assign({ id: id(), until: G.t + 45, born: Date.now() }, q));
    return true;
  }
  function cards() {
    G.cards = G.cards.filter(c => c.until > G.t && !(c.born && Date.now() - c.born > 75000));
    if (G.qm === 2) return;
    for (const d of ['g', 's']) for (const q of S.master(0, d).rep.req) {
      const o = C.off[q.o] || S.master(0, d);
      if ((q.i === '➕' || q.i === '🆘') && o.helpComing > G.t) continue;
      if (addCard({ i: q.i, text: q.text, p: q.p, d: q.d, o: o.id, who: S.title(o) })) return;
    }
    // an idle general proposes an attack on a weak neighbour
    if (G.t > 150 && G.t > G.lastCard && rnd() < 0.04) {
      const m = S.master(0, 'g'), gen = S.kids(m).filter(k => k.tasks[0] && !k.tasks[0].src && S.strength(k) > 6 && S.stance(k) > 0).sort((a, b) => S.strength(b) - S.strength(a))[0];
      if (!gen) return;
      const c = G.planets.map((_, i) => i).filter(i => G.planets[i].own === 1 && (i !== 8 || S.exposed(8)) && OC.ADJ[i].some(n => G.planets[n].own === 0) && !G.tasks.some(t => !t.s && t.p === i)).sort((a, b) => est(0, a, 'g') - est(0, b, 'g'))[0];
      if (c != null && est(0, c, 'g') < S.strength(m) * 0.4) addCard({ i: '⚔️', text: PN(c) + ' looks weak. Attack?', p: c, d: 'g', o: gen.id, who: S.title(gen) });
    }
  }
  S.cards = () => G.cards;
  S.grant = function (q) {
    if (q.i === '➕') {
      const t = q.d === 'g' ? 'inf' : 'corv', want = q.d === 'g' ? 5 : 3; let n = 0;
      const ps = OC.PLANETS.map((_, i) => i).sort((x, y) => OC.hops[q.p][x] - OC.hops[q.p][y]);
      for (const p of ps) while (n < want && S.train(t, 0, p, null, q.o)) n++;
      return n ? '➕ ' + n + ' reinforcements queued' : S.used(0) + 1 > S.cap(0) ? '📦 Supply full' : '💰 Can\'t afford reinforcements';
    }
    const k = q.d === 's' || G.planets[q.p].own !== 0 ? 'attack' : 'defend';
    if (q.i === '🆘') {
      // send real reinforcements from the nearest source that can train them; they travel and arrive visibly
      const gen = C.off[q.o]; rally(q.p, q.d);
      const t = q.d === 'g' ? 'inf' : 'corv', want = q.d === 'g' ? 4 : 2; let n = 0;
      const to = gen && gen.l === 1 ? gen.id : gen && gen.l === 2 ? gen.up : 0;
      const ps = OC.PLANETS.map((_, i) => i).sort((x, y) => OC.hops[q.p][x] - OC.hops[q.p][y]);
      for (const p of ps) while (n < want && S.train(t, 0, p, null, to)) n++;
      if (gen) gen.helpComing = G.t + 150;
      if (n) return '➕ ' + n + ' reinforcements sent to ' + PN(q.p);
      S.order(0, { d: q.d, k, p: q.p, prio: 2 });
      return '👍 Help sent to ' + PN(q.p);
    }
    S.order(0, { d: q.d, k, p: q.p, prio: 2 });
    if (q.i === '⚔️') S.order(0, { d: 's', k: 'attack', p: q.p, prio: 1 });
    return '👍 ' + (q.i === '⚔️' ? 'Attack on ' : 'Help sent to ') + PN(q.p);
  };
  S.answer = function (cid, yes) {
    const c = G.cards.find(c => c.id === cid); if (!c) return '';
    G.cards = G.cards.filter(x => x !== c);
    if (!yes) { G.ccool[c.i + c.p + c.d] = G.t + 240; return ''; }
    const r = S.grant(c); S.rollupAll(); return r;
  };

  let slow = 0;
  S.step = function (dt) {
    if (G.over >= 0) return;
    G.t += dt;
    for (const o of G.offs) { if (G.t >= o.next) think(o, false); if (o.l === 2) travel(o, dt); }
    G.lod = (G.lod || 0) + 1;
    for (let p = 0; p < G.planets.length; p++) {
      const far = S.view !== p;
      if (far && (G.lod + p) % 2) continue;
      const ddt = far ? dt * 2 : dt;
      fight(p, 'g', ddt); fight(p, 's', ddt);
    }
    buildings(dt); territory(dt); cleanup(); wire();
    slow -= dt;
    if (slow <= 0) {
      slow = 1;
      for (const o of G.offs) if (o.l === 2) morale(o);
      expire(); deliver(); intel(); sense(); militia(); S.rollupAll(); cards(); suddenDeath();
      for (const o of G.offs) if (o.l === 1) { if (o.call && o.call.until <= G.t) { o.call = null; o.next = G.t; } initiative(o); }
      raids(0); raids(1);
      aiProbe(1); if (G.qm === 2) aiProbe(0);
      if (G.qm === 2 && rnd() < 0.5) { strategy(0); strategy(1); } else { strategy(1); if (G.qm === 2) strategy(0); }
      G.ai[1] -= 1; if (G.ai[1] <= 0) { G.ai[1] = 4; economy(1, 50); }
      if (G.qm) { G.ai[0] -= 1; if (G.ai[0] <= 0) { G.ai[0] = 4; economy(0, G.qm === 2 ? 50 : 250); } }
    }
  };
})(window.OC);
