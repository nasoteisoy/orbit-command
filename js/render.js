(function (OC) {
  const { B, U, R, clamp, smooth, lerp } = OC;
  const S = OC.Sim;
  const V = OC.View = { cam: { x: 0, y: 0, z: 0.02 }, tg: { x: 0, y: 0, z: 0.02 }, W: 800, H: 600, m: 600, focus: 0, time: 0, ghost: null, sel: null, hover: null };
  const COL = V.COL = ['#3fa9ff', '#ff4d5e'], LT = ['#bfe3ff', '#ffc9c9'], DK = ['#123a66', '#661a24'], NEU = '#9aa4b5';
  const col = s => s < 0 ? NEU : COL[s];
  let cv, g, dpr = 1;

  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; };
  const glowC = {};
  function glow(c) {
    if (glowC[c]) return glowC[c];
    const k = mk(64), x = k.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, c); gr.addColorStop(0.35, c + '88'); gr.addColorStop(1, c + '00');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return glowC[c] = k;
  }
  function blit(c, x, y, r, a) { if (a <= 0.01) return; const o = g.globalAlpha; g.globalAlpha = o * Math.min(1, a); g.drawImage(glow(c), x - r, y - r, r * 2, r * 2); g.globalAlpha = o; }

  // particles, adapted from the space-particles soft sprite system
  const parts = [];
  function burst(p, x, y, n, c, sp, sz) { for (let i = 0; i < n && parts.length < 500; i++) { const a = Math.random() * 6.283, v = sp * (0.3 + Math.random()); parts.push({ p, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0, L: 0.4 + Math.random() * 0.6, c, s: sz * (0.6 + Math.random() * 0.8) }); } }

  // ---------- backdrop ----------
  let neb, stars = [];
  function initBg() {
    neb = mk(1024); const x = neb.getContext('2d'), r = OC.rng(7);
    x.fillStyle = '#05070f'; x.fillRect(0, 0, 1024, 1024);
    const cs = ['40,70,160', '110,50,150', '20,110,130', '140,50,80'];
    for (let i = 0; i < 26; i++) { const px = r() * 1024, py = r() * 1024, rr = 120 + r() * 300, c = cs[i % 4]; const gr = x.createRadialGradient(px, py, 0, px, py, rr); gr.addColorStop(0, 'rgba(' + c + ',0.16)'); gr.addColorStop(1, 'rgba(' + c + ',0)'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 1024); }
    for (let i = 0; i < 260; i++) stars.push({ x: r(), y: r(), d: 0.2 + r() * 0.8, s: r() * 1.3 + 0.4, t: r() * 6 });
  }

  // ---------- terrain ----------
  let terr = {}, mip = {};
  V.reset = () => { terr = {}; mip = {}; for (const k in fronts) delete fronts[k]; V.resize(); };
  function blob(x, cx, cy, r, seed, n) { const q = OC.rng(seed); const ph = [q() * 6, q() * 6, q() * 6]; x.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * 6.2832; const amp = r > 500 ? 0.35 : 1; const k = 1 + amp * (0.12 * Math.sin(a * 3 + ph[0]) + 0.07 * Math.sin(a * 5 + ph[1]) + 0.04 * Math.sin(a * 9 + ph[2])); const px = cx + Math.cos(a) * r * k, py = cy + Math.sin(a) * r * k; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.closePath(); }
  function terrain(p) {
    if (terr[p]) return terr[p];
    const N = 1024, c = mk(N), x = c.getContext('2d'), P = OC.PLANETS[p], b = OC.BIOMES[P.biome], T = OC.terrain[p], r = OC.rng(P.seed * 3);
    x.translate(N / 2, N / 2); x.scale(N / 2 / R, N / 2 / R);
    x.beginPath(); x.arc(0, 0, R, 0, 7); x.clip();
    const sg = x.createRadialGradient(0, 0, 700, 0, 0, R); sg.addColorStop(0, b.sea); sg.addColorStop(1, b.deep); x.fillStyle = sg; x.fillRect(-R, -R, 2 * R, 2 * R);
    x.globalAlpha = 0.35; x.fillStyle = '#fff'; blob(x, 0, 0, 880, P.seed); x.fill(); x.globalAlpha = 1;
    x.fillStyle = b.land; blob(x, 0, 0, 860, P.seed); x.fill();
    x.save(); blob(x, 0, 0, 860, P.seed); x.clip();
    for (let i = 0; i < 40; i++) { x.globalAlpha = 0.35; x.fillStyle = i % 3 ? b.land2 : b.deco2; blob(x, (r() - 0.5) * 1600, (r() - 0.5) * 1600, 60 + r() * 160, i + P.seed); x.fill(); }
    x.globalAlpha = 0.08; for (let i = 0; i < 1500; i++) { x.fillStyle = i % 2 ? '#000' : '#fff'; x.fillRect((r() - 0.5) * 1800, (r() - 0.5) * 1800, 6, 6); }
    x.globalAlpha = 1;
    for (const h of T.hills) for (let k = 0; k < 4; k++) { x.globalAlpha = 0.18; x.fillStyle = b.hi; blob(x, h.x, h.y, h.r * (1 - k * 0.22), k + p); x.fill(); x.globalAlpha = 0.15; x.strokeStyle = '#000'; x.lineWidth = 3; x.stroke(); }
    x.globalAlpha = 1;
    for (const gr of T.groves) {
      x.globalAlpha = 0.25; x.fillStyle = b.deco; blob(x, gr.x, gr.y, gr.r, gr.r | 0); x.fill(); x.globalAlpha = 0.85;
      for (let i = 0; i < 16; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * gr.r * 0.9, px = gr.x + Math.cos(a) * d, py = gr.y + Math.sin(a) * d, s = 10 + r() * 10;
        x.fillStyle = 'rgba(0,0,0,0.2)'; x.beginPath(); x.arc(px + 5, py + 6, s, 0, 7); x.fill();
        x.fillStyle = i % 2 ? b.deco : b.deco2; x.beginPath(); x.arc(px, py, s, 0, 7); x.fill(); }
    }
    x.globalAlpha = 1;
    const wet = T.rocks.filter(k => k.k === 'water'), dry = T.rocks.filter(k => k.k !== 'water');
    const wcol = P.biome === 'ice' ? '#1c3f66' : P.biome === 'ember' ? '#e8562a' : b.sea;
    for (const [pad, c] of [[10, 'rgba(0,0,0,0.25)'], [0, wcol]]) { x.fillStyle = c; x.beginPath(); for (const k of wet) { x.moveTo(k.x + k.r + pad, k.y); x.arc(k.x, k.y, k.r + pad, 0, 7); } x.fill(); }
    x.fillStyle = P.biome === 'ember' ? 'rgba(255,200,80,0.5)' : 'rgba(255,255,255,0.12)'; x.beginPath(); for (const k of wet) { x.moveTo(k.x + k.r * 0.5, k.y); x.arc(k.x, k.y, k.r * 0.5, 0, 7); } x.fill();
    for (const c of T.chokes) { x.fillStyle = T.kind === 'pass' ? 'rgba(255,240,210,0.25)' : '#8a6f52'; x.fillRect(c.x - 95, c.y - 45, 190, 90); x.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = -90; i < 90; i += 22) x.fillRect(c.x + i, c.y - 45, 5, 90); }
    for (const k of dry) { x.fillStyle = 'rgba(0,0,0,0.3)'; blob(x, k.x + 10, k.y + 12, k.r, k.x | 0); x.fill(); x.fillStyle = b.rock; blob(x, k.x, k.y, k.r, k.x | 0); x.fill(); x.fillStyle = 'rgba(255,255,255,0.18)'; blob(x, k.x - 8, k.y - 8, k.r * 0.55, k.y | 0); x.fill(); }
    x.restore();
    return terr[p] = c;
  }
  function terrFor(p, rp) { if (rp * dpr > 140) return terrain(p); if (!mip[p]) { const c = mk(256); c.getContext('2d').drawImage(terrain(p), 0, 0, 256, 256); mip[p] = c; } return mip[p]; }
  let bgc = null;
  function backdrop() {
    if (!bgc) { bgc = mk(Math.ceil(V.W * 1.2), Math.ceil(V.H * 1.2)); const x = bgc.getContext('2d'), ns = Math.max(bgc.width, bgc.height); x.drawImage(neb, 0, 0, ns, ns); x.fillStyle = '#cfe0ff'; for (const s of stars) { x.globalAlpha = 0.3 + 0.45 * s.d; x.fillRect(s.x * bgc.width, s.y * bgc.height, s.s, s.s); } }
    const mx = (bgc.width - V.W) / 2, my = (bgc.height - V.H) / 2;
    g.drawImage(bgc, -mx - clamp(V.cam.x * 0.003, -mx, mx), -my - clamp(V.cam.y * 0.003, -my, my));
  }
  let shade, clouds;
  function initShade() {
    shade = mk(256); let x = shade.getContext('2d');
    x.beginPath(); x.arc(128, 128, 128, 0, 7); x.clip();
    let gr = x.createRadialGradient(90, 85, 10, 128, 128, 150); gr.addColorStop(0, 'rgba(255,255,255,0.18)'); gr.addColorStop(0.45, 'rgba(0,0,0,0)'); gr.addColorStop(0.8, 'rgba(0,0,10,0.55)'); gr.addColorStop(1, 'rgba(0,0,10,0.9)');
    x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
    gr = x.createRadialGradient(128, 128, 95, 128, 128, 128); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,20,0.5)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
    clouds = mk(512, 256); x = clouds.getContext('2d'); const r = OC.rng(99);
    for (let i = 0; i < 40; i++) { const px = r() * 256, py = r() * 256, s = 10 + r() * 30; for (const o of [0, 256]) { x.save(); x.translate(px + o, py); x.scale(2.2, 0.7); const q = x.createRadialGradient(0, 0, 0, 0, 0, s); q.addColorStop(0, 'rgba(255,255,255,0.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(-s, -s, s * 2, s * 2); x.restore(); } }
  }

  // ---------- camera ----------
  V.init = function (c) { cv = c; g = c.getContext('2d'); initBg(); initShade(); V.resize(); V.home(true); };
  V.resize = function () {
    V.W = window.innerWidth; V.H = window.innerHeight; V.m = Math.min(V.W, V.H);
    dpr = Math.min(window.devicePixelRatio || 1, V.maxDpr || 2); bgc = null; cv.width = V.W * dpr; cv.height = V.H * dpr;
    const portrait = V.H > V.W * 1.1;
    if (portrait !== V.portrait) { const had = V.portrait != null; V.portrait = portrait; OC.layout(portrait); if (had) V.home(true); }
    const b = OC.bounds, pad = 2600;
    V.zGal = Math.min(V.W / (b.x1 - b.x0 + pad * 2), (V.H - (portrait ? 330 : 200)) / (b.y1 - b.y0 + pad * 2));
    V.gy = b.cy - (portrait ? 30 : 10) / V.zGal;
    // frame orbit and ground inside the area left free by the HUD
    const top = portrait ? 120 : 60, bot = portrait ? 130 : 84, free = V.H - top - bot;
    V.oy = (top - bot) / 2;
    V.zOrb = Math.min(V.W / 4700, free / 4700); V.zGnd = Math.min(V.W / (V.m > 700 ? 1900 : 1650), free / 1800); V.zMax = V.m / 380;
  };
  V.toS = (x, y) => [(x - V.cam.x) * V.cam.z + V.W / 2, (y - V.cam.y) * V.cam.z + V.H / 2];
  V.toW = (sx, sy) => [(sx - V.W / 2) / V.cam.z + V.cam.x, (sy - V.H / 2) / V.cam.z + V.cam.y];
  V.nearest = function (x, y) { let bi = 0, bd = 1e9; OC.pos.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; bi = i; } }); return bi; };
  V.layer = function (z) { z = z || V.cam.z; return z < V.zOrb * 0.55 ? 'gal' : z < V.zOrb * 1.7 ? 's' : 'g'; };
  V.home = function (now) { V.fly = null; Object.assign(V.tg, { x: OC.bounds.cx, y: V.gy, z: V.zGal }); if (now) Object.assign(V.cam, V.tg); else startFly(); };
  function startFly() { V.fly = { x: V.cam.x, y: V.cam.y, z: V.cam.z, t: 0 }; const d = Math.hypot(V.tg.x - V.cam.x, V.tg.y - V.cam.y); V.fly.T = clamp(0.7 + Math.abs(Math.log(V.tg.z / V.cam.z)) * 0.25 + d / 30000, 0.7, 1.8); V.fly.dip = d > 4000 ? Math.max(0, Math.log(Math.min(V.cam.z, V.tg.z) / (V.m / d))) : 0; }
  V.go = function (p, layer, lx, ly) { const P = OC.pos[p]; V.focus = p; V.tg.x = P.x + (lx || 0); V.tg.z = layer === 'g' ? V.zGnd : layer === 'c' ? V.zGnd * 1.8 : V.zOrb; V.tg.y = P.y + (ly || 0) - V.oy / V.tg.z; startFly(); };
  // how far the view center may stray from the focused planet at zoom z
  function slack(z) { const k = smooth(Math.log(V.zGal * 1.2), Math.log(V.zOrb * 0.9), Math.log(z)); const inner = lerp(1100, 750, smooth(V.zOrb, V.zGnd, z)); return lerp(30000, inner, k * k * (3 - 2 * k)) ; }
  function constrain() {
    const t = V.tg, P = OC.pos[V.focus];
    if (t.z <= V.zGal * 1.05) { t.x = lerp(t.x, OC.bounds.cx, 0.5); t.y = lerp(t.y, V.gy, 0.5); return; }
    const lim = slack(t.z), dx = t.x - P.x, dy = t.y - P.y, d = Math.hypot(dx, dy);
    if (d > lim) { t.x = P.x + dx / d * lim; t.y = P.y + dy / d * lim; }
  }
  V.zoomAt = function (f, sx, sy) {
    V.fly = null; const t = V.tg;
    const nz = clamp(t.z * f, V.zGal, V.zMax);
    const ax = (sx - V.W / 2) / t.z + t.x, ay = (sy - V.H / 2) / t.z + t.y;
    if (t.z < V.zOrb * 0.6) V.focus = V.nearest(ax, ay);
    let nx = ax - (sx - V.W / 2) / nz, ny = ay - (sy - V.H / 2) / nz;
    if (f > 1 && nz < V.zOrb * 1.3) { // gently home in on the planet under the cursor
      const P = OC.pos[V.focus], k = clamp(Math.log(f) * 1.6, 0, 0.6);
      nx = lerp(nx, P.x, k); ny = lerp(ny, P.y, k);
    }
    if (f < 1 && nz < V.zOrb) { const k = clamp(-Math.log(nz / V.zGal) < 0.05 ? 1 : Math.log(1 / f) * 1.2, 0, 1); nx = lerp(nx, OC.bounds.cx, k); ny = lerp(ny, V.gy, k); }
    t.x = nx; t.y = ny; t.z = nz; constrain();
  };
  V.pan = function (dx, dy) { V.fly = null; const t = V.tg; t.x -= dx / t.z; t.y -= dy / t.z; const b = OC.bounds; t.x = clamp(t.x, b.x0 - 2000, b.x1 + 2000); t.y = clamp(t.y, b.y0 - 2000, b.y1 + 2000); if (t.z > V.zGal * 1.05) constrain(); V.cam.x = t.x; V.cam.y = t.y; };
  V.step = function (dir) { // +/- buttons
    const z = V.tg.z; if (V.layer(z) === 'gal' && dir > 0) { V.go(V.sel && V.sel.p != null ? V.sel.p : V.focus, 's'); return; }
    if (dir < 0 && z <= V.zOrb * 1.05) return V.home();
    V.zoomAt(dir > 0 ? 1.6 : 1 / 1.6, V.W / 2, V.H / 2);
  };
  function updCam(dt) {
    const c = V.cam, t = V.tg;
    if (V.fly) {
      const f = V.fly; f.t = Math.min(1, f.t + dt / f.T); const e = f.t < 0.5 ? 4 * f.t ** 3 : 1 - (-2 * f.t + 2) ** 3 / 2;
      const lz = lerp(Math.log(f.z), Math.log(t.z), e) - f.dip * Math.sin(Math.PI * e);
      c.z = Math.exp(lz);
      // move in proportion to scale so the target stays on screen
      let k = e; if (!f.dip && Math.abs(1 / t.z - 1 / f.z) > 1e-6) k = (1 / c.z - 1 / f.z) / (1 / t.z - 1 / f.z);
      c.x = lerp(f.x, t.x, k); c.y = lerp(f.y, t.y, k);
      if (f.t >= 1) { V.fly = null; Object.assign(c, t); }
      return;
    }
    const a = 1 - Math.exp(-dt * 10), iz0 = 1 / c.z, iz1 = 1 / t.z;
    c.z = Math.exp(lerp(Math.log(c.z), Math.log(t.z), a));
    const k = Math.abs(iz1 - iz0) > iz0 * 1e-3 ? (1 / c.z - iz0) / (iz1 - iz0) : a;
    c.x = lerp(c.x, t.x, k); c.y = lerp(c.y, t.y, k);
  }

  // ---------- drawing helpers ----------
  function circ(x, y, r) { g.beginPath(); g.arc(x, y, Math.max(0.1, r), 0, 6.2832); }
  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
  function text(s, x, y, sz, c, al) { g.font = '600 ' + sz + 'px system-ui,sans-serif'; g.textAlign = al || 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.strokeText(s, x, y); g.fillStyle = c || '#fff'; g.fillText(s, x, y); }
  function emoji(s, x, y, sz) { g.font = sz + 'px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(s, x, y); }
  function badge(x, y, s, shape, n, a) {
    g.globalAlpha = a; const w = 34, h = 18;
    rr(x - w / 2, y - h / 2, w, h, 9); g.fillStyle = DK[s]; g.fill(); g.lineWidth = 1.5; g.strokeStyle = COL[s]; g.stroke();
    g.fillStyle = COL[s];
    if (shape === 'g') g.fillRect(x - 12, y - 4, 8, 8); else if (shape === 'v') { circ(x - 8, y, 4.5); g.fill(); } else { g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x - 12, y - 5); g.lineTo(x - 12, y + 5); g.fill(); }
    g.font = '700 ' + (String(n).length > 2 ? 9.5 : 11) + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(n, x + 6, y + 0.5);
    g.globalAlpha = 1;
  }

  // enemy badge text from the field picture
  function foeTag(p, d) { const k = S.known(0, p, d, 2); if (k.unk) return null; if (!k.n) return null; return { k, s: (k.live ? '' : '~') + k.n, a: k.live ? 1 : 0.35 + 0.4 * k.sure }; }
  function pair(p, d, sx, y, a) {
    let n0 = 0; for (const u of S.cache()[d][p]) if (!u.s) n0++;
    const f = foeTag(p, d); if (!n0 && !f) return 0;
    const both = n0 && f;
    if (n0) badge(sx - (both ? 18 : 0), y, 0, d, n0, a);
    if (f) badge(sx + (both ? 18 : 0), y, 1, d, f.s, a * f.a);
    return 1;
  }
  function ghosts(p, d, X, Y, z) {
    const f = S.G.fog[0][p][d]; if (f.v || !f.gh) return;
    const k = S.known(0, p, d, 2), a0 = g.globalAlpha; g.globalAlpha = a0 * (0.15 + 0.4 * k.sure); g.strokeStyle = COL[1]; g.lineWidth = 1.5; g.beginPath();
    const r = Math.max(3, (d === 'g' ? 18 : 45) * z);
    for (const [x, y] of f.gh) { g.moveTo(X(x) + r, Y(y)); g.arc(X(x), Y(y), r, 0, 6.283); }
    g.stroke(); g.globalAlpha = a0;
  }

  // ---------- main draw ----------
  V.draw = function (dt) {
    V.time += dt; updCam(dt);
    const G = S.G, C = S.cache(), z = V.cam.z;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    backdrop();
    const galA = 1 - smooth(V.zGal * 1.6, V.zOrb * 0.7, z);
    S.view = V.layer() === 'gal' ? -1 : V.focus;
    V.tags.length = 0;
    drawLanes(galA);
    for (let p = 0; p < G.planets.length; p++) {
      const [sx, sy] = V.toS(OC.pos[p].x, OC.pos[p].y), ext = OC.SYS * 1.2 * z + 60;
      if (sx < -ext || sy < -ext || sx > V.W + ext || sy > V.H + ext) continue;
      drawSystem(p, sx, sy, z, galA);
    }
    drawTransit(z);
    drawMarks();
    drawPlans();
    drawSelBars();
    drawReinf();
    drawReinfTransit();
    V.gtags = [];
    if (V.layer() === 'gal' && V.selF) { // other generals of ours: tap one to send the selected force to help them
      const F = S.off(V.selF); const used = {};
      g.save();
      for (const m of S.kids(S.master(0, F ? F.d : 'g'))) {
        if (!F || m.id === F.id || S.strength(m) < 0.5) continue;
        const wp = S.where(m); if (wp < 0) continue;
        const [x, y0] = V.toS(OC.pos[wp].x, OC.pos[wp].y); const n = used[wp] || 0; used[wp] = n + 1;
        const y = y0 - Math.max(30, 1500 * z) - 16 - n * 18;
        const lab = '🎖️ ' + m.n + (m.helpComing > G.t ? ' ➕' : '');
        g.font = '700 11px system-ui'; const w = g.measureText(lab).width + 12;
        rr(x - w / 2, y - 9, w, 18, 9); g.fillStyle = 'rgba(10,40,30,0.85)'; g.fill(); g.strokeStyle = '#7dffb0'; g.lineWidth = 1.2; g.stroke();
        g.fillStyle = '#dfffea'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lab, x, y + 0.5);
        V.gtags.push({ x, y, w, o: m.id });
      }
      g.restore();
    }
    drawCmd(); drawSelF();
    updFx(dt);
  };

  function drawLanes(galA) {
    const G = S.G, a = 0.25 + 0.75 * galA;
    if (galA > 0.02) {
      // territory glow and the war front
      const mids = [];
      G.planets.forEach((pl, i) => { const ow = S.knownOwn(i); if (ow < 0) return; const [x, y] = V.toS(OC.pos[i].x, OC.pos[i].y); blit(COL[ow], x, y, 5200 * V.cam.z, 0.22 * galA); });
      const side = i => { const pl = G.planets[i], ko = S.knownOwn(i); if (ko >= 0) return ko; if (pl.own >= 0 && ko !== pl.own) return -1; const c = pl.spots.reduce((s, q) => s + q.c, 0); return c > 0.5 ? 0 : c < -0.5 ? 1 : -1; };
      for (const [i, j] of OC.LANES) { const A = side(i), Bs = side(j); if (A >= 0 && Bs >= 0 && A !== Bs) mids.push(V.toS((OC.pos[i].x + OC.pos[j].x) / 2, (OC.pos[i].y + OC.pos[j].y) / 2)); }
      G.planets.forEach((pl, i) => { if (side(i) < 0) mids.push(V.toS(OC.pos[i].x, OC.pos[i].y)); });
      if (mids.length > 1) {
        mids.sort((p, q) => V.portrait ? p[0] - q[0] : p[1] - q[1]);
        g.beginPath(); mids.forEach((m, i) => i ? g.lineTo(m[0], m[1]) : g.moveTo(m[0], m[1]));
        g.lineJoin = 'round'; g.strokeStyle = '#ffb347'; g.globalAlpha = 0.12 * galA; g.lineWidth = 14; g.stroke();
        g.globalAlpha = 0.45 * galA; g.lineWidth = 2; g.setLineDash([10, 8]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      }
    }
    for (const [i, j] of OC.LANES) {
      const [x0, y0] = V.toS(OC.pos[i].x, OC.pos[i].y), [x1, y1] = V.toS(OC.pos[j].x, OC.pos[j].y);
      const o0 = S.knownOwn(i), o1 = S.knownOwn(j);
      const c = o0 === o1 && o0 >= 0 ? COL[o0] : '#8fa3c8';
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1);
      g.globalAlpha = 0.12 * a; g.strokeStyle = c; g.lineWidth = 7; g.stroke();
      g.globalAlpha = 0.5 * a; g.lineWidth = 1.5; g.stroke();
      if (o0 >= 0 && o1 >= 0 && o0 !== o1 && galA > 0.05) { // front line across the lane
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, L = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
        g.globalAlpha = galA * (0.6 + 0.3 * Math.sin(V.time * 4)); g.strokeStyle = '#ffb347'; g.lineWidth = 3; g.setLineDash([5, 4]);
        g.beginPath(); g.moveTo(mx - nx * 22, my - ny * 22); g.lineTo(mx + nx * 22, my + ny * 22); g.stroke(); g.setLineDash([]);
      }
    }
    g.globalAlpha = 1;
    // player orders as arrows
    if (galA > 0.05) for (const o of G.offs) {
      if (o.s || o.l !== 1 || !o.tasks[0] || !o.tasks[0].src) continue;
      const t = o.tasks[0];
      for (const l of S.kids(o)) { const from = l.tr ? l.tr.from : l.p; if (from === t.p || from < 0 || !(S.cache().grp[l.id])) continue;
        const [x0, y0] = V.toS(OC.pos[from].x, OC.pos[from].y), [x1, y1] = V.toS(OC.pos[t.p].x, OC.pos[t.p].y);
        g.globalAlpha = galA * 0.8; g.strokeStyle = t.k === 'attack' ? '#ffd166' : '#7dffb0'; g.lineWidth = 2.5; g.setLineDash([8, 6]); g.lineDashOffset = -V.time * 20;
        g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + 30, (y0 + y1) / 2 - 30, x1, y1); g.stroke(); g.setLineDash([]); g.lineDashOffset = 0; break; }
    }
    g.globalAlpha = 1;
  }

  function drawSystem(p, sx, sy, z, galA) {
    const G = S.G, C = S.cache(), pl = G.planets[p], P = OC.PLANETS[p], bio = OC.BIOMES[P.biome];
    const rp = R * z, rel = rp / V.m;
    const det = smooth(V.zOrb * 0.35, V.zOrb * 0.75, z);      // orbit detail
    const gnd = smooth(V.zOrb * 1.15, V.zGnd * 0.9, z);       // surface reveal
    const X = x => sx + x * z, Y = y => sy + y * z;

    // atmosphere
    if (gnd < 0.99) { g.globalCompositeOperation = 'lighter'; blit(bio.atm, sx, sy, rp * 1.55, 0.55 * (1 - gnd)); g.globalCompositeOperation = 'source-over'; }

    if (det > 0.01) {
      g.globalAlpha = det * (V.ghost && B[V.ghost.t].dom === 's' ? 0.5 : 0.13); g.strokeStyle = '#9fc4ff'; g.lineWidth = 1; g.setLineDash([4, 8]);
      for (const r of OC.RINGS) { circ(sx, sy, r * z); g.stroke(); }
      g.setLineDash([]);
      // asteroid belt
      g.fillStyle = '#8b8494'; g.globalAlpha = det * 0.6; const T = OC.terrain[p];
      for (let i = 0; i < 40; i++) { const a = T.belt + i * 0.035 + V.time * 0.004, r = 2300 + ((i * 7919) % 160); circ(X(Math.cos(a) * r), Y(Math.sin(a) * r), Math.max(0.8, (10 + (i * 31) % 22) * z)); g.fill(); }
      g.globalAlpha = 1;
    }

    // planet body
    if (rp > 3) {
      g.drawImage(terrFor(p, rp), sx - rp, sy - rp, rp * 2, rp * 2);
      if (gnd > 0.01) { g.globalAlpha = gnd; drawGround(p, X, Y, z, gnd); g.globalAlpha = 1; }
      const sh = 1 - gnd;
      if (sh > 0.01) {
        g.save(); circ(sx, sy, rp); g.clip();
        g.globalAlpha = sh * 0.45; const off = ((V.time * 3 + p * 50) % 256);
        g.drawImage(clouds, off, 0, 256, 256, sx - rp, sy - rp, rp * 2, rp * 2);
        // live ground fighting glints on the globe
        if (det > 0.05) { g.globalAlpha = sh * det; for (const u of C.g[p]) { if (!S.sees(p, 'g', u)) continue; g.fillStyle = COL[u.s]; const s = Math.max(1.6, 40 * z); g.fillRect(X(u.x) - s / 2, Y(u.y) - s / 2, s, s); } }
        g.restore();
        g.globalAlpha = sh; g.drawImage(shade, sx - rp, sy - rp, rp * 2, rp * 2); g.globalAlpha = 1;
      }
      g.globalAlpha = 0.5 * (1 - gnd * 0.7); g.strokeStyle = bio.atm; g.lineWidth = Math.max(1, rp * 0.03); circ(sx, sy, rp); g.stroke(); g.globalAlpha = 1;
    }

    if (det > 0.01 && gnd < 0.99) {
      g.globalAlpha = det * (1 - gnd);
      for (const b of C.b[p]) if (B[b.t].dom === 's' && S.bldVis(b) === 2) drawStation(b, X(b.x), Y(b.y), z);
      drawGhostBlds(p, 's', X, Y, z, det * (1 - gnd));
      drawOrders(p, 's', X, Y, z);
      ghosts(p, 's', X, Y, z);
      for (const u of C.s[p]) if (S.sees(p, 's', u)) drawShip(u, X(ix(u)), Y(iy(u)), z);
      drawFx(p, 's', X, Y, z);
      drawCaps(p, 's', X, Y, z);
      g.globalAlpha = 1;
      if (gnd < 0.9) { // ground summary on the globe
        pair(p, 'g', sx, sy + rp * 0.15, det * (1 - gnd));
        fogNote(p, 'g', sx, sy + rp * 0.15 + 22, det * (1 - gnd));
        g.globalAlpha = det * (1 - gnd); text(P.name, sx, sy - rp * 0.35, 14); g.globalAlpha = 1;
      }
    }
    if (V.ghost && V.ghost.p === p) drawGhost(X, Y, z);
    if (V.sel && V.sel.p === p && V.sel.x != null && V.layer() !== 'gal') { g.strokeStyle = '#ffd166'; g.lineWidth = 2; circ(X(V.sel.x), Y(V.sel.y), 12 + 3 * Math.sin(V.time * 6)); g.stroke(); }

    if (galA > 0.02) drawGalNode(p, sx, sy, Math.max(rp, 10), galA);
  }

  function drawGalNode(p, sx, sy, rp, a) {
    const G = S.G, C = S.cache(), pl = G.planets[p];
    const heat = Math.max(pl.heat.g, pl.heat.s);
    const contested = (C.str[p].g[0] > 0 && C.str[p].g[1] > 0) || (C.str[p].s[0] > 0 && C.str[p].s[1] > 0);
    const ring = rp + 6;
    g.globalAlpha = a;
    if (contested || heat > 0.1) {
      const ph = (V.time * 0.8 + p * 0.3) % 1;
      g.globalAlpha = a * (1 - ph) * 0.8; g.strokeStyle = '#ffb347'; g.lineWidth = 2; circ(sx, sy, ring + ph * 22); g.stroke();
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
      for (let i = 0; i < 4; i++) { const k = Math.floor(V.time * 7 + i * 13 + p * 5), q = OC.rng(k)(), q2 = OC.rng(k + 99)(); if (q < 0.3 + heat * 0.6) { const an = q2 * 6.28, d = i < 2 ? rp * 0.6 * q : ring + 4; blit(i % 2 ? '#ffd27a' : '#ff7a4a', sx + Math.cos(an) * d, sy + Math.sin(an) * d, 5 + q * 6, 0.9); } }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = a;
    }
    // ownership ring in thirds = key spots
    const seg = 6.2832 / pl.spots.length;
    pl.spots.forEach((q, i) => { g.strokeStyle = col(S.knownSpot(p, i)); g.lineWidth = 3.5; g.beginPath(); const s0 = Math.PI - seg / 2 + i * seg; g.arc(sx, sy, ring, s0 + 0.1, s0 + seg - 0.1); g.stroke(); });
    if (V.sel && V.sel.p === p) { g.strokeStyle = '#ffd166'; g.lineWidth = 2; circ(sx, sy, ring + 6); g.stroke(); }
    text((OC.PLANETS[p].tr === 'cap' ? '👑 ' : '') + OC.PLANETS[p].name, sx, sy - ring - 11, 12, S.knownOwn(p) < 0 ? '#d5dbe6' : LT[S.knownOwn(p)]);
    let y = sy + ring + 12;
    for (const d of ['g', 's']) if (pair(p, d, sx, y, a)) y += 20;
    fogNote(p, 'g', sx, y - 2, a);
    g.globalAlpha = a;
    const ts = G.tasks.filter(t => t.s === 0 && t.p === p);
    ts.forEach((t, i) => emoji(OC.TASK_I[t.k], sx + ring + 10, sy - 8 + i * 16, 13));
    if (ts.some(t => t.prio > 1)) emoji('⭐', sx + ring + 24, sy - 8, 10);
    if (contested) {
      const nb = C.g[p].filter(u => u.s ? S.sees(p, 'g', u) : true).length + C.s[p].filter(u => u.s ? S.sees(p, 's', u) : true).length;
      emoji('⚔️', sx - ring - 12, sy - 6, 13);
      if (nb) text(String(nb), sx - ring - 12, sy + 9, 10, '#ffd9a0');
      // smoke
      g.globalAlpha = a * 0.35; g.fillStyle = '#555';
      for (let i = 0; i < 3; i++) { const k = (V.time * 0.4 + i * 0.33 + p * 0.17) % 1; circ(sx + Math.sin(p + i) * rp * 0.4, sy - rp * 0.2 - k * 26, 3 + k * 7); g.fill(); }
      g.globalAlpha = a;
    }
    if (pl.intel && pl.intel[0] > G.t) emoji('🎯', sx - ring - 10, sy + 12, 12);
    if (S.probing(p)) emoji('👁️', sx - ring - 10, sy + 12, 12);
    g.globalAlpha = 1;
  }

  function fogNote(p, d, x, y, a) {
    const k = S.known(0, p, d, 2); if (k.live) return;
    if (!k.unk && !k.n && !S.known(0, p, 's', 2).n && S.G.planets[p].own !== 1) return;
    if (!k.unk && k.age < 10) return;
    g.globalAlpha = a * 0.9;
    text(k.unk ? '?' : '⏱' + S.age(k.age), x, y, k.unk ? 15 : 10.5, '#ffb3b3'); g.globalAlpha = 1;
  }
  function drawMarks() {
    const m = V.mark; if (!m) return;
    const ring = (p, col, lab) => { if (p == null || p < 0) return; const [x, y] = V.toS(OC.pos[p].x, OC.pos[p].y); const r = Math.max(26, 1500 * V.cam.z) + 6 * Math.sin(V.time * 5); g.save(); g.strokeStyle = col; g.lineWidth = 3; g.setLineDash([8, 6]); circ(x, y, r); g.stroke(); g.restore(); text(lab, x, y - r - 10, 12, col); };
    if (m.from >= 0 && m.to >= 0) { const A = V.toS(OC.pos[m.from].x, OC.pos[m.from].y), B = V.toS(OC.pos[m.to].x, OC.pos[m.to].y); g.save(); g.strokeStyle = '#7dffb0'; g.lineWidth = 3; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke(); g.restore(); }
    ring(m.from, '#7dffb0', '📤 FROM'); ring(m.to, '#ffd166', '📥 TO');
  }
  function drawCmd() {
    const c = V.cmd; if (!c) return; const age = (performance.now() - c.t) / 1000; if (c.k !== 'pick' && age > 4) { V.cmd = null; return; }
    const P = OC.pos[c.p]; const [tx, ty] = c.x == null ? V.toS(P.x, P.y) : V.toS(P.x + c.x, P.y + c.y);
    const o = S.off(c.o); let fx = null;
    if (o) { const wp = S.where(o); if (wp >= 0 && OC.pos[wp]) fx = V.toS(OC.pos[wp].x, OC.pos[wp].y); }
    const col = c.k === 'attack' ? '#ff7a86' : c.k === 'scout' ? '#9fd2ff' : '#7dffb0';
    g.save();
    if (fx && Math.hypot(fx[0] - tx, fx[1] - ty) > 20) { g.strokeStyle = col; g.lineWidth = 2.5; g.setLineDash([9, 7]); g.globalAlpha = 0.9; g.beginPath(); g.moveTo(fx[0], fx[1]); g.lineTo(tx, ty); g.stroke(); }
    g.setLineDash([]); g.strokeStyle = col; g.lineWidth = 3; const rr2 = 14 + 4 * Math.sin(V.time * 6);
    circ(tx, ty, rr2); g.stroke(); g.beginPath(); g.moveTo(tx - 20, ty); g.lineTo(tx - 8, ty); g.moveTo(tx + 8, ty); g.lineTo(tx + 20, ty); g.moveTo(tx, ty - 20); g.lineTo(tx, ty - 8); g.moveTo(tx, ty + 8); g.lineTo(tx, ty + 20); g.stroke();
    if (c.label && o) text(c.label + ' · ' + o.n, tx, ty - 30, 12, col);
    g.restore();
  }
  function drawSelF() {
    if (!V.selF) return; const o = S.off(V.selF); if (!o) return;
    if (V.layer() === 'gal') { const wp = S.where(o); if (wp < 0) return; const [x, y] = V.toS(OC.pos[wp].x, OC.pos[wp].y); g.save(); g.strokeStyle = '#ffe066'; g.lineWidth = 3; circ(x, y, Math.max(30, 1500 * V.cam.z) + 10 + 2 * Math.sin(V.time * 5)); g.stroke(); const yy = y + Math.max(30, 1500 * V.cam.z) + 24; text('🎖️ ' + o.n, x, yy, 12, '#ffe066'); const pct = o.rep ? o.rep.pct : 1; g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x - 22, yy + 9, 44, 5); g.fillStyle = pct > 0.6 ? '#4dffa0' : pct > 0.35 ? '#ffd166' : '#ff5d6c'; g.fillRect(x - 22, yy + 9, 44 * Math.max(0, Math.min(1, pct)), 5); g.restore(); }
  }
  const PLAN = { attack: ['⚔️', 'Attack'], defend: ['🛡️', 'Hold'], scout: ['👁️', 'Scout'], reserve: ['🪑', 'Reserve'] };
  function belongs(o, f) { return o.id === f || o.up === f || (S.off(o.up) && S.off(o.up).up === f); }
  function arrow(x0, y0, x1, y1, col, w) {
    const a = Math.atan2(y1 - y0, x1 - x0);
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = w; g.setLineDash([10, 7]); g.lineDashOffset = -V.time * 18;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]); g.lineDashOffset = 0;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - Math.cos(a - 0.45) * 13, y1 - Math.sin(a - 0.45) * 13); g.lineTo(x1 - Math.cos(a + 0.45) * 13, y1 - Math.sin(a + 0.45) * 13); g.closePath(); g.fill();
  }
  function planLabel(o, t) {
    if (o.raidP != null) return '🏃';
    if (o.fall) return '🔙';
    const P = PLAN[t ? t.k : 'reserve'] || ['', t ? t.k : ''];
    return P[0];
  }
  function drawPlans() {
    const f = V.selF; if (!f) return; const F = S.off(f); if (!F) return;
    const C = S.cache(), L = V.layer();
    g.save();
    if (L === 'gal') {
      const caps = S.leaves(F).filter(c => c.s === 0 && (C.grp[c.id] || []).length);
      const seen = {};
      for (const c of caps) {
        const t = c.tasks[0]; const from = c.tr ? c.tr.from : c.p; const to = c.raidP != null ? c.raidP : t ? t.p : c.dest;
        if (from == null || from < 0 || to == null || to < 0) continue;
        const key = from + '>' + to + (t ? t.k : ''); if (seen[key]) continue; seen[key] = 1;
        const A = OC.pos[from], B = OC.pos[to];
        const [x0, y0] = V.toS(A.x, A.y); let [x1, y1] = V.toS(B.x, B.y);
        const col = c.raidP != null ? '#ffb347' : t && t.k === 'attack' ? '#ffd166' : t && t.k === 'scout' ? '#9fd2ff' : '#7dffb0';
        if (from !== to) { const dx = x1 - x0, dy = y1 - y0, Ln = Math.hypot(dx, dy) || 1; arrow(x0 + dx / Ln * 26, y0 + dy / Ln * 26, x1 - dx / Ln * 28, y1 - dy / Ln * 28, col, 3); }
        else { g.strokeStyle = col; g.lineWidth = 3; circ(x1, y1, 30 + 2 * Math.sin(V.time * 5)); g.stroke(); }
        emoji(planLabel(c, t), x1 + 30, y1 - 30 - (seen[key + 'i'] || 0) * 0, 18);
      }
    } else {
      const p = V.focus, P = OC.pos[p];
      const X = x => (P.x + x - V.cam.x) * V.cam.z + V.W / 2, Y = y => (P.y + y - V.cam.y) * V.cam.z + V.H / 2;
      for (const c of S.leaves(F)) {
        if (c.s || c.tr || c.p !== p || !(C.grp[c.id] || []).length) continue;
        const t = c.tasks[0]; if (!t || t.x == null || t.p !== p) continue;
        const m = S.center(C.grp[c.id]);
        const col = c.raidP != null ? '#ffb347' : t.k === 'attack' ? '#ffd166' : t.k === 'scout' ? '#9fd2ff' : '#7dffb0';
        arrow(X(m.x), Y(m.y), X(t.x), Y(t.y), col, 3);
        g.strokeStyle = col; g.lineWidth = 2; circ(X(t.x), Y(t.y), 16); g.stroke();
        emoji(planLabel(c, t), X(t.x), Y(t.y) - 28, 18);
      }
    }
    g.restore();
  }
  function hpBarAt(x, y, w, f) {
    f = Math.max(0, Math.min(1, f));
    g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(x - w / 2 - 1, y - 1, w + 2, 6);
    g.fillStyle = f > 0.6 ? '#4dffa0' : f > 0.35 ? '#ffd166' : '#ff5d6c'; g.fillRect(x - w / 2, y, w * f, 4);
  }
  function brackets(x, y, r) {
    g.strokeStyle = '#ffe066'; g.lineWidth = 2;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(x + sx * r, y + sy * r * 0.55); g.lineTo(x + sx * r, y + sy * r); g.lineTo(x + sx * r * 0.55, y + sy * r); g.stroke(); }
  }
  function groupHp(us) { let hp = 0, mx = 0; for (const u of us) { hp += u.hp; mx += U[u.t].hp; } return mx ? hp / mx : 0; }
  function drawReinfTransit() {
    const R = S.G.reinf; if (!R || !R.length || V.layer() !== 'gal') return;
    const G = S.G;
    g.save();
    for (const r of R) {
      if (r.from == null || r.s !== 0) continue;
      const o = S.off(r.o); if (!o) continue;
      const to = o.tr ? o.tr.to : o.p; if (to == null || to < 0) continue;
      const path = [r.from]; let cur = r.from, guard = 0;
      while (cur !== to && guard++ < 12) { cur = OC.nextHop(cur, to); path.push(cur); }
      const t0 = r.t0 == null ? r.at - 6 : r.t0;
      const k = Math.max(0, Math.min(1, (G.t - t0) / Math.max(1, r.at - t0)));
      const seg = path.length - 1;
      let x, y;
      if (!seg) { [x, y] = V.toS(OC.pos[to].x, OC.pos[to].y); y -= 26; }
      else { const f = k * seg, i = Math.min(seg - 1, Math.floor(f)), u = f - i; const A = OC.pos[path[i]], B = OC.pos[path[i + 1]]; [x, y] = V.toS(A.x + (B.x - A.x) * u, A.y + (B.y - A.y) * u); }
      g.strokeStyle = 'rgba(125,255,176,0.35)'; g.lineWidth = 2; g.setLineDash([4, 6]); g.beginPath();
      path.forEach((p, i) => { const [px, py] = V.toS(OC.pos[p].x, OC.pos[p].y); i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#7dffb0'; g.strokeStyle = '#fff'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x + 13, y); g.lineTo(x - 9, y - 8); g.lineTo(x - 5, y); g.lineTo(x - 9, y + 8); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.arc(x, y, 15, 0, 7); g.strokeStyle = '#7dffb0'; g.lineWidth = 1.5; g.stroke();
      text('➕', x + 2, y - 22, 13, '#7dffb0');
    }
    g.restore();
  }
  function drawReinf() {
    const L = S.G.reinfTo; if (!L || !L.length) return;
    S.G.reinfTo = L.filter(m => { const o = S.off(m.o), tg = S.off(m.to); return o && tg && S.G.t - m.t < 240 && !(S.where(o) === S.where(tg) && S.G.t - m.t > 20); });
    if (V.layer() !== 'gal') return;
    g.save();
    for (const m of S.G.reinfTo) {
      const o = S.off(m.o), tg = S.off(m.to); const from = S.where(o), to = S.where(tg);
      if (from < 0 || to < 0) continue;
      const A = V.toS(OC.pos[from].x, OC.pos[from].y), B = V.toS(OC.pos[to].x, OC.pos[to].y);
      if (from !== to) { const dx = B[0] - A[0], dy = B[1] - A[1], Ln = Math.hypot(dx, dy) || 1; arrow(A[0] + dx / Ln * 24, A[1] + dy / Ln * 24, B[0] - dx / Ln * 30, B[1] - dy / Ln * 30, '#7dffb0', 3); }
      text('➕' + m.n, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + 14, 12, '#7dffb0');
    }
    g.restore();
  }
  function drawSelBars() {
    const f = V.selF; if (!f) return; const F = S.off(f); if (!F) return;
    const C = S.cache(), L = V.layer();
    g.save();
    if (L === 'gal') {
      const byP = {};
      for (const c of S.leaves(F)) { const us = C.grp[c.id]; if (!us || !us.length || c.s) continue; const p = c.tr ? -1 : c.p; if (p < 0) continue; (byP[p] = byP[p] || []).push(...us); }
      for (const p in byP) { const [x, y] = V.toS(OC.pos[p].x, OC.pos[p].y); const r = Math.max(24, 1300 * V.cam.z); brackets(x, y, r + 6); hpBarAt(x, y - r - 12, 40, groupHp(byP[p])); }
    } else {
      const p = V.focus, P = OC.pos[p];
      for (const c of S.leaves(F)) {
        const us = C.grp[c.id]; if (!us || !us.length || c.s || c.tr || c.p !== p) continue;
        const m = S.center(c.id ? us : us);
        const x = (P.x + m.x - V.cam.x) * V.cam.z + V.W / 2, y = (P.y + m.y - V.cam.y) * V.cam.z + V.H / 2;
        let rad = 18; for (const u of us) rad = Math.max(rad, Math.hypot(u.x - m.x, u.y - m.y) * V.cam.z + 10);
        brackets(x, y, Math.min(rad, 90)); hpBarAt(x, y - Math.min(rad, 90) - 8, 36, groupHp(us));
      }
    }
    g.restore();
  }
  function dimOthers(u) { const f = V.selF; if (!f || u.s !== 0) return 1; const o = C0(u.o); return o && belongs(o, f) ? 1 : 0.45; }
  const C0 = id => S.off(id);
  function drawTransit(z) {
    const C = S.cache();
    for (const o of S.G.offs) {
      if (!o.tr || !C.grp[o.id] || !S.seesMove(o)) continue;
      const A = OC.pos[o.tr.from], Bp = OC.pos[o.tr.to];
      const L = Math.hypot(Bp.x - A.x, Bp.y - A.y), ux = (Bp.x - A.x) / L, uy = (Bp.y - A.y) / L;
      const k = lerp(2000, L - 2000, o.tr.k), off = (o.d === 'g' ? 250 : -250);
      const [x, y] = V.toS(A.x + ux * k - uy * off, A.y + uy * k + ux * off);
      if (x < -50 || y < -50 || x > V.W + 50 || y > V.H + 50) continue;
      g.strokeStyle = COL[o.s]; g.globalAlpha = 0.4; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x - ux * 22, y - uy * 22); g.stroke(); g.globalAlpha = 1;
      g.save(); g.translate(x, y); g.rotate(Math.atan2(uy, ux)); g.fillStyle = COL[o.s]; g.strokeStyle = '#fff'; g.lineWidth = 1;
      g.beginPath(); if (o.d === 's') { g.moveTo(8, 0); g.lineTo(-6, -6); g.lineTo(-3, 0); g.lineTo(-6, 6); } else g.rect(-5, -5, 10, 10); g.closePath(); g.fill(); g.stroke(); g.restore();
      text(String(C.grp[o.id].length), x, y - 13, 10);
      if (o.wait) emoji('⏳', x + 12, y, 11);
      if (o.s === 0) { // who is travelling, and where to
        const gen = S.off(o.up), mv = (S.G.moves || []).find(m => m.o === gen.id || m.o === o.id);
        const why = mv ? '📤' : o.raidP != null ? '🗡️' : o.fall ? '↩' : '';
        const lab = why + o.n + ' › ' + gen.n + ' → ' + OC.PLANETS[o.dest != null ? o.dest : o.tr.to].name;
        g.font = '700 10px system-ui'; const w = g.measureText(lab).width + 10, ly = y + 16;
        rr(x - w / 2, ly - 8, w, 16, 8); g.fillStyle = mv ? 'rgba(20,90,60,0.85)' : 'rgba(10,30,60,0.75)'; g.fill(); g.strokeStyle = V.selO === o.id || V.selO === gen.id ? '#ffd166' : COL[0]; g.lineWidth = 1.2; g.stroke();
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lab, x, ly + 0.5);
        V.tags.push({ x, y: ly, w, o: o.id });
      }
    }
  }

  // remembered enemy buildings, drawn faded where they were last seen
  function drawGhostBlds(p, d, X, Y, z, A) {
    const list = S.ghostBlds(p); if (!list.length) return;
    const a0 = g.globalAlpha;
    for (const k of list) {
      if (B[k.t].dom !== d || k.t === 'road') continue;
      const x = X(k.x), y = Y(k.y), sz = Math.max(6, (B[k.t].size || 2) * OC.CELL * z);
      g.globalAlpha = a0 * A * 0.38;
      g.strokeStyle = LT[k.s]; g.lineWidth = 1.5; g.setLineDash([4, 3]);
      g.strokeRect(x - sz / 2, y - sz / 2, sz, sz); g.setLineDash([]);
      if (sz > 14) emoji(B[k.t].icon, x, y, Math.min(sz * 0.5, 22));
    }
    g.globalAlpha = a0;
  }

  // ---------- ground ----------
  function drawGround(p, X, Y, z, A) {
    const G = S.G, C = S.cache(), pl = G.planets[p], cs = OC.CELL * z;
    if (V.ghost && V.ghost.p === p && B[V.ghost.t].dom === 'g') {
      g.strokeStyle = 'rgba(255,255,255,0.13)'; g.lineWidth = 1; g.beginPath();
      const h = OC.GN / 2 * OC.CELL;
      for (let i = 0; i <= OC.GN; i++) { const v = -h + i * OC.CELL; if (Math.abs(v) > OC.BUILD_R) continue; const w = Math.sqrt(OC.BUILD_R ** 2 - v * v); g.moveTo(X(v), Y(-w)); g.lineTo(X(v), Y(w)); g.moveTo(X(-w), Y(v)); g.lineTo(X(w), Y(v)); }
      g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.4)'; circ(X(0), Y(0), OC.BUILD_R * z); g.stroke();
    }
    for (const b of C.b[p]) if (b.t === 'road' && S.bldVis(b) === 2) {
      g.globalAlpha = A * (0.3 + 0.7 * b.pr); const x = X(b.x), y = Y(b.y);
      g.fillStyle = '#4a4d55'; g.fillRect(x - cs * 0.36, y - cs * 0.36, cs * 0.72, cs * 0.72);
      for (const [i, j] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const n = C.grid[p].get((b.cx + i) * 100 + b.cy + j); if (n && (n.t === 'road' || !B[n.t].line)) { g.fillStyle = '#4a4d55'; g.fillRect(Math.min(x, x + i * cs / 2) - (i ? 0 : cs * 0.36), Math.min(y, y + j * cs / 2) - (j ? 0 : cs * 0.36), i ? cs / 2 + 0.5 : cs * 0.72, j ? cs / 2 + 0.5 : cs * 0.72); if (i + j > 0 && cs > 14) { g.fillStyle = 'rgba(255,230,150,0.5)'; g.fillRect(x + i * cs * 0.3 - 1, y + j * cs * 0.3 - 1, i ? cs * 0.4 : 2, j ? cs * 0.4 : 2); } } }
    }
    g.globalAlpha = A;
    for (const q of pl.spots) {
      const ko = S.knownSpot(p, pl.spots.indexOf(q));
      const x = X(q.x), y = Y(q.y), r = OC.POST_R * z;
      g.fillStyle = col(ko) + '22'; circ(x, y, r); g.fill();
      g.strokeStyle = col(ko); g.lineWidth = 1.5; g.setLineDash([6, 6]); g.stroke(); g.setLineDash([]);
      if (Math.abs(q.c) > 0.02) { g.strokeStyle = COL[q.c > 0 ? 0 : 1]; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r, -1.5708, -1.5708 + 6.283 * Math.abs(q.c)); g.stroke(); }
      emoji('🚩', x, y, clamp(36 * z, 11, 20));
      if (z > V.zGnd * 1.4) text(q.n, x, y - r - 9, 11, '#e8eefc');
    }
    drawFront(p, X, Y, z);
    for (const b of C.b[p]) if (B[b.t].dom === 'g' && b.t !== 'road' && S.bldVis(b) === 2) drawBld(b, X(b.x), Y(b.y), z, A);
    drawGhostBlds(p, 'g', X, Y, z, A);
    g.globalAlpha = A;
    drawOrders(p, 'g', X, Y, z);
    ghosts(p, 'g', X, Y, z);
    const near = smooth(V.zGnd * 0.55, V.zGnd * 0.85, z);
    if (near < 1) { g.globalAlpha = A * (1 - near); drawBlobs(p, X, Y, z); }
    if (near > 0) { g.globalAlpha = A * near; drawArmy(p, X, Y, z, z > V.zGnd * 1.2); }
    g.globalAlpha = A;
    for (const b of C.b[p]) if (b.t === 'shield' && b.pr >= 1 && S.bldVis(b) === 2) { const r = B.shield.dome * z; g.fillStyle = COL[b.s] + '18'; circ(X(b.x), Y(b.y), r); g.fill(); g.strokeStyle = LT[b.s] + '88'; g.lineWidth = 1.5; g.stroke(); }
    drawFx(p, 'g', X, Y, z);
    drawCaps(p, 'g', X, Y, z);
  }

  const fronts = {};
  // Front line from posts and troops in each band; eases toward its new place so it visibly moves.
  function drawFront(p, X, Y, z) {
    const pl = S.G.planets[p], L = S.cache().g[p].filter(u => S.sees(p, 'g', u));
    const A = [], Bs = [];
    for (const q of pl.spots) if (q.own >= 0) (q.own ? Bs : A).push({ x: q.x, y: q.y, w: 2 });
    if (!A.length || !Bs.length) { delete fronts[p]; return; }
    for (const u of L) (u.s ? Bs : A).push({ x: u.x, y: u.y, w: 0.6 });
    const ca = S.center(A), cb = S.center(Bs), pts = [];
    const edge = (arr, y, sg, def) => { let sw = 0, sx = 0; for (const u of arr) { const w = u.w * Math.exp(-((u.y - y) ** 2) / 60000); sw += w; sx += w * u.x; } return sw > 0.05 ? sx / sw : def; };
    for (let y = -640; y <= 640; y += 80) pts.push((edge(A, y, 1, ca.x) + edge(Bs, y, -1, cb.x)) / 2);
    const f = fronts[p] = fronts[p] ? fronts[p].map((v, i) => lerp(v, pts[i], 0.03)) : pts;
    g.save(); circ(X(0), Y(0), 840 * z); g.clip();
    const path = () => { g.moveTo(X(f[0]), Y(-900)); f.forEach((x, i) => g.lineTo(X(x), Y(-640 + i * 80))); g.lineTo(X(f[f.length - 1]), Y(900)); };
    const west = ca.x < cb.x ? 0 : 1;
    for (const [sd, c] of [[-1, west], [1, 1 - west]]) { g.beginPath(); path(); g.lineTo(X(sd * 1000), Y(900)); g.lineTo(X(sd * 1000), Y(-900)); g.closePath(); g.fillStyle = COL[c] + '16'; g.fill(); }
    g.beginPath(); path();
    g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,190,80,0.2)'; g.lineWidth = 30 * z + 4; g.stroke();
    g.strokeStyle = 'rgba(255,200,90,0.7)'; g.lineWidth = 2; g.setLineDash([8, 8]); g.stroke(); g.setLineDash([]);
    g.restore();
  }
  // zoomed out: one blob per captain
  function drawBlobs(p, X, Y, z) {
    const C = S.cache(), grp = {};
    for (const u of C.g[p]) if (S.sees(p, 'g', u)) (grp[u.o] = grp[u.o] || []).push(u);
    for (const k in grp) { const us = grp[k], c = S.center(us), r = 4 + Math.sqrt(us.length) * 2.5; g.fillStyle = COL[us[0].s]; circ(X(c.x), Y(c.y), r); g.fill(); g.strokeStyle = LT[us[0].s]; g.lineWidth = 1; g.stroke(); }
  }
  // zoomed in: every squad is a loose crowd of dots, batched per side
  const FORM = []; for (let i = 0; i < 10; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.5) / 10); FORM.push([Math.cos(a) * r * 0.8, Math.sin(a) * r * 1.25]); }
  function drawArmy(p, X, Y, z, close) {
    const L = S.cache().g[p], T = S.G.t, sz = Math.max(2.2, 7 * z), sp = Math.max(9, 24 * z);
    for (const s of [0, 1]) {
      const dots = [];
      for (const u of L) {
        if (u.s !== s || !S.sees(p, 'g', u)) continue;
        const x = X(ix(u)), y = Y(iy(u));
        if (x < -40 || y < -40 || x > V.W + 40 || y > V.H + 40) continue;
        if (u.t !== 'inf') { drawUnit(u, x, y, z); continue; }
        const n = Math.max(1, Math.ceil(clamp(u.hp / U.inf.hp, 0, 1) * 10)), ca = Math.cos(u.a), sa = Math.sin(u.a);
        const live = (u.shot && T - u.shot < 2) || (u.px != null && (u.px !== u.x || u.py !== u.y));
        const hit = u.hit && T - u.hit < 0.12;
        for (let i = 0; i < n; i++) {
          const j = live ? Math.sin(V.time * 5 + i * 1.7 + u.id) * 0.12 : 0;
          const lx = (FORM[i][0] + j) * sp, ly = (FORM[i][1] - j) * sp;
          const px = x + lx * ca - ly * sa, py = y + lx * sa + ly * ca;
          if (hit && i % 3 === 0) { g.fillStyle = '#fff'; g.fillRect(px - sz / 2, py - sz / 2, sz, sz); } else dots.push(px, py);
        }
        if (V.selO && (u.o === V.selO || S.off(u.o).up === V.selO)) { g.strokeStyle = '#ffd166'; g.lineWidth = 1.2; circ(x, y, sp * 1.3); g.stroke(); }
      }
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); const o = Math.max(0.8, sz * 0.3);
      for (let i = 0; i < dots.length; i += 2) g.rect(dots[i] - sz / 2 + o * 0.5, dots[i + 1] - sz / 2 + o * 0.5, sz + o, sz + o);
      g.fill();
      g.fillStyle = COL[s]; g.beginPath();
      for (let i = 0; i < dots.length; i += 2) g.rect(dots[i] - sz / 2, dots[i + 1] - sz / 2, sz, sz);
      g.fill();
    }
  }
  function drawBld(b, x, y, z, A) {
    const D = B[b.t], s = D.size * OC.CELL * z, h = s / 2 - Math.max(0.5, 4 * z);
    if (x < -s || y < -s || x > V.W + s || y > V.H + s) return;
    if (b.t === 'wall') {
      const gr = S.cache().grid[b.p], w = s * 0.2;
      const seg = (o, c) => { g.fillStyle = c; g.fillRect(x - w + o, y - w + o, w * 2, w * 2); for (const [i, j] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const n = gr.get((b.cx + i) * 100 + b.cy + j); if (n && n.t === 'wall') g.fillRect(x + o + (i ? (i > 0 ? 0 : -s / 2) : -w), y + o + (j ? (j > 0 ? 0 : -s / 2) : -w), i ? s / 2 : w * 2, j ? s / 2 : w * 2); } };
      g.globalAlpha = A * (0.35 + 0.65 * b.pr); seg(6 * z, 'rgba(0,0,0,0.3)'); seg(0, '#c9ccd4'); g.fillStyle = COL[b.s]; g.fillRect(x - w * 0.6, y - w * 0.6, w * 1.2, w * 1.2); g.globalAlpha = A;
      return;
    }
    g.fillStyle = 'rgba(0,0,0,0.28)'; rr(x - h + 10 * z, y - h + 12 * z, h * 2, h * 2, 8 * z); g.fill();
    g.fillStyle = '#2a303c'; rr(x - h, y - h, h * 2, h * 2, 8 * z); g.fill();
    g.lineWidth = Math.max(1.2, 6 * z); g.strokeStyle = COL[b.s]; g.stroke();
    if (b.pr < 1) { g.fillStyle = COL[b.s] + '66'; g.fillRect(x - h, y + h - h * 2 * b.pr, h * 2, h * 2 * b.pr); g.strokeStyle = '#ffd166'; g.setLineDash([4, 4]); g.strokeRect(x - h - 2, y - h - 2, h * 2 + 4, h * 2 + 4); g.setLineDash([]); g.globalAlpha = A * 0.5; }
    if (b.t === 'turret') { g.fillStyle = COL[b.s]; circ(x, y, h * 0.6); g.fill(); g.strokeStyle = '#eee'; g.lineWidth = Math.max(1.5, 9 * z); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b.a) * h * 1.2, y + Math.sin(b.a) * h * 1.2); g.stroke(); }
    else { g.fillStyle = DK[b.s]; rr(x - h * 0.7, y - h * 0.7, h * 1.4, h * 1.4, 6 * z); g.fill(); if (s > 14) emoji(D.icon, x, y, Math.min(s * 0.42, 40)); }
    g.globalAlpha = A;
    if (V.selB === b.id) { g.strokeStyle = '#ffd166'; g.lineWidth = 2.5; g.strokeRect(x - h - 4, y - h - 4, h * 2 + 8, h * 2 + 8); }
    bars(b, x, y + h + 5, s * 0.8);
  }
  function bars(b, x, y, w) {
    const D = B[b.t];
    if (b.pr >= 1 && b.hp < D.hp * 0.98) { g.fillStyle = '#000a'; g.fillRect(x - w / 2, y, w, 3); g.fillStyle = COL[b.s]; g.fillRect(x - w / 2, y, w * Math.max(0, b.hp / D.hp), 3); }
    if (b.q.length && b.s === 0) { g.fillStyle = '#000a'; g.fillRect(x - w / 2, y + 4, w, 3); g.fillStyle = '#ffd166'; g.fillRect(x - w / 2, y + 4, w * b.qt / U[b.q[0]].time, 3); }
  }

  const ix = u => u.px == null || Math.abs(u.px - u.x) > 100 ? u.x : lerp(u.px, u.x, V.alpha == null ? 1 : V.alpha);
  const iy = u => u.py == null || Math.abs(u.py - u.y) > 100 ? u.y : lerp(u.py, u.y, V.alpha == null ? 1 : V.alpha);
  function drawUnit(u, x, y, z, indiv) {
    const dmA = g.globalAlpha; g.globalAlpha *= dimOthers(u);
    if (x < -40 || y < -40 || x > V.W + 40 || y > V.H + 40) { g.globalAlpha = dmA; return; }
    const D = U[u.t], f = clamp(u.hp / D.hp, 0, 1), c = COL[u.s];
    const hit = u.hit && S.G.t - u.hit < 0.12;
    if (u.t === 'inf') {
      const n = Math.max(1, Math.ceil(f * 6)), sz = Math.max(2.2, 11 * z), sp = Math.max(3.4, 16 * z);
      const ca = Math.cos(u.a), sa = Math.sin(u.a);
      for (let i = 0; i < 6; i++) {
        const lx = (i < 3 ? 0.5 : -0.5) * sp, ly = (i % 3 - 1) * sp, px = x + lx * ca - ly * sa, py = y + lx * sa + ly * ca;
        if (i >= n) { if (indiv > 0.5) { g.strokeStyle = c + '66'; g.lineWidth = 1; g.strokeRect(px - sz / 2, py - sz / 2, sz, sz); } continue; }
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(px - sz / 2 + sz * 0.25, py - sz / 2 + sz * 0.3, sz, sz);
        g.fillStyle = hit ? '#fff' : c; g.fillRect(px - sz / 2, py - sz / 2, sz, sz);
        if (sz > 5) { g.strokeStyle = DK[u.s]; g.lineWidth = 1; g.strokeRect(px - sz / 2, py - sz / 2, sz, sz); }
      }
    } else if (u.t === 'arty') {
      const r = Math.max(3.5, 14 * z);
      g.save(); g.translate(x, y); g.rotate(u.a); g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.moveTo(0, -r); g.lineTo(r, 0); g.lineTo(0, r); g.lineTo(-r, 0); g.closePath();
      g.fillStyle = hit ? '#fff' : c; g.globalAlpha *= 0.5 + 0.5 * f; g.fill(); g.strokeStyle = LT[u.s]; g.lineWidth = 1.2; g.stroke();
      g.strokeStyle = '#111'; g.lineWidth = Math.max(1.5, r * 0.28); g.beginPath(); g.moveTo(0, 0); g.lineTo(r * 2, 0); g.stroke(); g.restore();
    } else {
      const r = Math.max(3.2, 14 * z);
      g.fillStyle = 'rgba(0,0,0,0.35)'; circ(x + r * 0.25, y + r * 0.3, r); g.fill();
      g.fillStyle = DK[u.s]; circ(x, y, r); g.fill();
      g.fillStyle = hit ? '#fff' : c; circ(x, y, r * (0.35 + 0.65 * Math.sqrt(f))); g.fill();
      g.strokeStyle = LT[u.s]; g.lineWidth = 1.2; circ(x, y, r); g.stroke();
      g.strokeStyle = '#111'; g.lineWidth = Math.max(1.5, r * 0.3); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(u.a) * r * 1.5, y + Math.sin(u.a) * r * 1.5); g.stroke();
    }
    if (V.selO && (u.o === V.selO || S.off(u.o).up === V.selO)) { g.strokeStyle = '#ffd166'; g.lineWidth = 1.5; circ(x, y, Math.max(8, 32 * z)); g.stroke(); }
    g.globalAlpha = dmA;
  }

  function drawShip(u, x, y, z) {
    const dmA = g.globalAlpha; g.globalAlpha *= dimOthers(u);
    if (x < -60 || y < -60 || x > V.W + 60 || y > V.H + 60) { g.globalAlpha = dmA; return; }
    const D = U[u.t], f = clamp(u.hp / D.hp, 0, 1), r = Math.max(u.t === 'cruiser' ? 8 : u.t === 'frig' ? 6.5 : 5, D.r * z), c = COL[u.s];
    const ca = Math.cos(u.a), sa = Math.sin(u.a);
    g.globalCompositeOperation = 'lighter'; blit(c, x - ca * r, y - sa * r, r * 1.3, 0.6); g.globalCompositeOperation = 'source-over';
    g.save(); g.translate(x, y); g.rotate(u.a);
    g.beginPath();
    if (u.t === 'cruiser') { g.moveTo(r * 1.5, 0); g.lineTo(r * 0.3, -r * 0.8); g.lineTo(-r, -r * 0.7); g.lineTo(-r * 0.7, 0); g.lineTo(-r, r * 0.7); g.lineTo(r * 0.3, r * 0.8); }
    else if (u.t === 'frig') { g.moveTo(r * 1.4, 0); g.lineTo(0, -r * 0.75); g.lineTo(-r, -r * 0.5); g.lineTo(-r, r * 0.5); g.lineTo(0, r * 0.75); }
    else { g.moveTo(r * 1.4, 0); g.lineTo(-r * 0.8, -r); g.lineTo(-r * 0.4, 0); g.lineTo(-r * 0.8, r); }
    g.closePath(); g.fillStyle = (u.hit && S.G.t - u.hit < 0.1) ? '#fff' : c; g.fill(); g.strokeStyle = LT[u.s]; g.lineWidth = 1; g.stroke();
    g.restore();
    if (f < 0.99) { g.strokeStyle = LT[u.s]; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, r * 1.6, -1.5708, -1.5708 + 6.283 * f); g.stroke(); }
    if (V.selO && (u.o === V.selO || S.off(u.o).up === V.selO)) { g.strokeStyle = '#ffd166'; g.lineWidth = 1.5; circ(x, y, r * 2); g.stroke(); }
    g.globalAlpha = dmA;
  }

  function stationShape(t, x, y, r, c, s) {
    g.lineWidth = Math.max(1.5, r * 0.14); g.strokeStyle = c; g.fillStyle = '#1c2230';
    g.save(); g.translate(x, y);
    if (t === 'station') { circ(0, 0, r); g.fill(); g.stroke(); g.rotate(V.time * 0.3); g.beginPath(); for (let i = 0; i < 3; i++) { const a = i * 2.094; g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); g.fillStyle = c; circ(0, 0, r * 0.35); g.fill(); }
    else if (t === 'shipyard') { g.fillRect(-r, -r * 0.7, r * 2, r * 1.4); g.beginPath(); g.moveTo(r, -r * 0.7); g.lineTo(-r, -r * 0.7); g.lineTo(-r, r * 0.7); g.lineTo(r, r * 0.7); g.stroke(); g.fillStyle = c; g.beginPath(); g.moveTo(r * 0.6, 0); g.lineTo(-r * 0.5, -r * 0.35); g.lineTo(-r * 0.5, r * 0.35); g.fill(); }
    else if (t === 'platform') { g.rotate(0.785); g.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4); g.strokeRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4); g.fillStyle = c; circ(0, 0, r * 0.35); g.fill(); }
    else { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(Math.cos(i * 1.047) * r, Math.sin(i * 1.047) * r); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#ffd166'; circ(0, 0, r * 0.4); g.fill(); }
    g.restore();
  }
  function drawStation(b, x, y, z) {
    const r = Math.max(9, B[b.t].r * z), a0 = g.globalAlpha;
    if (b.pr < 1) { g.globalAlpha = a0 * 0.45; stationShape(b.t, x, y, r, COL[b.s]); g.globalAlpha = a0; g.strokeStyle = '#ffd166'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, r * 1.3, -1.5708, -1.5708 + 6.283 * b.pr); g.stroke(); }
    else stationShape(b.t, x, y, r, COL[b.s]);
    if (V.selB === b.id) { g.strokeStyle = '#ffd166'; g.lineWidth = 2; circ(x, y, r * 1.5); g.stroke(); }
    bars(b, x, y + r + 5, r * 2);
  }

  function drawOrders(p, d, X, Y, z) {
    const C = S.cache();
    for (const o of S.G.offs) {
      if (o.s || o.l !== 2 || o.d !== d || o.p !== p || o.tr || !o.tasks[0] || !C.grp[o.id]) continue;
      const t = o.tasks[0], c = S.center(C.grp[o.id]);
      const hot = V.selO === o.id || V.selO === o.up || t.src;
      if (Math.hypot(c.x - t.x, c.y - t.y) * z < 30 && !hot) continue;
      const x0 = X(c.x), y0 = Y(c.y), x1 = X(t.x), y1 = Y(t.y), a = Math.atan2(y1 - y0, x1 - x0);
      g.strokeStyle = g.fillStyle = t.k === 'attack' ? 'rgba(255,209,102,A)'.replace('A', hot ? 0.9 : 0.45) : 'rgba(125,255,176,' + (hot ? 0.9 : 0.45) + ')';
      g.lineWidth = hot ? 3 : 2; g.setLineDash([7, 6]); g.lineDashOffset = -V.time * 15; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]); g.lineDashOffset = 0;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - Math.cos(a - 0.5) * 11, y1 - Math.sin(a - 0.5) * 11); g.lineTo(x1 - Math.cos(a + 0.5) * 11, y1 - Math.sin(a + 0.5) * 11); g.fill();
    }
    for (const t of S.G.tasks) if (t.s === 0 && t.p === p && t.d === d && t.x != null) { emoji(OC.TASK_I[t.k], X(t.x), Y(t.y) - 14, 18); if (t.prio > 1) emoji('⭐', X(t.x) + 14, Y(t.y) - 22, 11); }
  }
  V.tags = [];
  function drawCaps(p, d, X, Y, z) {
    const placed = [], C = S.cache(), far = d === 'g' ? z < V.zGnd * 1.3 : z < V.zOrb * 1.4;
    for (const o of S.G.offs) {
      if (o.l !== 2 || o.d !== d || o.p !== p || o.tr) continue; let us = C.grp[o.id]; if (!us) continue;
      if (o.s) { us = us.filter(u => S.sees(p, d, u)); if (!us.length) continue; }
      const c = S.center(us), x = X(c.x); let y = Y(c.y) + (o.s ? 1 : -1) * (d === 'g' ? Math.max(30, 110 * z) : Math.max(24, 200 * z));
      for (let k = 0; k < 4 && placed.some(q => Math.abs(q[0] - x) < 56 && Math.abs(q[1] - y) < 20); k++) y += o.s ? 20 : -20;
      placed.push([x, y]);
      const a = g.globalAlpha;
      if (o.s === 0) {
        const gen0 = S.off(o.up);
        const lab = (o.raidP != null ? '🗡️ ' : o.guard != null ? '🛡️ ' : o.fall ? '↩ ' : '') + o.n + ' › ' + gen0.n + (far ? ' · ' + us.length : ''); g.font = '700 10px system-ui'; const w = g.measureText(lab).width + 10;
        rr(x - w / 2, y - 8, w, 16, 8); g.fillStyle = 'rgba(10,30,60,0.7)'; g.fill(); g.strokeStyle = V.selO === o.id || V.selO === o.up ? '#ffd166' : COL[0]; g.lineWidth = 1.2; g.stroke();
        g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lab, x, y + 0.5);
        V.tags.push({ x, y, w, o: o.id });
        const up = S.off(o.up), bub = o.bub && S.G.t - o.bub.t < 4 ? o.bub : up.bub && S.G.t - up.bub.t < 6 && S.kids(up).find(k => C.grp[k.id] && k.p === p) === o ? up.bub : null;
        if (bub) emoji(bub.icon, x, y - 20, 16);
      } else if (far) { badge(x, y, 1, d, us.length, a * 0.75); g.globalAlpha = a; }
    }
  }

  function drawGhost(X, Y, z) {
    const G = V.ghost, D = B[G.t];
    for (const c of G.cells) {
      const x = X(c.x), y = Y(c.y), k = c.ok ? '#4dffa0' : '#ff4d5e';
      if (D.dom === 'g') {
        const s = D.size * OC.CELL * z;
        const rg = D.range || D.dome; if (rg) { g.fillStyle = k + '18'; circ(x, y, rg * z); g.fill(); g.strokeStyle = k + '88'; g.lineWidth = 1; g.stroke(); }
        g.fillStyle = k + '66'; g.fillRect(x - s / 2, y - s / 2, s, s); g.strokeStyle = k; g.lineWidth = 2; g.strokeRect(x - s / 2, y - s / 2, s, s);
        if (!D.line) emoji(D.icon, x, y, Math.max(12, s * 0.45));
      } else {
        const r = Math.max(9, D.r * z);
        if (D.range) { g.fillStyle = k + '14'; circ(x, y, D.range * z); g.fill(); g.strokeStyle = k + '88'; g.lineWidth = 1; g.stroke(); }
        g.globalAlpha = 0.75; stationShape(G.t, x, y, r, k); g.globalAlpha = 1; g.strokeStyle = k; g.lineWidth = 2; g.setLineDash([4, 4]); circ(x, y, r * 1.4); g.stroke(); g.setLineDash([]);
      }
    }
  }

  function updFx(dt) {
    const sp = V.paused ? 0 : dt * (S.G && S.G.speed ? Math.min(1, S.G.speed) : 1);
    for (const f of S.fx) {
      if (!f.seen) { f.seen = 1; const k = f.d === 's' ? 2.5 : 1;
        if (f.k === 'boom') { burst(f.p, f.x, f.y, 14, '#ffb347', 120 * k, 14 * k); burst(f.p, f.x, f.y, 6, COL[f.s], 80 * k, 12 * k); V.onFx && V.onFx('boom'); }
        if (f.k === 'bomb') { burst(f.p, f.x, f.y, 18, '#ffcf7a', 160, 22); V.onFx && V.onFx('boom'); }
        if (f.k === 'shot') V.onFx && V.onFx('shot'); }
      f.t += sp;
    }
    for (let i = S.fx.length - 1; i >= 0; i--) if (S.fx[i].t > S.fx[i].T) S.fx.splice(i, 1);
    for (let i = parts.length - 1; i >= 0; i--) { const q = parts[i]; q.l += sp; if (q.l > q.L) { parts.splice(i, 1); continue; } q.x += q.vx * sp; q.y += q.vy * sp; q.vx *= 0.95; q.vy *= 0.95; }
  }
  function drawFx(p, d, X, Y, z) {
    g.globalCompositeOperation = 'lighter';
    for (const f of S.fx) {
      if (f.p !== p || (f.d || 'g') !== d) continue; const k = f.t / f.T;
      if (f.k === 'shot') { const a = Math.max(0, k - 0.35), b = Math.min(1, k * 1.3);
        if (!f.big && d === 'g') { const o = 10; g.strokeStyle = f.s ? '#ff8a7a' : '#8fd4ff'; g.lineWidth = 1; g.beginPath(); g.moveTo(X(lerp(f.x, f.x2, a * 0.8) + o), Y(lerp(f.y, f.y2, a * 0.8) + o)); g.lineTo(X(lerp(f.x, f.x2, b * 0.8) + o), Y(lerp(f.y, f.y2, b * 0.8) + o)); g.stroke(); } g.strokeStyle = f.s ? '#ff8a7a' : '#8fd4ff'; g.lineWidth = f.big ? 2.5 : 1.4; g.beginPath(); g.moveTo(X(lerp(f.x, f.x2, a)), Y(lerp(f.y, f.y2, a))); g.lineTo(X(lerp(f.x, f.x2, b)), Y(lerp(f.y, f.y2, b))); g.stroke(); if (k < 0.3) blit('#ffe0a0', X(f.x), Y(f.y), 5, 0.8); }
      else if (f.k === 'boom') blit('#ff9a40', X(f.x), Y(f.y), Math.max(10, f.r * z * (1 + k)), 1 - k);
      else if (f.k === 'bomb') { g.strokeStyle = 'rgba(180,220,255,' + (1 - k) + ')'; g.lineWidth = 6 * (1 - k) + 1; g.beginPath(); g.moveTo(X(f.x) + 60, Y(f.y) - 400); g.lineTo(X(f.x), Y(f.y)); g.stroke(); blit('#ffb347', X(f.x), Y(f.y), 120 * z * (0.6 + k), 1 - k); }
      else if (f.k === 'drop') { g.strokeStyle = COL[f.s]; g.lineWidth = 2; circ(X(f.x), Y(f.y), 60 * z * (1.5 - k)); g.stroke(); }
      else if (f.k === 'land') { const yy = Y(f.y) - (1 - Math.min(1, k * 1.6)) * 160; g.globalCompositeOperation = 'source-over'; emoji('🛸', X(f.x), yy, Math.max(16, 70 * z)); if (k > 0.6) { g.strokeStyle = COL[f.s]; g.lineWidth = 2; circ(X(f.x), Y(f.y), 50 * z * (k - 0.6) * 4); g.stroke(); } g.globalCompositeOperation = 'lighter'; }
      else if (f.k === 'exit') { g.globalCompositeOperation = 'source-over'; emoji('🚪', X(f.x) - (f.s ? -30 : 30), Y(f.y), Math.max(12, 40 * z)); g.globalCompositeOperation = 'lighter'; }
      else if (f.k === 'warp') { g.strokeStyle = COL[f.s]; g.lineWidth = 2; circ(X(f.x), Y(f.y), Math.max(8, 90 * z * (1 - k)) + 4); g.stroke(); }
    }
    if ((d === 'g') === (V.layer() === 'g')) for (const q of parts) if (q.p === p) blit(q.c, X(q.x), Y(q.y), Math.max(2, q.s * z), 1 - q.l / q.L);
    g.globalCompositeOperation = 'source-over';
  }
})(window.OC);
