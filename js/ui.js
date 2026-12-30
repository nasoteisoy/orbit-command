(function (OC) {
  const { B, U, Sim: S, View: V } = OC;
  const $ = id => document.getElementById(id);
  const KEY = 'orbit-command-save-v4';
  const audio = OC.createSpaceAudio();
  const UI = OC.UI = { run: false, paused: false, diff: 1, tool: null, panel: null };
  const ST = { idle: ['💤', 'Idle'], empty: ['▫️', 'No troops'], hold: ['🛡️', 'Holding'], scout: ['👁️', 'Scouting'], moving: ['🚀', 'Moving'], advance: ['⏩', 'Advancing'], blocked: ['⛔', 'Blocked'], fight: ['⚔️', 'Fighting'], pinned: ['📌', 'Pinned'], retreat: ['🔙', 'Falling back'] };
  const PN = p => p >= 0 ? OC.PLANETS[p].name : '—';
  const domI = d => d === 'g' ? '🪖' : '🚀';
  let lastSfx = 0;
  V.onFx = k => { const n = performance.now(); if (n - lastSfx < (k === 'boom' ? 250 : 180)) return; lastSfx = n; k === 'boom' ? audio.hit() : audio.pew(); };

  function toast(s) { const t = $('toast'); t.textContent = s; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 1800); }
  UI.toast = toast;

  // ---------- portraits ----------
  function face(o, sz) {
    const r = OC.rng(o.seed), skin = ['#f1c9a5', '#d9a47a', '#a8714c', '#7a4e33', '#e8b894'][r() * 5 | 0], hair = ['#2b1d14', '#6b4423', '#c9a15a', '#999', '#111'][r() * 5 | 0];
    const uni = o.d === 'g' ? '#3d5a3a' : '#23396b', bg = o.d === 'g' ? '#1b2a22' : '#141c36';
    const cap = o.l < 2 ? '<path d="M14 20q12-14 24 0z" fill="' + uni + '"/><rect x="13" y="19" width="26" height="4" fill="#111"/><circle cx="26" cy="15" r="2.5" fill="#ffd166"/>' : '<path d="M15 22q11-18 22 0z" fill="' + hair + '"/>';
    return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 52 52"><rect width="52" height="52" fill="' + bg + '"/><path d="M6 52q2-16 20-16t20 16z" fill="' + uni + '"/><circle cx="26" cy="25" r="11" fill="' + skin + '"/>' + cap + '<circle cx="22" cy="26" r="1.5" fill="#222"/><circle cx="30" cy="26" r="1.5" fill="#222"/><path d="M22 31h8" stroke="#522" stroke-width="1.5"/>' + (o.l === 0 ? '<path d="M10 44h8M34 44h8" stroke="#ffd166" stroke-width="3"/>' : '') + '</svg>';
  }

  // ---------- start / save ----------
  function hasSave() { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } }
  UI.save = function () { if (!UI.run || S.G.over >= 0) return; try { localStorage.setItem(KEY, JSON.stringify(S.G)); } catch (e) {} };
  function begin() { UI.run = true; UI.paused = false; $('start').hidden = true; $('end').hidden = true; $('hud').hidden = false; $('feed').innerHTML = ''; S.events.length = 0; closeAll(); V.reset(); V.focus = 3; V.home(true); cardKey = ''; fq.length = 0; $('flash').hidden = true; barKey = ''; refresh(); audio.unlock(); }
  $('bCont').hidden = !hasSave();
  $('diff').onclick = e => { const b = e.target.closest('button'); if (!b) return; UI.diff = +b.dataset.d; [...$('diff').children].forEach(c => c.classList.toggle('on', c === b)); };
  $('mapc').onclick = e => { const b = e.target.closest('button'); if (!b) return; UI.rand = +b.dataset.m; [...$('mapc').children].forEach(c => c.classList.toggle('on', c === b)); };
  $('bNew').onclick = () => { S.create({ diff: UI.diff, seed: UI.rand ? 1 + Math.floor(Math.random() * 99999) : 0 }); S.G.qm = 1; S.G.speed = 0.5; S.G.pace5 = 1; begin(); toast('🔥 3 fronts are burning. Tap 🔥 to jump in'); };
  $('bCont').onclick = () => { try { S.load(JSON.parse(localStorage.getItem(KEY))); if (!S.G.pace5) { S.G.speed = 0.5; S.G.pace5 = 1; } S.rollupAll(); begin(); } catch (e) { localStorage.removeItem(KEY); $('bCont').hidden = true; } };
  $('bAgain').onclick = () => { $('end').hidden = true; $('hud').hidden = true; $('start').hidden = false; $('bCont').hidden = true; };
  window.addEventListener('pagehide', UI.save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) UI.save(); });

  // ---------- top + nav ----------
  $('bPause').onclick = () => { UI.paused = !UI.paused; refresh(); };
  $('pace').onclick = e => { const b = e.target.closest('button[data-s]'); if (!b) return; S.G.speed = +b.dataset.s; UI.paused = false; refresh(); };
  function paceUI() { const G = S.G; for (const b of $('pace').querySelectorAll('button[data-s]')) b.classList.toggle('on', !UI.paused && +b.dataset.s === G.speed); $('bPause').textContent = UI.paused ? '▶' : '⏸'; $('bPause').classList.toggle('on', UI.paused); }
  $('bMenu').onclick = () => openPanel({ menu: 1, tab: 'set' });
  $('bStats').onclick = () => { if (UI.panel && UI.panel.stats) closePanel(); else openPanel({ stats: 1 }); };
  $('cred').onclick = $('own').onclick = $('sup').onclick = () => openPanel({ stats: 1 });
  $('bIn').onclick = () => V.step(1); $('bOut').onclick = () => V.step(-1);
  $('bGal').onclick = () => { closeAll(); V.home(); };
  $('bOrb').onclick = () => { const p = curP(); closeAll(); V.go(p, 's'); };
  $('bGnd').onclick = () => { const p = curP(); closeAll(); V.go(p, 'g'); };
  $('bHot').onclick = () => hot();
  $('bNav').onclick = () => $('nav').classList.toggle('open');
  $('navx').addEventListener('click', e => { if (e.target.id !== 'bIn' && e.target.id !== 'bOut') $('nav').classList.remove('open'); });
  const curP = () => V.layer() === 'gal' && V.sel ? V.sel.p : V.focus;
  function hot() {
    const L = [];
    S.G.planets.forEach((pl, p) => { for (const d of ['g', 's']) { const a = S.force(p, d, 0), b = S.force(p, d, 1); if (a > 0 && b > 0) L.push({ p, d, h: Math.min(a, b) + pl.heat[d] * 5 }); } });
    if (!L.length) return toast('😴 No battles right now');
    L.sort((a, b) => b.h - a.h);
    const i = L.findIndex(q => UI.lastHot && q.p === UI.lastHot.p && q.d === UI.lastHot.d);
    const q = UI.lastHot = L[(i + 1) % L.length];
    jump(q.p, q.d);
  }
  function jump(p, d) {
    closeAll();
    if (d === 'g') { const C = S.cache().g[p]; const a = C.filter(u => !u.s), b = C.filter(u => u.s && S.sees(p, 'g', u)); if (a.length && b.length) { const f = a.find(u => u.shot && S.G.t - u.shot < 3); const m = f || S.center(a), n = S.center(b); return V.go(p, 'c', f ? m.x : (m.x + n.x) / 2, f ? m.y : (m.y + n.y) / 2); } }
    V.go(p, d);
  }
  UI.jump = jump;
  function closeAll() { closePop(); closePanel(); setTool(null); }
  function closePop() { $('pop').hidden = true; V.sel = null; V.selB = 0; document.body.classList.remove('sheeton'); const ch = $('choose'); if (ch) ch.hidden = true; }
  function closePanel() { $('panel').hidden = true; UI.panel = null; V.selO = 0; panelHTML = ''; }

  // ---------- build bar ----------
  let barKey = '', barOpenWas = null;
  const TOOLS = { g: ['barracks', 'factory', 'mine', 'turret', 'shield', 'wall', 'road', 'inf', 'veh', 'arty'], s: ['station', 'platform', 'shipyard', 'harvester', 'corv', 'frig', 'cruiser'] };
  const uIcon = t => ({ arty: '<i class="ci ar"></i>', frig: '<i class="tr fr"></i>', inf: '<i class="sq"></i>', veh: '<i class="ci"></i>', corv: '<i class="tr"></i>', cruiser: '<i class="tr big"></i>' })[t];
  function drawBar() {
    const L = V.layer(V.tg.z), p = V.focus, G = S.G;
    let key = L + p, h = '';
    if (L === 'gal') {
      key += 'none'; h = '';
    } else {
      const can = S.canBuildOn(0, p, L), bomb = S.canBomb(p, 0) && G.planets[p].own !== 0;
      key += [can, bomb, UI.tool, G.planets[p].bombOn, G.dest[L]].join();
      for (const t of TOOLS[L]) {
        const D = B[t] || U[t], isU = !!U[t];
        if (t === 'inf' || t === 'corv') h += '<i class="sep"></i>';
        const ok = isU ? !!S.producer(t, 0, p) : can;
        key += ok ? 1 : 0;
        h += '<button data-b="' + t + '" class="' + (UI.tool === t ? 'on' : '') + (ok ? '' : ' no') + '" style="' + (ok ? '' : 'opacity:.4') + '" title="' + D.name + '">' + (isU ? uIcon(t) : D.icon) + '<span>' + D.name + '</span><em>' + D.cost + '</em></button>';
      }
      const dst = S.off(G.dest[L]);
      h += '<button data-a="dest" class="' + (dst ? 'on' : '') + '" title="Who gets new units">📥<span>Send to</span><em>' + (dst ? dst.n : 'Auto') + '</em></button>';
      if (bomb) h += '<i class="sep"></i><button data-a="bomb" class="' + (G.planets[p].bombOn === 0 ? 'on' : '') + '">☄️<span>Bombard</span><em>' + (G.planets[p].bombOn === 0 ? 'ON' : 'OFF') + '</em></button>';
    }
    if (L !== 'gal' && !UI.buildOpen && !UI.tool) h = '';
    if (key !== barKey || UI.buildOpen !== barOpenWas) { barOpenWas = UI.buildOpen; barKey = key; $('bar').innerHTML = h; $('bar').className = L; $('bar').hidden = !h; document.documentElement.style.setProperty('--bh', (L === 'gal' ? 0 : $('bar').offsetHeight) + 'px'); }
    for (const b of $('bar').querySelectorAll('[data-b]')) b.classList.toggle('poor', G.cr[0] < (B[b.dataset.b] || U[b.dataset.b]).cost);
  }
  $('bar').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const G = S.G, p = V.focus;
    if (b.dataset.t) { S.cancel(+b.dataset.t); toast('✕ Order cancelled'); }
    else if (b.dataset.a === 'qm') { G.qm = G.qm ? 0 : 1; toast(G.qm ? '🤖 Officers buy with spare credits' : '🤖 You buy everything'); }
    else if (b.dataset.a === 'auto') { G.auto[0] = !G.auto[0]; toast(G.auto[0] ? '🧠 Officers pick their own fights' : '🧠 Officers wait for your orders'); }
    else if (b.dataset.a === 'log') openPanel({ log: 1 });
    else if (b.dataset.a === 'orders') openPanel({ orders: 1 });
    else if (b.dataset.a === 'dest') { const r = b.getBoundingClientRect(); return destPop(V.layer(V.tg.z), r.left, r.top); }
    else if (b.dataset.a === 'tree') openPanel({ tree: 1 });
    else if (b.dataset.a === 'tech') openPanel({ tech: 1 });
    else if (b.dataset.a === 'bomb') { const pl = G.planets[p]; pl.bombOn = pl.bombOn === 0 ? -1 : 0; pl.bomb[0] = 0; toast(pl.bombOn === 0 ? '☄️ Bombarding ' + PN(p) : '☄️ Bombardment off'); }
    else {
      const t = b.dataset.b;
      if (U[t]) { if (!S.producer(t, 0, p)) toast('Needs ' + B[U[t].from].icon + ' ' + B[U[t].from].name + ' here'); else if (S.train(t, 0, p)) { const dst = S.off(G.dest[U[t].dom]); toast('⏳ ' + U[t].name + ' queued' + (dst ? ' → ' + dst.n : '')); audio.pew(); } else toast(S.used(0) + U[t].str > S.cap(0) ? '📦 Supply full. Take more planets' : '💰 Not enough credits'); }
      else if (!S.canBuildOn(0, p, B[t].dom)) toast(B[t].dom === 'g' ? '🚩 Take ground here first' : '🚀 Win this orbit first');
      else setTool(UI.tool === t ? null : t);
    }
    refresh();
  };

  function destPop(d, sx, sy) {
    const cur = S.G.dest[d];
    showPop('<h3>📥 New ' + (d === 'g' ? 'troops' : 'ships') + ' join<i class="sp"></i><button class="x" data-k="x">✕</button></h3><div class="row chips"><button data-w="0" class="' + (!cur ? 'on' : '') + '">🧠 Auto</button>' + S.kids(S.master(0, d)).map(k => '<button data-w="' + k.id + '" class="' + (cur === k.id ? 'on' : '') + '">' + k.n + ' <small style="opacity:.6">' + PN(S.where(k)).slice(0, 3) + '</small></button>').join('') + '</div>', sx, sy);
    $('pop').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.w != null) { S.setDest(d, +b.dataset.w); toast(S.G.dest[d] ? '📥 New units join ' + S.title(S.off(S.G.dest[d])) : '🧠 New units go where needed'); } closePop(); refresh(); };
  }

  // ---------- placement ----------
  function setTool(t) {
    UI.tool = t; V.ghost = null; UI.line = null; $('place').hidden = !t;
    if (!t) return;
    closePop(); closePanel();
    const p = V.focus, P = OC.pos[p];
    let x = V.tg.x - P.x, y = V.tg.y - P.y;
    if (!B[t].line) { if (B[t].dom === 'g') { const h = S.cache().b[p].find(b => b.s === 0 && b.t === 'hq'); if (h && Math.hypot(x - h.x, y - h.y) > 300) { x = h.x; y = h.y; } } const f = B[t].dom === 'g' ? S.findSpot(t, 0, p, x, y) : S.findOrbit(t, 0, p); if (f) { x = f.x; y = f.y; } ghostAt(x, y); }
    else { V.ghost = { t, p, cells: [] }; placeUI(); }
  }
  UI.setTool = setTool;
  function cell(x, y) { const sn = S.snap(UI.tool, x, y); return { x: sn.x, y: sn.y, ok: S.valid(UI.tool, 0, V.ghost.p, x, y) }; }
  function ghostAt(x, y) { V.ghost = { t: UI.tool, p: V.focus, cells: [] }; V.ghost.cells = [cell(x, y)]; placeUI(); }
  UI.ghostAt = ghostAt;
  function placeUI() {
    const D = B[UI.tool], n = V.ghost.cells.filter(c => c.ok).length;
    $('place').innerHTML = '<span>' + D.icon + ' ' + (D.line && !V.ghost.cells.length ? '👆 Drag to draw' : '💰 ' + D.cost * Math.max(1, n)) + '</span><button class="ok" ' + (n && S.G.cr[0] >= D.cost ? '' : 'disabled') + '>✓</button><button class="no">✕</button>';
    $('place').querySelector('.ok').innerHTML = '✓ <span>Build</span>'; $('place').querySelector('.no').innerHTML = '✕ <span>Cancel</span>';
  }
  function confirm() {
    if (!V.ghost) return; let n = 0;
    for (const c of V.ghost.cells) if (c.ok && S.build(UI.tool, 0, V.ghost.p, c.x, c.y)) n++;
    if (!n) return toast(S.G.cr[0] < B[UI.tool].cost ? '💰 Not enough credits' : '🚫 Can\'t build there');
    audio.hit();
    if (B[UI.tool].line || UI.tool === 'turret' || UI.tool === 'platform') { const c = V.ghost.cells[0]; if (B[UI.tool].line) { V.ghost.cells = []; placeUI(); } else ghostAt(c.x + (B[UI.tool].dom === 'g' ? 0 : 300), c.y + (B[UI.tool].dom === 'g' ? 120 : 300)); }
    else setTool(null);
    refresh();
  }
  UI.confirm = confirm;
  $('place').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.classList.contains('ok')) confirm(); else { setTool(null); refresh(); } };

  // ---------- input ----------
  const cv = $('cv'), ptr = new Map(); let drag = null, pinch = null;
  const local = (sx, sy) => { const [x, y] = V.toW(sx, sy), P = OC.pos[V.focus]; return [x - P.x, y - P.y]; };
  cv.addEventListener('wheel', e => { e.preventDefault(); if (!UI.run) return; closePop(); V.zoomAt(Math.exp(-OC.clamp(e.deltaY, -200, 200) * 0.0022), e.clientX, e.clientY); }, { passive: false });
  cv.addEventListener('contextmenu', e => { e.preventDefault(); if (!UI.run) return; if (UI.tool) { setTool(null); refresh(); return; } if (UI.force) tap(e.clientX, e.clientY, true); else { setForce(0); closeAll(); } });
  cv.addEventListener('pointerdown', e => {
    if (!UI.run || e.button === 2) return; audio.unlock();
    cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; drag = null; closePop(); return; }
    drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, mode: 'pan', touch: e.pointerType !== 'mouse' };
    if (UI.tool && V.ghost) {
      const [lx, ly] = local(e.clientX, e.clientY);
      if (B[UI.tool].line) { drag.mode = 'line'; drag.l0 = [lx, ly]; }
      else { const c = V.ghost.cells[0]; if (c && Math.hypot(c.x - lx, c.y - ly) * V.cam.z < 40) drag.mode = 'ghost'; }
    }
  });
  cv.addEventListener('pointermove', e => {
    if (!ptr.has(e.pointerId)) { if (UI.tool && e.pointerType === 'mouse' && V.ghost && !B[UI.tool].line) ghostAt(...local(e.clientX, e.clientY)); return; }
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && ptr.size >= 2) { const [a, b] = [...ptr.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; if (pinch.d > 10) V.zoomAt(d / pinch.d, x, y); if (V.layer() !== 'gal') V.pan(x - pinch.x, y - pinch.y); pinch = { d, x, y }; return; }
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > (drag.touch && drag.mode === 'pan' ? 14 : 8)) { drag.moved = true; if (drag.mode === 'pan') closePop(); }
    if (!drag.moved) return;
    if (drag.mode === 'pan') V.pan(e.clientX - drag.x, e.clientY - drag.y);
    else if (drag.mode === 'ghost') ghostAt(...local(e.clientX, e.clientY));
    else if (V.ghost) { V.ghost.cells = S.lineCells(drag.l0[0], drag.l0[1], ...local(e.clientX, e.clientY)).map(c => cell(c.x, c.y)); placeUI(); }
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const up = e => {
    if (!ptr.delete(e.pointerId)) return;
    if (pinch) { if (!ptr.size) pinch = null; return; }
    const d = drag; drag = null; if (!d || e.type === 'pointercancel') return;
    if (d.mode === 'line' && V.ghost) { if (!d.moved) { V.ghost.cells = [cell(...d.l0)]; placeUI(); } if (!d.touch) confirm(); return; }
    if (d.moved) return;
    if (UI.tool && V.ghost) {
      const [lx, ly] = local(e.clientX, e.clientY);
      if (!d.touch) { ghostAt(lx, ly); confirm(); } else if (d.mode !== 'ghost') ghostAt(lx, ly);
      return;
    }
    tap(e.clientX, e.clientY);
    if (d.touch) guard = performance.now() + 350;
  };
  // swallow the synthetic click that follows a touch which just opened a popup under the finger
  let guard = 0;
  $('hud').addEventListener('click', e => { if (performance.now() < guard) { guard = 0; if (e.target.closest && e.target.closest('#pop,#choose,#panel')) { e.stopPropagation(); e.preventDefault(); } } }, true);
  $('hud').addEventListener('pointerdown', () => { guard = 0; }, true);
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  window.addEventListener('keydown', e => { if (!UI.run) return; if (e.key === ' ') { e.preventDefault(); $('bPause').click(); } if (e.key === 'Escape') closeAll(); if (e.key === '+' || e.key === '=') V.step(1); if (e.key === '-') V.step(-1); if (e.key === 'Enter' && UI.tool) confirm(); });

  let lastTap = { t: 0, p: -1 };
  const scr = (x, y) => V.toS(x, y);
  // galaxy: nearest planet within a generous finger radius (at least 48px target)
  function galPick(sx, sy) {
    const ds = OC.pos.map((P, i) => { const [x, y] = scr(P.x, P.y); return [Math.hypot(x - sx, y - sy), i]; }).sort((a, b) => a[0] - b[0]);
    if (ds[0][0] > 64) return { none: 1 };
    const near = ds.filter(q => q[0] <= 64 && q[0] - ds[0][0] < 22);
    if (near.length > 1 && ds[0][0] > 26) return { many: near.map(q => q[1]) };
    return { p: ds[0][1] };
  }
  function pickPlanet(p, sx, sy) {
    lastTap = { t: performance.now(), p }; V.focus = p;
    orderPop({ p, x: null, y: null, d: 'g', gal: 1 }, sx, sy);
  }
  function chooser(list, sx, sy, kind) {
    const el = $('choose');
    el.innerHTML = '<h3>👆 Which one?<i class="sp"></i><button class="x" data-c="x">✕</button></h3><div class="cg">' + list.map(q => {
      if (kind === 'p') { const o = S.G.planets[q].own; return '<button data-p="' + q + '"><span>' + (o === 0 ? '🔵 ' : o === 1 ? '🔴 ' : '⚪ ') + PN(q) + '</span><small>🪖 ' + Math.round(S.force(q, 'g', 0)) + ' · 🚀 ' + Math.round(S.force(q, 's', 0)) + '</small></button>'; }
      const o = S.off(q); return '<button data-o="' + q + '"><span>' + S.trait(o).i + ' ' + o.n + '</span><small>' + S.title(o) + '</small></button>';
    }).join('') + '</div>';
    el.hidden = false;
    el.onclick = e => { const b = e.target.closest('button'); if (!b) return; el.hidden = true; if (b.dataset.p != null) pickPlanet(+b.dataset.p, sx, sy); else if (b.dataset.o != null) { closePanel(); setForce(forceOf(S.off(+b.dataset.o)).id); } };
  }
  // ---------- direct on-map commands (Empire at War style) ----------
  UI.force = 0; UI.ctx = null;
  const forceOf = o => o.l === 2 ? S.off(o.up) : o; // command a captain's general
  function setForce(id) {
    UI.force = id || 0; V.selF = id || 0; V.selO = id || 0; hideCtx();
    const el = $('fsel');
    if (!id) { el.hidden = true; return; }
    const o = S.off(id);
    el.hidden = true; return; // plans are shown on the map only
    const t = o.tasks && o.tasks[0];
    el.innerHTML = '<span>🎖️ ' + S.title(o) + '</span><span>' + domI(o.d) + ' ' + Math.round(S.strength(o)) + '</span><small>' + (t ? OC.TASK_I[t.k] + ' ' + PN(t.p) : '💤') + ' · tap target</small><button data-i="1" title="Details">ℹ️</button><button data-x="1" title="Deselect">✕</button>';
    el.hidden = false;
  }
  UI.setForce = setForce;
  $('bOff').onclick = () => { const m = $('masters'); m.hidden = !m.hidden; $('bOff').classList.toggle('on', !m.hidden); };
  $('bBuild').onclick = () => { UI.buildOpen = !UI.buildOpen; if (!UI.buildOpen) setTool(null); barKey = ''; refresh(); };
  $('fsel').onclick = e => { if (e.target.closest('[data-x]')) setForce(0); else if (e.target.closest('[data-i]') && UI.force) openPanel({ o: UI.force }); };
  function hideCtx() { $('ctx').hidden = true; UI.ctx = null; }
  function ownForceAt(p, d) { // a force of ours at planet p in branch d
    const gs = S.kids(S.master(0, d)).filter(g => S.strength(g) > 0.5 && S.where(g) === p);
    return gs.sort((a, b) => S.strength(b) - S.strength(a))[0] || null;
  }
  function issue(k, p, d, x, y, mode, label) {
    const f = S.off(UI.force); if (!f) return;
    const who = f.l === 0 ? 0 : f.id;
    f.stl = mode === 'hide' || mode === 'ambush' ? { m: mode, sprung: 0 } : null;
    if (f.l === 1) for (const c of S.kids(f)) c.stl = null;
    const t = S.order(0, { d, k, p, x, y, prio: 1, who, why: label });
    if (label) t.why = label;
    if (f.l !== 0 && S.where(f) !== p) (S.G.moves = S.G.moves || []).push({ o: f.id, from: S.where(f), to: p, d, t: S.G.t });
    closePop(); closePanel();
    V.cmd = { p, d, x, y, k, label, o: f.id, t: performance.now() };
    toast('✅ ' + label + ' · ' + S.title(f));
    audio.pew(); hideCtx(); refresh();
  }
  function enemyPlanet(p) { return S.G.planets[p].own !== 0; }
  // contextual choices for a position
  function contextAt(sx, sy, p, d, lx, ly) {
    const G = S.G, opts = [];
    if (d === 'g') {
      const groves = (OC.terrain[p].groves || []).some(g => Math.hypot(g.x - lx, g.y - ly) < g.r + 60);
      opts.push(['defend', 'hold', '🛡️', 'Hold this line']);
      if (groves) opts.unshift(['defend', 'hide', '🌲', 'Hide here']);
      opts.push(['defend', 'ambush', '🎯', 'Ambush from here']);
      opts.push(['attack', null, '⚔️', 'Advance here']);
      opts.push(['scout', null, '👁️', 'Scout here']);
    } else {
      opts.push(['defend', 'hold', '🛡️', 'Guard here']);
      opts.push(['scout', null, '🛰️', 'Patrol here']);
      opts.push(['defend', 'ambush', '🎯', 'Ambush here']);
      opts.push(['attack', null, '⚔️', 'Advance here']);
    }
    const pick = opts.slice(0, 4);
    const el = $('ctx');
    el.innerHTML = pick.map(([k, m, i, n]) => '<button data-k="' + k + '" data-m="' + (m || '') + '">' + i + '<span>' + n + '</span></button>').join('');
    el.hidden = false;
    const w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = OC.clamp(sx - w / 2, 6, V.W - w - 6) + 'px';
    el.style.top = OC.clamp(sy + 26 + h > V.H - 80 ? sy - h - 26 : sy + 26, 60, V.H - h - 6) + 'px';
    UI.ctx = { p, d, x: lx, y: ly, sx, sy };
    V.cmd = { p, d, x: lx, y: ly, k: 'pick', o: UI.force, t: performance.now() };
    el.onclick = e => { const b = e.target.closest('button'); if (!b || !UI.ctx) return; const c = UI.ctx; const lab = b.querySelector('span').textContent; issue(b.dataset.k, c.p, c.d, c.x, c.y, b.dataset.m || null, b.querySelector('span').previousSibling ? '' : lab); };
    // label text
    el.onclick = e => { const b = e.target.closest('button'); if (!b || !UI.ctx) return; const c = UI.ctx; issue(b.dataset.k, c.p, c.d, c.x, c.y, b.dataset.m || null, b.textContent.trim()); };
  }
  function infoPlanet(p, d) {
    const o = { p, x: null, y: null, d: d || 'g', gal: 1, info: 1 };
    orderPop(o, 0, 0);
    // strip command buttons: info only
    for (const b of $('pop').querySelectorAll('[data-k=attack],[data-k=defend],[data-k=scout],[data-k=prio],[data-w],[data-k=sendto],[data-k=sendfrom]')) b.remove();
    for (const r of $('pop').querySelectorAll('.row')) if (!r.querySelector('button')) r.remove();
    const by = $('pop').querySelector('.by'); if (by) by.remove();
    const hint = document.createElement('div'); hint.className = 'doing';
    const mine = ownForceAt(p, d || 'g') || ownForceAt(p, (d || 'g') === 'g' ? 's' : 'g');
    hint.textContent = mine ? '🎖️ Tap ' + S.title(mine) + '’s label to select, then tap a target' : '🎖️ Select a force first to give orders';
    $('pop').appendChild(hint);
  }
  // send the selected force to reinforce general tg: they travel to tg and join
  function reinforce(tg) {
    const f = S.off(UI.force); if (!f || !tg) return;
    tg = tg.l === 2 ? S.off(tg.up) : tg;
    if (tg.d !== f.d) { toast('⚠️ ' + (tg.d === 'g' ? '🪖' : '🚀') + ' ' + S.title(tg) + ' needs ' + (tg.d === 'g' ? 'troops' : 'ships')); return; }
    const to = S.where(tg), from = S.where(f);
    const who = f.l === 0 ? 0 : f.id;
    S.order(0, { d: f.d, k: 'defend', p: to, prio: 1, who, why: '➕ Reinforce ' + S.title(tg) });
    (S.G.reinfTo = S.G.reinfTo || []).push({ o: who || f.id, to: tg.id, p: to, from, d: f.d, n: Math.round(S.strength(f)), t: S.G.t });
    tg.helpComing = S.G.t + 150;
    S.G.cards = S.G.cards.filter(c => !(c.o === tg.id && (c.i === '➕' || c.i === '🆘')));
    S.say(tg, '➕', 'thanks, help is coming', to, tg.d, 1);
    V.cmd = { p: to, d: f.d, x: null, y: null, k: 'defend', label: '➕ Reinforce ' + tg.n, o: f.id, t: performance.now() };
    toast('✅ ➕ ' + S.title(f) + ' → ' + S.title(tg) + ' at ' + PN(to));
    audio.pew(); closePop(); hideCtx(); refresh();
  }
  function tap(sx, sy, right) {
    const L = V.layer();
    $('choose').hidden = true;
    const F = UI.force ? S.off(UI.force) : null;
    if (L === 'gal') {
      // travelling groups / labels
      const tg = V.tags.concat(V.gtags || []).map(t => [Math.hypot(t.x - sx, t.y - sy), t]).filter(q => q[0] < 28).sort((a, b) => a[0] - b[0])[0];
      if (tg && F && tg[1].o) { const o = forceOf(S.off(tg[1].o)); if (o && o.id !== F.id && o.d === F.d) return reinforce(o); }
      const k = tg ? { p: -1 } : galPick(sx, sy);
      if (tg && !F) { const o = forceOf(S.off(tg[1].o)); setForce(o.id); return; }
      if (k.none) { setForce(0); closePop(); closePanel(); hideCtx(); return; }
      if (k.many && !F) { closePop(); return chooser(k.many, sx, sy, 'p'); }
      const p = k.p; V.focus = p;
      if (F) {
        const d = F.d;
        const other = ownForceAt(p, d);
        if (other && other.id !== F.id && F.l !== 0 && S.where(F) !== p && S.G.planets[p].own === 0) return reinforce(other);
        if (enemyPlanet(p)) return issue('attack', p, d, null, null, null, '⚔️ Attack ' + PN(p));
        return issue('defend', p, d, null, null, null, '🛡️ Move to ' + PN(p));
      }
      // nothing selected: tap own force on planet selects it, otherwise info
      closePanel();
      const mine = G_own(p) === 0 ? (ownForceAt(p, 'g') || ownForceAt(p, 's')) : null;
      if (mine) { closePop(); setForce(mine.id); return; }
      return infoPlanet(p, 'g');
    }
    const p = V.focus, [lx, ly] = local(sx, sy), r = Math.hypot(lx, ly), C = S.cache();
    const d = r < OC.R * 1.05 ? 'g' : 's';
    const tags = V.tags.map(t => [Math.hypot(t.x - sx, (t.y - sy) * 0.8), t]).filter(q => q[0] < Math.max(26, q[1].w / 2 + 8)).sort((a, b) => a[0] - b[0]);
    // nearest own unit / enemy unit
    let own = null, od = 1e9, en = null, ed = 1e9;
    for (const u of C[d][p] || []) { const [ux, uy] = V.toS(OC.pos[p].x + u.x, OC.pos[p].y + u.y); const dd = Math.hypot(ux - sx, uy - sy); if (u.s === 0) { if (dd < od) { od = dd; own = u; } } else if (S.sees(p, d, u) && dd < ed) { ed = dd; en = u; } }
    if (tags.length && !F) { const o = forceOf(S.off(tags[0][1].o)); setForce(o.id); closePop(); return; }
    if (tags.length && F && tags[0][1].o && forceOf(S.off(tags[0][1].o)).id !== F.id) { return reinforce(forceOf(S.off(tags[0][1].o))); }
    if (!F && own && od < 24) { setForce(forceOf(S.off(own.o)).id); closePop(); return; }
    if (d === 'g' && L === 's') return V.go(p, 'g');
    if (F) {
      if (en && ed < 30) return issue('attack', p, d, en.x, en.y, null, '⚔️ Attack enemy');
      let eb = null, ebd = 1e9;
      for (const q of C.b[p]) { if (q.s !== 1 || q.t === 'road' || B[q.t].dom !== d || !S.sees(p, d, q)) continue; const [bx, by] = V.toS(OC.pos[p].x + q.x, OC.pos[p].y + q.y); const dd = Math.hypot(bx - sx, by - sy); if (dd < 28 && dd < ebd) { ebd = dd; eb = q; } }
      if (eb) return issue('attack', p, d, eb.x, eb.y, null, '⚔️ Attack ' + B[eb.t].name);
      if (r > 3200) { setForce(0); return; }
      if (right) return issue(enemyPlanet(p) ? 'attack' : 'defend', p, d, lx, ly, null, enemyPlanet(p) ? '⚔️ Advance here' : '🛡️ Hold here');
      if (UI.ctx && Math.hypot(UI.ctx.sx - sx, UI.ctx.sy - sy) < 30) { const c = UI.ctx; return issue('defend', c.p, c.d, c.x, c.y, null, '🛡️ Hold here'); }
      return contextAt(sx, sy, p, d, lx, ly);
    }
    let b = null, bd = 1e9;
    for (const q of C.b[p]) { if (q.t === 'road' || q.t === 'wall' || B[q.t].dom !== d || q.s !== 0) continue; const dd = Math.hypot(q.x - lx, q.y - ly) * V.cam.z; const rad = Math.max(26, (d === 'g' ? B[q.t].size * 32 : B[q.t].r * 1.2) * V.cam.z + 6); if (dd < rad && dd < bd) { bd = dd; b = q; } }
    if (b) { closePanel(); return bldPop(b, sx, sy); }
    if (r > 3200) { closePop(); closePanel(); hideCtx(); return; }
    closePanel();
    infoPlanet(p, d);
  }
  UI.tap = tap;
  function showPop(h, sx, sy) {
    const el = $('pop'); el.innerHTML = h; el.hidden = false; el.classList.add('sheet');
    el.style.left = ''; el.style.top = '';
    document.body.classList.add('sheeton');
  }
  const TRAIT = { cap: 'Capital: tough defenders', ore: 'Rich ore: extra 💰', rec: 'Recruits: faster troops', fort: 'Fortress: hard to take', dock: 'Docks: faster ships' };
  const OWNW = o => o === 0 ? '<span class="own b">🔵 Ours</span>' : o === 1 ? '<span class="own r">🔴 Enemy</span>' : '<span class="own">⚪ Neutral</span>';
  function meter(icon, label, mine, kn) {
    const e = kn.unk ? null : Math.round(kn.n), m = Math.round(mine);
    const tot = m + (e || 0);
    return '<div class="m"><div class="l"><span>' + icon + ' ' + label + '</span><span>' + (kn.unk ? '' : kn.live ? '👁️ live' : '⏱ ' + S.age(kn.age)) + '</span></div><div class="v"><span class="b">🔵 ' + m + '</span><span class="r">🔴 ' + (e == null ? '?' : (kn.live ? '' : '~') + e) + '</span></div><div class="vs"><i style="width:' + (e == null ? 50 : tot ? Math.round(100 * m / tot) : 50) + '%"></i></div></div>';
  }
  // likely officer for an order: chosen one, else nearest free general of that branch
  function whoWill(o) {
    if (o.who) { const g = S.off(o.who); return g ? S.title(g) : ''; }
    const gens = S.kids(S.master(0, o.d)).filter(k => S.strength(k) > 0);
    if (!gens.length) return '';
    const P = OC.pos[o.p];
    gens.sort((a, b) => { const A = OC.pos[S.where(a)] || P, Bp = OC.pos[S.where(b)] || P; return Math.hypot(A.x - P.x, A.y - P.y) - Math.hypot(Bp.x - P.x, Bp.y - P.y); });
    return '🧠 ' + S.title(gens[0]);
  }
  function orderPop(o, sx, sy) {
    o.prio = o.prio || 1; o.who = o.who || 0; o.sx = sx; o.sy = sy; V.sel = o; UI.ord = o;
    const G = S.G, gens = S.kids(S.master(0, o.d)).filter(k => S.strength(k) > 0);
    const P = OC.PLANETS[o.p], pl = G.planets[o.p];
    const title = o.gal ? '🪐 ' + PN(o.p) : o.d === 'g' ? '📍 ' + S.spotName(o.p, o.x, o.y) : '🛰️ ' + PN(o.p) + ' orbit';
    let h = '<h3>' + title + ' ' + OWNW(pl.own) + '<i class="sp"></i><button class="x" data-k="x" title="Close">✕</button></h3>';
    const kg = S.known(0, o.p, 'g', 0), ks = S.known(0, o.p, 's', 0);
    h += '<div class="met">' + meter('🪖', 'Troops', S.force(o.p, 'g', 0), kg) + meter('🚀', 'Ships', S.force(o.p, 's', 0), ks) + '</div>';
    const doing = G.tasks.filter(t => t.s === 0 && t.p === o.p);
    const notes = [];
    if (o.gal) notes.push(P.ti + ' ' + TRAIT[P.tr]);
    if (P.tr === 'cap' && o.p === 8 && pl.own !== 0 && !S.exposed(8)) notes.push('🔒 needs ' + S.need() + ' worlds');
    if (pl.own === 0 && !S.supplied(0, o.p)) notes.push('⚠️ cut off');
    if (notes.length) h += '<div class="doing">' + notes.join(' · ') + '</div>';
    if (doing.length) h += '<div class="ordlist">' + doing.map(t => '<span class="oi">' + OC.TASK_I[t.k] + ' ' + ({ attack: 'Attack', defend: 'Defend', scout: 'Scout', reserve: 'Reserve' }[t.k] || t.k) + ' ' + domI(t.d) + (t.prio > 1 ? ' ⭐' : '') + '<button data-c="' + t.id + '" title="Cancel order">✕</button></span>').join('') + '</div>';
    if (o.gal) h += '<div class="row chips"><button data-d="g" class="' + (o.d === 'g' ? 'on' : '') + '" style="flex:1">🪖 Army</button><button data-d="s" class="' + (o.d === 's' ? 'on' : '') + '" style="flex:1">🚀 Fleet</button></div>';
    const enemy = pl.own !== 0;
    h += '<div class="row ord"><button data-k="attack" class="pri">⚔️<span>Attack</span></button><button data-k="defend">🛡️<span>Defend</span></button><button data-k="scout">👁️<span>Scout</span></button><button data-k="prio" class="' + (o.prio > 1 ? 'on' : '') + '">⭐<span>Priority</span></button></div>';
    const zoomL = V.layer() === 'gal' ? (o.d === 's' ? 's' : 'g') : null;
    h += '<div class="row">' + (o.gal ? '<button data-k="goG">🌍<span> Land</span></button><button data-k="goS">🛰️<span> Orbit</span></button>' : '<button data-k="whole">🌐 Whole ' + (o.d === 'g' ? 'planet' : 'orbit') + '</button>') + (pl.own === 0 ? '<button data-k="build">🏗️ Build</button>' : '') + '<button data-k="sendto">📥<span> Send to…</span></button>' + (S.force(o.p, o.d, 0) > 0.5 || o.gal ? '<button data-k="sendfrom">📤<span> Send from…</span></button>' : '') + (enemy && !(kg.live && kg.full) ? '<button data-k="probe" ' + (S.probing(o.p) ? 'disabled' : '') + '>🔭 Probe ' + (S.probing(o.p) ? '…' : '💰' + S.PROBE) + '</button>' : '') + '</div>';
    const ww = whoWill(o);
    h += '<div class="by">🎖️ Officer: <b>' + (ww || '—') + '</b>' + (o.who ? '' : ' <small>(auto)</small>') + '</div>';
    h += '<div class="row chips"><button data-w="0" class="' + (!o.who ? 'on' : '') + '">🧠 Auto</button>' + gens.map(k => '<button data-w="' + k.id + '" class="' + (o.who === k.id ? 'on' : '') + '">' + S.trait(k).i + ' ' + k.n + ' <small style="opacity:.6">' + PN(S.where(k)).slice(0, 3) + '</small></button>').join('') + '</div>';
    $('pop').onpointerdown = null;
    showPop(h, sx, sy);
    $('pop').onclick = e => {
      const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k;
      if (b.dataset.c) { S.cancel(+b.dataset.c); toast('✕ Order cancelled'); return orderPop(o, sx, sy); }
      if (b.dataset.d) { o.d = b.dataset.d; o.who = 0; return orderPop(o, sx, sy); }
      if (b.dataset.w) { o.who = +b.dataset.w; return orderPop(o, sx, sy); }
      if (k === 'x') return closePop();
      if (k === 'probe') { if (S.probe(0, o.p)) { toast('🔭 Probe launched to ' + PN(o.p)); audio.pew(); closePop(); } else { toast('💰 Not enough credits'); return orderPop(o, sx, sy); } return; }
      if (k === 'prio') { o.prio = o.prio > 1 ? 1 : 2; toast(o.prio > 1 ? '⭐ Priority: two officers' : '⭐ Normal priority'); return orderPop(o, sx, sy); }
      if (k === 'whole') { o.x = o.y = null; o.gal = 1; return orderPop(o, sx, sy); }
      if (k === 'goS' || k === 'goG') { const pp = o.p; closePop(); return V.go(pp, k === 'goS' ? 's' : 'g'); }
      if (k === 'sendto' || k === 'sendfrom') { const pp = o.p, dd = o.d; closePop(); return sendPop(k === 'sendto' ? 'to' : 'from', pp, dd, null); }
      if (k === 'build') { const pp = o.p, dd = o.d; closePop(); V.focus = pp; return V.go(pp, dd === 's' ? 's' : 'g'); }
      const t = S.order(0, { d: o.d, k, p: o.p, x: o.x, y: o.y, prio: o.prio, who: o.who });
      const who = S.kids(S.master(0, o.d)).filter(g => g.tasks.some(q => q.src === t.id)).map(g => S.title(g));
      const nm = { attack: 'Attack', defend: 'Defend', scout: 'Scout' }[k];
      toast('✅ ' + OC.TASK_I[k] + ' ' + nm + ' ' + PN(o.p) + (who.length ? ' · ' + who.join(', ') : ' · ⚠️ no one free yet'));
      audio.pew(); orderPop(o, sx, sy); refresh();
    };
  }
  function bldPop(b, sx, sy) {
    V.selB = b.id; const D = B[b.t];
    const info = { barracks: 'Trains squads', factory: 'Builds tanks', mine: '+1 💰/s', turret: 'Shoots nearby enemies', shield: 'Halves damage inside', station: '+1 💰/s, heavy guns', platform: 'Shoots enemy ships', shipyard: 'Builds ships', harvester: '+1 💰/s', hq: 'Command post' }[b.t];
    let h = '<h3>' + D.icon + ' ' + D.name + '<i class="sp"></i><button class="x" data-k="x">✕</button></h3><div style="color:#aab8d4">❤️ ' + Math.round(b.hp) + ' · ' + info + (b.rd ? ' · 🛣️ +25%' : '') + (b.pr < 1 ? ' · 🏗️ ' + Math.round(b.pr * 100) + '%' : '') + '</div>';
    const prods = Object.keys(U).filter(t => U[t].from === b.t);
    if (prods.length && b.pr >= 1) h += '<div class="row ord">' + prods.map(t => '<button data-u="' + t + '">' + uIcon(t) + '<span>' + U[t].name + ' 💰' + U[t].cost + '</span></button>').join('') + '</div>' + (b.q.length ? '<div>⏳ ' + b.q.length + ' queued</div>' : '');
    if (b.t !== 'hq') h += '<div class="row"><button data-k="sell">♻️ Sell +' + D.cost / 2 + '</button></div>';
    showPop(h, sx, sy);
    $('pop').onclick = e => { const q = e.target.closest('button'); if (!q) return; if (q.dataset.u) { if (!S.train(q.dataset.u, 0, b.p, b)) toast(S.used(0) + U[q.dataset.u].str > S.cap(0) ? '📦 Supply full' : '💰 Can\'t queue that'); return bldPop(b, sx, sy); } if (q.dataset.k === 'sell') S.sell(b); closePop(); };
  }

  // ---------- officer panel ----------
  let panelHTML = '', hold = false;
  $('panel').addEventListener('pointerdown', () => { hold = true; });
  window.addEventListener('pointerup', () => setTimeout(() => hold = false, 50));
  window.addEventListener('pointercancel', () => hold = false);
  function openPanel(pn) { closePop(); setTool(null); UI.panel = pn; V.selO = pn.o || 0; $('panel').hidden = false; $('panel').scrollTop = 0; hold = false; drawPanel(); }
  UI.openPanel = openPanel;
  const hpBar = f => '<div class="hp"><i style="width:' + Math.round(f * 100) + '%;background:' + (f > 0.6 ? '#4dffa0' : f > 0.35 ? '#ffd166' : '#ff5d6c') + '"></i></div>';
  // one clean icon sitrep: each front with a trend arrow, then the top request
  function sitrepShort(o) {
    const r = o.rep; if (!r) return '';
    const F = Object.values(r.fronts).filter(f => f.threat > 0.3).sort((a, b) => b.threat - a.threat).slice(0, 3);
    const q = r.req[0];
    return (F.length ? F.map(f => '⚔️' + PN(f.p).slice(0, 6)).join(' ') : '😌') + (q ? ' ' + q.i : '');
  }
  function sitrep(o) {
    const r = o.rep, G = S.G;
    const F = Object.values(r.fronts).filter(f => f.str > 0.3 || f.threat > 0.3).sort((a, b) => (b.threat + b.str) - (a.threat + a.str)).slice(0, 4);
    o.trend = o.trend || {};
    const parts = F.map(f => {
      const ratio = f.str / Math.max(0.5, f.threat);
      const prev = o.trend[f.p];
      let arrow = '➡️';
      if (prev && G.t - prev.t > 20) { arrow = ratio > prev.r * 1.12 ? '⬆️' : ratio < prev.r * 0.88 ? '⬇️' : '➡️'; o.trend[f.p] = { r: ratio, t: G.t }; }
      else if (!prev) o.trend[f.p] = { r: ratio, t: G.t };
      const st = f.threat > 0.3 ? '⚔️' : ST[f.st][0];
      return st + PN(f.p) + ' ' + arrow;
    });
    const q = r.req[0];
    return (parts.length ? parts.join(' · ') : '😌 All quiet') + (q ? ' · ' + q.i + ' ' + PN(q.p) : '');
  }
  function summary(o) {
    const r = o.rep, F = Object.values(r.fronts).filter(f => f.threat > 0.3);
    if (!r.n) return 'We have nothing left, sir.';
    const unit = o.d === 'g' ? 'troops' : 'ships';
    if (o.l === 0) {
      return sitrep(o);
      if (!F.length) return 'All quiet. ' + r.n + ' ' + unit + ' ready.';
      F.sort((a, b) => a.str / a.threat - b.str / b.threat);
      const w = F[0], best = F[F.length - 1];
      let s = F.length + ' front' + (F.length > 1 ? 's' : '') + ' active. ';
      s += w.str < w.threat * 0.8 ? PN(w.p) + ' is in trouble.' : 'We hold the edge' + (F.length > 1 ? ', best at ' + PN(best.p) : ' at ' + PN(w.p)) + '.';
      return s + ' ' + S.intelText({ n: r.en, age: Math.max(6, r.age) }) + '.';
    }
    const t = o.tasks[0]; if (!t) return 'Awaiting orders.';
    if (o.call && o.call.until > S.G.t) return o.call.i + ' ' + o.call.text;
    return OC.TASK_I[t.k] + ' ' + t.why + (o.l > 0 && t.label && t.label !== PN(t.p) ? ' → ' + t.label : '') + ' (' + PN(t.p) + ')';
  }

  function techHTML() { return [['g', '🪖', 'Army weapons', '+8% ground damage'], ['s', '🚀', 'Fleet weapons', '+8% ship damage'], ['e', '💰', 'Industry', '+12% income']].map(([k, i, n, d]) => { const l = S.G.tech[0][k], c = S.techCost(0, k); return '<div class="it"><span style="font-size:22px">' + i + '</span><div class="g">' + n + ' <span style="color:#ffd166">' + '●'.repeat(l) + '○'.repeat(5 - l) + '</span><small>' + d + '</small></div><button class="go" data-u="' + k + '" ' + (c && S.G.cr[0] >= c ? '' : 'disabled') + '>' + (c ? '💰' + c : 'MAX') + '</button></div>'; }).join(''); }
  function logHTML() { return (S.G.feed.slice().reverse().map(e => '<div class="it" data-j="' + e.p + ',' + e.d + '"><span>' + e.icon + '</span><div class="g">' + e.text + (e.n > 1 ? ' ×' + e.n : '') + '<small>' + e.who + ' · ' + clock(e.t) + '</small></div></div>').join('') || '<p>Nothing yet.</p>'); }
  function statsHTML() {
    const G = S.G, X = '<i class="sp"></i><button class="x" data-a="x">✕</button>';
    const n = s => G.planets.filter(p => p.own === s).length;
    let army = [0, 0], fleet = [0, 0], eArmy = 0, eFleet = 0, eUnk = 0;
    G.planets.forEach((_, p) => {
      army[0] += S.force(p, 'g', 0); fleet[0] += S.force(p, 's', 0);
      const kg = S.known(0, p, 'g', 0), ks = S.known(0, p, 's', 0);
      if (kg.unk || ks.unk) eUnk++;
      eArmy += kg.unk ? 0 : kg.n; eFleet += ks.unk ? 0 : ks.n;
    });
    army[1] = eArmy; fleet[1] = eFleet;
    const row = (k, a, b, pre) => '<div class="k">' + k + '</div><div class="n b">' + a + '</div><div class="n r">' + (pre || '') + b + '</div><div class="bar2"><i style="width:' + (a + b ? Math.round(100 * a / (a + b)) : 50) + '%"></i><em></em></div>';
    let h = '<h3>📊 War stats · ⏱ ' + clock(G.t) + X + '</h3><div class="sgrid"><div></div><div class="h b">🔵 Us</div><div class="h r">🔴 Enemy</div>';
    h += row('🪐 Planets', n(0), n(1));
    h += row('💰 Income /s', Math.round(G.inc[0]), Math.round(G.inc[1]));
    h += row('🪖 Army', Math.round(army[0]), Math.round(army[1]), '~');
    h += row('🚀 Fleet', Math.round(fleet[0]), Math.round(fleet[1]), '~');
    h += row('💥 Kills', G.stats.kills[0], G.stats.kills[1]);
    h += row('💀 Losses', G.stats.kills[1], G.stats.kills[0]);
    h += '</div><div class="doing">📦 Supply ' + Math.round(S.used(0)) + '/' + S.cap(0) + ' · 💰 Credits ' + Math.floor(G.cr[0]) + (eUnk ? ' · 🔴 ~ from reports, ' + eUnk + ' ❓ unseen' : ' · 🔴 ~ from reports') + '</div>';
    h += '<div class="sec">🪐 Planets</div><div class="plist">' + G.planets.map((pl, p) => { const kg = S.known(0, p, 'g', 0), ks = S.known(0, p, 's', 0); const f = G.tasks.filter(t => t.s === 0 && t.p === p).map(t => OC.TASK_I[t.k]).join(''); return '<div class="' + (pl.own === 0 ? 'b' : pl.own === 1 ? 'r' : '') + '" data-j="' + p + ',g">' + (pl.own === 0 ? '🔵 ' : pl.own === 1 ? '🔴 ' : '⚪ ') + PN(p) + ' ' + f + '<small>🪖 ' + Math.round(S.force(p, 'g', 0)) + '/' + (kg.unk ? '?' : '~' + Math.round(kg.n)) + ' · 🚀 ' + Math.round(S.force(p, 's', 0)) + '/' + (ks.unk ? '?' : '~' + Math.round(ks.n)) + '</small></div>'; }).join('') + '</div>';
    for (const d of ['g', 's']) {
      const m = S.master(0, d);
      h += '<div class="sec">' + domI(d) + ' ' + S.title(m) + '</div>';
      for (const o of [m].concat(S.kids(m))) { const r = o.rep; if (!r) continue; const t = o.tasks[0]; h += '<div class="it" data-o="' + o.id + '">' + face(o, 34) + '<div class="g">' + S.title(o) + ' ' + S.trait(o).i + (S.rank(o) ? ' ★' + S.rank(o) : '') + (o.l === 1 ? ' ' + ['🐢', '⚖️', '🔥'][S.stance(o)] : '') + '<small>' + (d === 'g' ? '🪖 ' : '🚀 ') + r.n + ' · ❤️ ' + Math.round(r.pct * 100) + '% · 🔴 ' + (r.en ? '~' + Math.round(r.en) : '0') + ' · 💀 ' + r.lost + (t && o.l ? ' · ' + OC.TASK_I[t.k] + ' ' + PN(t.p) : '') + '</small>' + hpBar(r.pct) + '</div><span>' + ST[r.st][0] + '</span>›</div>'; }
    }
    return h;
  }
  function drawPanel() {
    const pn = UI.panel; if (!pn || hold) return; let h = '';
    const X = '<i class="sp"></i><button class="x" data-a="x">✕</button>';
    if (pn.menu) {
      const tab = pn.tab || 'set', ts = S.G.tasks.filter(t => t.s === 0);
      h = '<h3>⚙️ Settings' + X + '</h3><div class="tabs">' + [['set', '⚙️', 'Settings'], ['orders', '📋', 'Orders' + (ts.length ? ' ' + ts.length : '')], ['tree', '🌳', 'Chain'], ['tech', '🔬', 'Upgrades'], ['log', '📜', 'Log']].map(([k, i, n]) => '<button data-tab="' + k + '" class="' + (tab === k ? 'on' : '') + '">' + i + '<span>' + n + '</span></button>').join('') + '</div>';
      if (tab === 'set') h += '<div class="setrow"><span style="font-size:22px">🤖</span><div class="g">Auto-buy<small>Officers spend spare credits</small></div><button data-a="qm" class="' + (S.G.qm ? 'on' : '') + '">' + (S.G.qm ? 'ON' : 'OFF') + '</button></div>' +
        '<div class="setrow"><span style="font-size:22px">🧠</span><div class="g">Initiative<small>Officers pick their own fights</small></div><button data-a="auto" class="' + (S.G.auto[0] ? 'on' : '') + '">' + (S.G.auto[0] ? 'ON' : 'OFF') + '</button></div>' +
        '<div class="setrow"><span style="font-size:22px">' + (audio.muted ? '🔇' : '🔊') + '</span><div class="g">Sound</div><button data-a="mute">' + (audio.muted ? 'OFF' : 'ON') + '</button></div>' +
        '<div class="row"><button data-a="help">💡 Show hints</button><button data-a="quit">💾 Save & quit</button></div>' +
        '<ul class="how" style="margin:10px 0 0;font-size:13px"><li><span>🎖️</span>Tap one of your officers (or their planet) to select them</li><li><span>⚔️</span>Then tap an enemy planet or enemy unit: they attack right away</li><li><span>🛡️</span>Tap a spot: small choices appear there (Hide, Ambush, Hold, Advance). Tap the spot again to move there</li><li><span>➕</span>To send help to a general: select another force, then tap that general’s label</li><li><span>🖱️</span>On a computer, right-click gives the order too</li><li><span>📊</span>Stats shows the whole war</li><li><span>🛣️</span>Roads: faster troops, +25% output</li><li><span>🧱</span>Walls block and give cover</li><li><span>🚩</span>Hold the posts to take a planet</li><li><span>🔭</span>Probe or scout to reveal enemies. Old reports fade</li><li><span>🚀</span>Clear the orbit before landing</li><li><span>🎖️</span>Your orders rally troops: +30% damage. ⭐ Priority sends two officers</li><li><span>🔒</span>Hold 6 worlds to storm the capital</li><li><span>⏱</span>After 25:00, a 3-world lead wins</li></ul>';
      else if (tab === 'orders') h += (ts.map(t => '<div class="it"><span>' + OC.TASK_I[t.k] + (t.prio > 1 ? '⭐' : '') + '</span><div class="g" data-j="' + t.p + ',' + t.d + '">' + domI(t.d) + ' ' + PN(t.p) + '<small>' + t.why + '</small></div><button class="go" data-t="' + t.id + '">✕</button></div>').join('') || '<p>No orders.</p>');
      else if (tab === 'tree') h += '<div class="tree"><div class="tn">👑 You</div>' + ['g', 's'].map(d => node(S.master(0, d))).join('') + '</div>';
      else if (tab === 'tech') h += techHTML();
      else if (tab === 'log') h += logHTML();
    }
    else if (pn.stats) h = statsHTML();
    else if (pn.tech) h = '<h3>🔬 Upgrades' + X + '</h3>' + [['g', '🪖', 'Army weapons', '+8% ground damage'], ['s', '🚀', 'Fleet weapons', '+8% ship damage'], ['e', '💰', 'Industry', '+12% income']].map(([k, i, n, d]) => { const l = S.G.tech[0][k], c = S.techCost(0, k); return '<div class="it"><span style="font-size:22px">' + i + '</span><div class="g">' + n + ' <span style="color:#ffd166">' + '●'.repeat(l) + '○'.repeat(5 - l) + '</span><small>' + d + '</small></div><button class="go" data-u="' + k + '" ' + (c && S.G.cr[0] >= c ? '' : 'disabled') + '>' + (c ? '💰' + c : 'MAX') + '</button></div>'; }).join('');
    else if (pn.tree) h = '<h3>🌳 Chain of command' + X + '</h3><div class="tree"><div class="tn">👑 You</div>' + ['g', 's'].map(d => node(S.master(0, d))).join('') + '</div>';
    else if (pn.orders) h = '<h3>📋 Orders' + X + '</h3>' + (S.G.tasks.filter(t => !t.s).map(t => '<div class="it"><span>' + OC.TASK_I[t.k] + (t.prio > 1 ? '⭐' : '') + '</span><div class="g" data-j="' + t.p + ',' + t.d + '">' + domI(t.d) + ' ' + PN(t.p) + '<small>' + t.why + '</small></div><button class="go" data-t="' + t.id + '">✕</button></div>').join('') || '<p>No orders.</p>');
    else if (pn.log) h = '<h3>📜 Command log' + X + '</h3>' + (S.G.feed.slice().reverse().map(e => '<div class="it" data-j="' + e.p + ',' + e.d + '"><span>' + e.icon + '</span><div class="g">' + e.text + (e.n > 1 ? ' ×' + e.n : '') + '<small>' + e.who + ' · ' + clock(e.t) + '</small></div></div>').join('') || '<p>Nothing yet.</p>');
    else {
      const o = S.off(pn.o), r = o.rep; if (!r) return;
      const chain = []; for (let q = S.off(o.up); q; q = S.off(q.up)) chain.unshift(q);
      h += '<div style="display:flex;align-items:center;gap:4px;margin-bottom:6px">' + chain.map(q => '<span class="crumb" data-o="' + q.id + '">' + q.n + ' ›</span>').join(' ') + X + '</div>';
      const tr = S.trait(o);
      h += '<div class="hd">' + face(o, 52) + '<div><div class="n">' + S.title(o) + ' <span title="' + tr.n + '">' + tr.i + '</span>' + (S.rank(o) ? ' <span style="color:#ffd166">' + '★'.repeat(S.rank(o)) + '</span>' : '') + '</div><div class="w">' + ST[r.st].join(' ') + ' · ' + ['Galaxy command', o.d === 'g' ? 'Planet command' : 'Fleet command', S.ord(o.num) + (o.d === 'g' ? ' company' : ' wing')][o.l] + '</div></div></div>';
      if (o.l > 0) { const up = S.off(o.up), gen = o.l === 2 ? S.off(up.up) : up; const leaf = o.l === 2 ? o : S.leaves(o)[0];
        const why = leaf && leaf.raidP != null ? '🗡️ Raiding ' + PN(leaf.raidP) + ' on ' + S.title(up).replace(/^\S+ /, '') + '’s own call' : leaf && leaf.guard != null ? '🛡️ Guarding ' + PN(leaf.guard) : leaf && leaf.tr ? '🚀 Travelling ' + PN(leaf.tr.from) + ' → ' + PN(leaf.tr.to) : leaf && leaf.fall ? '↩ Falling back' : '';
        const mv = (S.G.moves || []).filter(m => m.o === o.id || m.o === up.id).pop();
        h += '<div class="doing partof">🎖️ Part of ' + (o.l === 2 ? S.title(gen) + ' → ' + S.title(up) : S.title(up)) + (why ? '<br>' + why : '') + (mv ? '<br>📤 Your send: ' + PN(mv.from) + ' → ' + PN(mv.to) : '') + '</div>'; }
      h += '<div class="say' + (o.l === 0 ? ' sitrep' : '') + '">' + (o.l === 0 ? '' : '“') + summary(o) + (o.l === 0 ? '' : '”') + '</div>';
      h += '<div class="stats"><div>' + r.n + '<small>' + (o.d === 'g' ? 'Units' : 'Ships') + '</small></div><div>' + Math.round(r.pct * 100) + '%<small>Health</small></div><div class="r">' + (o.l < 2 && r.en ? '~' : '') + r.en + '<small>' + (o.l < 2 && r.en ? '⏱' + S.age(r.age) : 'Enemy') + '</small></div><div>' + r.lost + '<small>Lost</small></div></div>';
      if (o.l < 2) h += '<div class="row chips">' + ['🐢 Cautious', '⚖️ Balanced', '🔥 Aggressive'].map((n, i) => '<button style="flex:1" data-p="' + i + '" class="' + (S.stance(o) === i ? 'on' : '') + '">' + n + '</button>').join('') + '</div>';
      if (o.l === 2 && S.canPromote(o)) h += '<div class="row"><button data-a="promote">⬆️ New command</button></div>';
      if (o.l === 1) {
        const others = S.kids(S.master(0, o.d)).filter(k => S.canMerge(o, k));
        if (others.length) h += '<div class="row"><button data-a="merge" class="' + (pn.merge ? 'on' : '') + '">🔗 Merge</button></div>';
        if (pn.merge) h += '<div class="row chips">' + others.map(k => '<button style="flex:1" data-m="' + k.id + '">🔗 ' + S.trait(k).i + ' ' + k.n + '</button>').join('') + '</div>';
      }
      if (o.l === 1) { const on = S.G.dest[o.d] === o.id; h += '<div class="row"><button data-a="dest" class="' + (on ? 'on' : '') + '">📥 ' + (on ? 'Getting all new ' + (o.d === 'g' ? 'troops' : 'ships') + ' ✓' : 'Send new ' + (o.d === 'g' ? 'troops' : 'ships') + ' here') + '</button></div>'; }
      if (r.req.length) h += '<div class="sec">Requests</div>' + r.req.slice(0, 4).map((q, i) => '<div class="it"><span>' + q.i + '</span><div class="g" data-j="' + q.p + ',' + q.d + '">' + q.text + '</div><button class="go" data-r="' + i + '">👍 Send</button></div>').join('');
      if (o.l === 0) {
        const F = Object.values(r.fronts).sort((a, b) => b.threat - a.threat);
        h += '<div class="sec">Fronts · strength</div>' + F.map(f => '<div class="it" data-j="' + f.p + ',' + o.d + '"><span>' + ST[f.st][0] + '</span><div class="g">' + PN(f.p) + ' <small style="display:inline"><b class="b">' + Math.round(f.str) + '</b>' + (f.unk ? ' vs <b class="r">?</b>' : f.threat > 0.3 ? ' vs <b class="r">~' + Math.round(f.threat) + '</b> · ⏱' + S.age(f.age) : '') + '</small>' + (f.threat > 0.3 ? '<div class="vs"><i style="width:' + Math.round(100 * f.str / (f.str + f.threat)) + '%"></i></div>' : '') + '</div>🔍</div>').join('');
      }
      if (o.l < 2) h += '<div class="sec">Under command</div>' + S.kids(o).filter(k => k.rep).map(k => { const t = k.tasks[0]; return '<div class="it" data-o="' + k.id + '">' + face(k, 34) + '<div class="g">' + S.title(k) + ' ' + S.trait(k).i + (S.rank(k) ? ' ★' + S.rank(k) : '') + ' · ' + k.rep.n + (k.l === 1 ? ' ' + ['🐢', '⚖️', '🔥'][S.stance(k)] + (S.G.dest[k.d] === k.id ? '📥' : '') : '') + '<small>' + (t && k.rep.n ? OC.TASK_I[t.k] + ' ' + (o.l === 0 ? PN(t.p) + ' — ' + t.why + (k.rep.en ? ' · ~' + k.rep.en + ' enemy' : '') : t.label) : 'Rebuilding') + '</small>' + hpBar(k.rep.pct) + '</div><span>' + ST[k.rep.st][0] + '</span>›</div>'; }).join('');
      if (o.l > 0 && r.n) h += '<div class="row"><button data-j="' + S.where(o) + ',' + o.d + ',' + o.id + '">🔍 Go to ' + o.n + '</button></div>';
      if (o.plan && o.plan.alts.length && r.n) h += '<div class="sec">⚖️ Plan chosen</div>' + o.plan.alts.map((a, i) => '<div class="alt ' + (i ? '' : 'w') + '"><span>' + (i ? '' : '✓ ') + a.split.filter(q => q.n).map(q => q.n + '× ' + OC.TASK_I[q.k] + ' ' + q.label).join(' · ') + '</span><b>' + Math.round(a.score * 100) + '</b></div>').join('');
      if (o.log && o.log.length) h += '<div class="sec">Recent</div>' + o.log.slice().reverse().slice(0, 4).map(e => '<div class="alt"><span>' + e.icon + ' ' + e.text + '</span><span>' + clock(e.t) + '</span></div>').join('');
    }
    if (h !== panelHTML) {
      panelHTML = h;
      const box = $('panel'), tmp = document.createElement('div'); tmp.innerHTML = h;
      const cur = [...box.children], nxt = [...tmp.children];
      const key = e => e.tagName + '|' + (e.dataset.o || '') + '|' + (e.dataset.a || '') + '|' + (e.className || '');
      if (cur.length === nxt.length && cur.length && cur.every((c, i) => key(c) === key(nxt[i]))) {
        cur.forEach((c, i) => { if (c.id && !nxt[i].id) nxt[i].id = c.id; if (c.innerHTML !== nxt[i].innerHTML) c.innerHTML = nxt[i].innerHTML; });
      } else box.innerHTML = h;
    }
  }
  function node(o) {
    const r = o.rep; if (!r || (o.l === 2 && !r.n)) return ''; const t = o.tasks[0];
    const pu = (S.G.pulses || []).filter(q => (q.a === o.id || q.b === o.id) && S.G.t - q.t < 6).pop();
    return '<div class="tb"><div class="tn' + (pu ? (pu.k === 'up' ? ' pup' : ' pdn') : '') + '" data-o="' + o.id + '">' + (pu ? (pu.k === 'up' ? '⬆ ' : '⬇ ') : '') + (o.l ? '' : domI(o.d) + ' ') + '<b>' + S.title(o) + '</b> ' + ST[r.st][0] + (o.l < 2 ? ['🐢', '⚖️', '🔥'][S.stance(o)] : '') + ' <span class="b">' + r.n + '</span>' + (t && o.l ? ' <small>' + OC.TASK_I[t.k] + ' ' + (o.l === 1 ? PN(t.p) : t.label) + '</small>' : '') + '</div>' + (o.l < 2 ? S.kids(o).map(node).join('') : '') + '</div>';
  }
  const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  $('panel').onclick = e => {
    const el = e.target.closest('[data-a],[data-tab],[data-o],[data-j],[data-r],[data-u],[data-p],[data-t]'); if (!el) return; hold = false; const a = el.dataset.a;
    if (a === 'x') return closePanel();
    if (el.dataset.tab) { UI.panel.tab = el.dataset.tab; panelHTML = ''; $('panel').scrollTop = 0; drawPanel(); return; }
    if (a === 'help') { S.G.hint = 0; UI.hintOff = false; try { localStorage.removeItem('orbit-hint-off'); } catch (e) {} closePanel(); refresh(); return; }
    if (a === 'tree' || a === 'tech' || a === 'log') return openPanel({ [a]: 1 });
    if (a === 'mute') { audio.setMuted(!audio.muted); audio.unlock(); }
    if (a === 'qm') S.G.qm = S.G.qm ? 0 : 1;
    if (a === 'auto') S.G.auto[0] = !S.G.auto[0];
    if (a === 'quit') { UI.save(); UI.run = false; closeAll(); $('hud').hidden = true; $('start').hidden = false; $('bCont').hidden = !hasSave(); return; }
    if (el.dataset.u && S.research(0, el.dataset.u)) { audio.alarm(); toast('🔬 Upgrade complete'); }
    if (el.dataset.p) S.setStance(S.off(UI.panel.o), +el.dataset.p);
    if (el.dataset.t) { S.cancel(+el.dataset.t); toast('✕ Order cancelled'); panelHTML = ''; }
    if (a === 'dest') { const o = S.off(UI.panel.o), on = S.G.dest[o.d] === o.id; S.setDest(o.d, on ? 0 : o.id); toast(on ? '🧠 New units go where needed' : '📥 New units join ' + S.title(o)); }
    if (a === 'promote') { const r = S.promote(UI.panel.o); if (r) { toast(r); audio.alarm(); } }
    if (a === 'merge') { UI.panel.merge = UI.panel.merge ? 0 : 1; }
    if (el.dataset.m) { const r = S.merge(UI.panel.o, +el.dataset.m); if (r) { toast(r); audio.alarm(); } UI.panel.merge = 0; }
    if (el.dataset.o) return openPanel({ o: +el.dataset.o });
    if (el.dataset.r) {
      const q = S.off(UI.panel.o).rep.req[+el.dataset.r];
      if (q) toast(S.grant(q));
      S.rollupAll();
    }
    if (el.dataset.j) { const [p, d, id] = el.dataset.j.split(','); if (+p < 0) return; jump(+p, d); if (id) { const o = S.off(+id); V.selO = o.id; if (d === 'g') { const us = S.leaves(o).filter(l => l.p === +p && !l.tr).flatMap(S.unitsOf); if (us.length) { const c = S.center(us); V.go(+p, 'c', c.x, c.y); } } } return; }
    drawPanel(); refresh();
  };

  const HINTS = [['🎖️ Tap your officer, then tap an enemy to attack', () => V.layer() !== 'gal'], ['🎖️ Tap a Grand officer to hear his report', () => UI.panel && UI.panel.o], ['🛡️ Tap a spot for Hide, Ambush or Hold', () => S.G.tasks.some(t => !t.s)], ['🏗️ Go home 👑 and build something', () => S.G.stats.built[0] > (UI.b0 || 0)]];
  $('hint').addEventListener('click', e => { if (e.target.closest('.hx')) { UI.hintOff = true; try { localStorage.setItem('orbit-hint-off', '1'); } catch (x) {} $('hint').hidden = true; e.stopPropagation(); } }, true);
  try { UI.hintOff = !!localStorage.getItem('orbit-hint-off'); } catch (e) {}
  $('hint').onclick = e => { if (e.target.closest('.hx')) return; const i = S.G.hint || 0; if (i === 0) { closeAll(); V.home(); startTour('attack'); } else if (i === 1) openPanel({ o: S.master(0, 'g').id }); else if (i === 3) { closeAll(); V.go(0, 'g'); startTour('build'); } else S.G.hint = i + 1; };
  function hints() {
    const G = S.G; let i = G.hint || 0;
    if (i === 3 && UI.b0 == null) UI.b0 = G.stats.built[0];
    if (HINTS[i] && HINTS[i][1]()) { G.hint = ++i; UI.b0 = G.stats.built[0]; }
    const show = !!HINTS[i] && !UI.hintOff && !UI.panel && !UI.tool && $('pop').hidden && G.t < 600;
    $('hint').hidden = !show; if (show && $('hint').dataset.i !== String(i)) { $('hint').dataset.i = i; $('hint').innerHTML = '<span class="ht">' + HINTS[i][0] + '</span><span class="hx" title="Dismiss">✕</span>'; }
  }

  // ---------- situation overview ----------
  let sitKey = '', sitMin = false;
  try { sitMin = !!localStorage.getItem('orbit-sit-min'); } catch (e) {}
  function situation() {
    const G = S.G, items = [];
    for (const d of ['g', 's']) {
      const m = S.master(0, d); if (!m.rep) continue;
      for (const p in m.rep.fronts) {
        const f = m.rep.fronts[p], pl = G.planets[f.p];
        if (f.threat > 0.5 && !f.unk) {
          const losing = f.threat > f.str * 1.15;
          if (pl.own === 0) items.push({ pr: losing ? 10 : 5, t: (losing ? '🔴 Losing at ' : '🛡️ Defending ') + PN(f.p), p: f.p, d, a: [['reinforce', '📥', 'Reinforce'], ['look', '🔍', 'Look']] });
          else items.push({ pr: 4, t: '🔵 Attacking ' + PN(f.p), p: f.p, d, a: [['reinforce', '📥', 'Reinforce'], ['look', '🔍', 'Look']] });
        }
      }
    }
    const cut = G.planets.map((pl, i) => i).filter(i => G.planets[i].own === 0 && !S.supplied(0, i));
    if (cut.length) items.push({ pr: 6, t: '⚠️ ' + PN(cut[0]) + ' cut off', p: cut[0], d: 'g', a: [['look', '🔍', 'Look']] });
    if (G.cr[0] >= 250) items.push({ pr: 3, t: '💰 ' + Math.floor(G.cr[0]) + ' credits to spend', p: 0, d: 'g', a: [['build', '🏗️', 'Build'], ['tech', '🔬', 'Upgrade']] });
    const mv = (G.moves || []).filter(m => { const o = S.off(m.o); return o && S.where(o) !== m.to; }).slice(-1)[0];
    if (mv) items.push({ pr: 2, t: '📤 ' + S.off(mv.o).n + ': ' + PN(mv.from) + ' → ' + PN(mv.to), p: mv.to, d: mv.d, a: [['look', '🔍', 'Look']] });
    items.sort((a, b) => b.pr - a.pr);
    const top = items.slice(0, 3);
    if (!top.length) top.push({ pr: 0, t: '😌 All quiet', p: -1, d: 'g', a: [] });
    // what can I do?
    const opts = '<div class="sitrow can"><span class="st">❓ What can I do?</span><span class="sa"><button data-sa="attack">⚔️ Attack</button><button data-sa="send">📤 Send</button><button data-sa="build2">🏗️ Build</button><button data-sa="stats">📊 Stats</button></span></div>';
    const h = top.map(it => '<div class="sitrow" data-p="' + it.p + '" data-d="' + it.d + '"><span class="st">' + it.t + '</span><span class="go">🔍</span></div>').join('');
    const key = h + sitMin;
    if (key !== sitKey) { sitKey = key; $('sitB').innerHTML = h; }
    $('sit').classList.toggle('min', sitMin);
    $('sitH').querySelector('i').textContent = sitMin ? '▸' : '▾';
    const hs = sitMin ? ' ' + top[0].t : ''; if ($('sitH').querySelector('span').textContent !== 'Now' + hs) $('sitH').querySelector('span').textContent = 'Now' + hs;
  }
  if (window.innerWidth < 700 && !localStorage.getItem('orbit-sit-set')) sitMin = true;
  $('sitH').onclick = () => { sitMin = !sitMin; try { localStorage.setItem('orbit-sit-set', '1'); } catch (e) {} try { localStorage.setItem('orbit-sit-min', sitMin ? '1' : ''); } catch (e) {} sitKey = ''; situation(); };
  $('sitB').onclick = e => { const r = e.target.closest('.sitrow'); if (!r) return; const p = +r.dataset.p; if (p >= 0) { closePop(); closePanel(); jump(p, r.dataset.d); } };
  // ---------- guided help: highlight the real target step by step ----------
  const TOURS = {
    attack: [['own', '🎖️ Tap your officer’s planet to select them', () => !!UI.force], ['gal', '⚔️ Now tap the glowing enemy planet', () => S.G.tasks.some(t => t.s === 0 && t.at >= tour.t0)], ['done', '✅ Order sent', () => S.G.tasks.some(t => t.s === 0 && t.at >= tour.t0)]],
    send: [['gal', '🪐 Tap your glowing planet', () => V.layer() === 'gal'], ['sendfrom', '📤 Tap Send from…', () => !$('pop').hidden], ['src', '🎖️ Pick who goes, then where', () => !!$('pop').querySelector('[data-send]')]],
    build: [['bar', '🏗️ Tap a building below', () => !!UI.tool], ['ok', '✓ Tap Build', () => false]],
  };
  let tour = null;
  function startTour(k) { tour = { k, i: 0, t0: S.G.t }; UI.hintOff = true; $('hint').hidden = true; tourStep(); }
  function tourTarget() {
    if (!tour) return null; const st = TOURS[tour.k][tour.i]; if (!st) return null;
    if (st[0] === 'own') { const p = OC.PLANETS.map((_, i) => i).find(i => G_own(i) === 0 && S.kids(S.master(0, 'g')).some(k => S.strength(k) > 0 && S.where(k) === i)) ?? 0; const [x, y] = V.toS(OC.pos[p].x, OC.pos[p].y); return { x, y, r: 40, text: st[1] }; }
    if (st[0] === 'gal') { const p = tour.k === 'send' ? 0 : (OC.PLANETS.map((_, i) => i).find(i => G_own(i) !== 0 && OC.ADJ[i].some(n => G_own(n) === 0)) ?? 3); const [x, y] = V.toS(OC.pos[p].x, OC.pos[p].y); return { x, y, r: 40, text: st[1] }; }
    const sel = st[0] === 'pop' ? '#pop [data-k=attack]' : st[0] === 'sendfrom' ? '#pop [data-k=sendfrom]' : st[0] === 'src' ? '#pop .srcl button' : st[0] === 'bar' ? '#bar [data-b=mine]' : '#place .ok';
    const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: Math.max(b.width, b.height) / 2 + 8, text: st[1] };
  }
  const G_own = i => S.G.planets[i].own;
  function tourStep() {
    const box = $('tour'); if (!tour) { box.hidden = true; document.querySelectorAll('.glow').forEach(e => e.classList.remove('glow')); return; }
    const steps = TOURS[tour.k];
    while (tour.i < steps.length - 1 && steps[tour.i + 1][2]()) tour.i++;
    if (steps[tour.i][0] === 'done' || (tour.k === 'build' && !UI.tool && tour.i > 0) || (tour.i > 0 && $('pop').hidden && tour.k !== 'build' && V.layer() === 'gal' && tour.i >= steps.length - 1)) { tour = null; box.hidden = true; return; }
    const t = tourTarget(); if (!t) { box.hidden = true; return; }
    box.hidden = false; box.style.left = t.x + 'px'; box.style.top = t.y + 'px'; box.style.width = box.style.height = t.r * 2 + 'px';
    box.querySelector('span').textContent = t.text;
    box.querySelector('span').style.top = t.y > V.H / 2 ? '-34px' : (t.r * 2 + 6) + 'px';
  }
  UI.tourStep = tourStep;
  $('tour').querySelector('.tx').onclick = () => { tour = null; $('tour').hidden = true; };
  function situationRefresh() { situation(); tourStep(); }
  // ---------- HUD ----------
  let mHTML = '';
  function refresh() {
    const G = S.G; if (!UI.run) return;
    $('cred').innerHTML = '<b>💰 ' + Math.floor(G.cr[0]) + '</b><small class="inc">Credits +' + Math.round(G.inc[0]) + '/s</small>';
    const n = s => G.planets.filter(p => p.own === s).length;
    $('own').innerHTML = '<b>🪐 <span class="b">' + n(0) + '</span><span style="color:#889">·</span><span class="r">' + n(1) + '</span></b><small>Planets</small>';
    $('sup').innerHTML = '<b>📦 ' + Math.round(S.used(0)) + '/' + S.cap(0) + '</b><small>Supply</small>';
    $('bPause').textContent = UI.paused ? '▶' : '⏸'; $('bPause').classList.toggle('on', UI.paused);
    paceUI();
    const nb = G.planets.filter((_, i) => (S.force(i, 'g', 0) > 0.5 && S.force(i, 'g', 1) > 0.5) || (S.force(i, 's', 0) > 0.5 && S.force(i, 's', 1) > 0.5)).length;
    if ($('bHot').dataset.n !== String(nb)) { $('bHot').dataset.n = nb; $('bHot').innerHTML = '🔥' + (nb ? '<b>' + nb + '</b>' : ''); }
    const L = V.layer(V.tg.z);
    $('bGal').classList.toggle('on', L === 'gal'); $('bOrb').classList.toggle('on', L === 's'); $('bGnd').classList.toggle('on', L === 'g');
    if (UI.tool && (L !== B[UI.tool].dom) && !V.fly) setTool(null);
    $('bBuild').hidden = L === 'gal'; $('bBuild').classList.toggle('on', !!UI.buildOpen || !!UI.tool);
    const kn = L === 'gal' ? null : S.known(0, V.focus, L, 2), oc = kn && kn.live ? S.orbitCtl(V.focus) : -1;
    $('where').textContent = L === 'gal' ? '' : OC.bio(V.focus).i + ' ' + PN(V.focus) + ' · ' + (L === 'g' ? 'Ground' : 'Orbit') + (!kn.live ? ' · ' + S.intelText(kn) : oc === 0 ? ' · 🔵 orbit' : oc === 1 ? ' · 🔴 orbit' : '');
    let h = '';
    for (const d of ['g', 's']) {
      const o = S.master(0, d), r = o.rep; if (!r) continue;
      const F = Object.values(r.fronts).filter(f => f.threat > 0.3).length;
      h += '<div class="mcard ' + (r.req.some(q => q.i === '🆘') ? 'alert' : '') + '" data-o="' + o.id + '"><div class="t">' + domI(d) + ' ' + S.title(o) + '</div><div class="s"><span>' + ST[r.st][0] + '</span><span class="b">■' + r.n + '</span><span>🔥' + F + '</span>' + (r.en ? '<span class="r">~' + r.en + '</span>' : '') + (r.req.length ? '<span>❗' + r.req.length + '</span>' : '') + '</div><div class="sr">' + sitrepShort(o) + '</div>' + hpBar(r.pct) + '</div>';
    }
    if (h !== mHTML) {
      mHTML = h;
      const box = $('masters'), tmp = document.createElement('div'); tmp.innerHTML = h;
      const cur = [...box.children], nxt = [...tmp.children];
      // patch in place so a card is not detached between pointer down and click
      if (cur.length === nxt.length && cur.every((c, i) => c.dataset.o === nxt[i].dataset.o)) {
        cur.forEach((c, i) => { if (c.className !== nxt[i].className) c.className = nxt[i].className; if (c.innerHTML !== nxt[i].innerHTML) c.innerHTML = nxt[i].innerHTML; });
      } else box.innerHTML = h;
    }
    drawBar(); drawCards(); hints(); situationRefresh();
  }
  UI.refresh = refresh;
  $('masters').onclick = e => { const c = e.target.closest('[data-o]'); if (!c) return; if (UI.force === +c.dataset.o) { setForce(0); openPanel({ o: +c.dataset.o }); } else { closePanel(); setForce(+c.dataset.o); toast('🎖️ ' + S.title(S.off(+c.dataset.o)) + ' selected · tap a planet'); } };
  let cardKey = '';

  // sources that can send forces of branch d to planet to: generals (l===1) with strength, not already there
  function sources(d, to) {
    return S.kids(S.master(0, d)).filter(g => S.strength(g) > 0.5 && !g.tr).map(g => { const p = S.where(g); return { g, p, str: Math.round(S.strength(g)), hops: OC.hops[p][to], eta: Math.round(OC.hops[p][to] * (d === 's' ? 14 : 18) + 3) }; }).filter(q => q.p !== to).sort((a, b) => a.hops - b.hops || b.str - a.str);
  }
  function suggestSource(d, to) { const L = sources(d, to); return L.find(q => S.G.planets[q.p].own === 0 && !(S.force(q.p, d, 1) > 0.5)) || L[0] || null; }
  function sendForce(gid, to, d) {
    const g = S.off(gid); if (!g) return '';
    const from = S.where(g), k = S.G.planets[to].own === 0 ? 'defend' : 'attack';
    S.order(0, { d, k, p: to, prio: 2, who: gid, why: 'Reinforce ' + PN(to) });
    (S.G.moves = S.G.moves || []).push({ o: gid, from, to, d, t: S.G.t });
    audio.pew();
    return '✅ ' + domI(d) + ' ' + S.title(g) + ' (' + Math.round(S.strength(g)) + '): ' + PN(from) + ' → ' + PN(to);
  }
  function srcList(d, to, sug) {
    const L = sources(d, to);
    if (!L.length) return '<p>No ' + (d === 'g' ? 'troops' : 'ships') + ' free to send.</p>';
    return '<div class="srcl">' + L.map(q => '<button data-send="' + q.g.id + '" data-to="' + to + '" data-d="' + d + '" class="' + (sug && sug.g.id === q.g.id ? 'sug' : '') + '"><span>' + S.trait(q.g).i + ' ' + S.title(q.g) + (sug && sug.g.id === q.g.id ? ' ⭐ suggested' : '') + '</span><small>📍 ' + PN(q.p) + ' · ' + domI(d) + ' ' + q.str + ' · ⏱ ~' + q.eta + 's</small></button>').join('') + '</div>';
  }
  // picker sheet: mode 'from' = send forces FROM planet p to somewhere; 'to' = bring forces TO planet p from somewhere
  function sendPop(mode, p, d, src) {
    d = d || 'g'; closePanel();
    let h = '<h3>' + (mode === 'from' ? '📤 Send from ' + PN(p) : '📥 Send to ' + PN(p)) + '<i class="sp"></i><button class="x" data-k="x">✕</button></h3>';
    h += '<div class="row chips"><button data-sd="g" class="' + (d === 'g' ? 'on' : '') + '">🪖 Troops</button><button data-sd="s" class="' + (d === 's' ? 'on' : '') + '">🚀 Ships</button></div>';
    if (mode === 'from') {
      const here = S.kids(S.master(0, d)).filter(g => S.strength(g) > 0.5 && S.where(g) === p);
      if (!here.length) h += '<p>No ' + (d === 'g' ? 'troops' : 'ships') + ' of yours at ' + PN(p) + '.</p>';
      else if (src == null) h += '<div class="by">Who goes?</div><div class="srcl">' + here.map(g => '<button data-src="' + g.id + '"><span>' + S.trait(g).i + ' ' + S.title(g) + '</span><small>' + domI(d) + ' ' + Math.round(S.strength(g)) + '</small></button>').join('') + '</div>';
      else {
        const g = S.off(src);
        h += '<div class="by">🎖️ ' + S.title(g) + ' (' + domI(d) + ' ' + Math.round(S.strength(g)) + ') → where?</div><div class="srcl">' + OC.PLANETS.map((P, i) => i).filter(i => i !== p).sort((a, b) => OC.hops[p][a] - OC.hops[p][b]).map(i => { const o = S.G.planets[i].own; return '<button data-send="' + src + '" data-to="' + i + '" data-d="' + d + '"><span>' + (o === 0 ? '🔵 ' : o === 1 ? '🔴 ' : '⚪ ') + PN(i) + (o === 0 ? ' · Defend' : ' · Attack') + '</span><small>⏱ ~' + Math.round(OC.hops[p][i] * (d === 's' ? 14 : 18) + 3) + 's · 🔵 ' + Math.round(S.force(i, d, 0)) + '</small></button>'; }).join('') + '</div>';
      }
    } else {
      const sug = suggestSource(d, p);
      h += '<div class="by">Pick who comes to ' + PN(p) + ':</div>' + srcList(d, p, sug);
    }
    showPop(h);
    V.mark = { to: mode === 'to' ? p : -1, from: mode === 'from' ? p : -1 };
    $('pop').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.k === 'x') { V.mark = null; return closePop(); }
      if (b.dataset.sd) return sendPop(mode, p, b.dataset.sd, null);
      if (b.dataset.src) return sendPop(mode, p, d, +b.dataset.src);
      if (b.dataset.send) { const msg = sendForce(+b.dataset.send, +b.dataset.to, b.dataset.d); toast(msg); V.mark = null; closePop(); refresh(); }
    };
  }
  UI.sendPop = sendPop;
  function drawCards() {
    const cs = S.cards().slice(0, V.W < 700 ? 1 : 2), key = cs.map(c => c.id + ':' + (UI.cardPick === c.id ? 1 : 0)).join();
    if (key === cardKey) return; cardKey = key;
    $('cards').innerHTML = cs.map(c => {
      const o = S.off(c.o);
      if (c.i === '➕' || c.i === '🆘') {
        const sug = suggestSource(c.d, c.p);
        const line = sug ? '➕' + sug.str + ' ' + (c.d === 'g' ? 'troops' : 'ships') + ': ' + PN(sug.p) + ' → ' + PN(c.p) : (c.d === 'g' ? '🪖' : '🚀') + ' Need help at ' + PN(c.p);
        let h = '<div class="rc col" data-c="' + c.id + '"><div class="rq" data-j="1">' + face(o, 36) + '<div><b>' + c.who + '</b> ' + c.i + '<div class="rl">' + line + '</div></div></div>';
        if (UI.cardPick === c.id) h += '<div class="by">Send from:</div>' + srcList(c.d, c.p, sug) + '<div class="row"><button data-y="0">✖️ Cancel</button></div>';
        else h += '<div class="row"><button data-y="1" class="yes" ' + (sug ? '' : 'disabled') + '>👍 Send' + (sug ? ' ' + sug.g.n : '') + '</button><button data-pick="1">📍 Other…</button><button data-y="0">✖️</button></div>';
        return h + '</div>';
      }
      return '<div class="rc" data-c="' + c.id + '"><div class="rq" data-j="1">' + face(o, 36) + '<div><b>' + c.who + '</b><div>' + c.i + ' ' + c.text + '</div></div></div><button data-y="1" class="yes">👍 Send</button><button data-y="0">✖️</button></div>';
    }).join('');
    const c0 = cs.find(c => c.i === '➕' || c.i === '🆘');
    if (c0) { const sug = suggestSource(c0.d, c0.p); V.mark = { to: c0.p, from: sug ? sug.p : -1 }; } else if (!UI.pickSend) V.mark = null;
  }
  $('cards').onclick = e => {
    const el = e.target.closest('[data-c]'); if (!el) return; const c = S.cards().find(c => c.id === +el.dataset.c); if (!c) return;
    const b = e.target.closest('button');
    if (!b) return jump(c.p, c.d);
    if (b.dataset.send) { toast(sendForce(+b.dataset.send, +b.dataset.to, b.dataset.d)); S.answer(c.id, false); S.G.cards = S.G.cards.filter(x => x.id !== c.id); UI.cardPick = 0; cardKey = ''; refresh(); return; }
    if (b.dataset.pick) { UI.cardPick = c.id; cardKey = ''; drawCards(); return; }
    if ((c.i === '➕' || c.i === '🆘') && b.dataset.y === '1') { const sug = suggestSource(c.d, c.p); if (sug) toast(sendForce(sug.g.id, c.p, c.d)); S.G.cards = S.G.cards.filter(x => x.id !== c.id); cardKey = ''; refresh(); return; }
    if (b.dataset.y === '0') UI.cardPick = 0;
    const r = S.answer(c.id, b.dataset.y === '1'); if (r) { toast(r); audio.pew(); }
    cardKey = ''; refresh();
  };
  const fq = [];
  function flashNext() {
    const el = $('flash'); if (!fq.length) { el.hidden = true; return; }
    const f = fq.shift();
    el.className = f.k;
    el.innerHTML = (f.was ? '<div class="was">' + face(f.was, 48) + '<small>⚰️ ' + f.was.n + '</small></div><span>➜</span>' : '<span>🏅</span>') + '<div>' + face(f.now, 56) + '<b>' + f.now.n + '</b><small>' + f.text + '</small></div>';
    el.onclick = () => { el.hidden = true; closePanel(); setForce(forceOf(S.off(f.o)).id); };
    el.hidden = false; clearTimeout(flashNext.h); flashNext.h = setTimeout(flashNext, 3200);
  }
  let lastFeed = 0;
  function feed(e) {
    if (e.built) { toast(B[e.built.t].icon + ' ' + B[e.built.t].name + ' ready'); return; }
    if (e.flash) { if (fq.length < 2) fq.push(e.flash); if ($('flash').hidden) flashNext(); return; }
    const f = $('feed');
    if (e.merge) { const el = f.querySelector('[data-e="' + e.merge.id + '"] em'); if (el) el.textContent = ' ×' + e.merge.n; return; }
    const now = performance.now();
    if (e.imp < 2 && now - lastFeed < (e.imp ? 3500 : 7000)) return; // keep the feed calm at high speed
    lastFeed = now;
    const el = document.createElement('div'); el.dataset.e = e.id;
    el.className = 'fe' + (e.imp ? ' imp' : ''); el.innerHTML = e.icon + ' <b>' + e.who + ':</b> ' + e.text + '<em></em>';
    el.onclick = () => e.p >= 0 && jump(e.p, e.d);
    f.prepend(el); const max = V.W < 700 ? (S.cards().length ? 1 : 2) : 4; while (f.children.length > max) f.lastChild.remove();
    setTimeout(() => { el.style.opacity = 0; setTimeout(() => el.remove(), 600); }, e.imp ? 10000 : 7000);
    if (e.imp > 1) audio.alarm();
  }

  // ---------- loop ----------
  V.init(cv); S.create();
  window.addEventListener('resize', () => { V.resize(); barKey = ''; });
  let slowF = 0, last = performance.now(), acc = 0, tick = 0, saveT = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    V.paused = UI.paused;
    if (UI.run) {
      if (!UI.paused) { acc += dt * S.G.speed; let n = 0; while (acc >= 0.1 && n++ < 8) { for (const u of S.G.units) { u.px = u.x; u.py = u.y; } S.step(0.1); acc -= 0.1; } if (n >= 8) acc = 0; }
      V.alpha = UI.paused ? 1 : Math.min(1, acc / 0.1);
      while (S.events.length) feed(S.events.shift());
      tick -= dt; if (tick <= 0) { tick = 0.4; refresh(); drawPanel(); }
      saveT += dt; if (saveT > 8) { saveT = 0; UI.save(); }
      if (S.G.over >= 0) { UI.run = false; localStorage.removeItem(KEY); closeAll(); const w = S.G.over === 0; $('endI').textContent = w ? '🏆' : '💥'; $('endT').textContent = w ? 'Victory' : 'Defeat'; $('endS').textContent = '⏱ ' + clock(S.G.t) + '   💥 ' + S.G.stats.kills[0] + '   💀 ' + S.G.stats.kills[1]; $('end').hidden = false; }
    } else if (!$('start').hidden) { S.step(0.05); S.events.length = 0; if (S.G.over >= 0) { S.create(); V.reset(); } }
    V.draw(dt);
    // drop resolution on slow devices
    if (UI.run && !V.lowQ) { slowF = dt > 0.04 ? slowF + 1 : Math.max(0, slowF - 0.5); if (slowF > 90) { V.lowQ = 1; V.maxDpr = 1; V.resize(); } }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})(window.OC);
