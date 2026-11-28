
const G = {
  B: null, t: 0, gold: 0, lives: 20, maxLives: 20, wave: 0, slain: 0, level: 0, run: 1,
  towers: [], mons: [], men: [], arrows: [], shells: [], stuck: [], hbars: [], phase: 'play', elementCombos: 0, elementDamage: 0, ashFields: [],
};
const TOWER = {
  archer: { name: 'Archer tower', short: 'Archers', icon: 'archer', cost: [70, 90, 140], range: [6.2, 6.8, 7.4], dmg: [9, 11, 14], rate: [.85, .78, .7], n: [1, 2, 3], air: true, ground: true, light: [80, 105, 140], desc: ['Fast flaming arrows.', 'Can hit flyers.'] },
  bombard: { name: 'Bombard', short: 'Bombard', icon: 'bombard', cost: [120, 130, 190], range: [7.4, 8.0, 8.6], minRange: 2.3, dmg: [36, 60, 98], splash: [1.55, 1.8, 2.1], rate: [2.9, 2.7, 2.5], air: false, ground: true, light: [50, 62, 80], desc: ['Slow shells that burst.', 'Ground targets only.'] },
  spire: { name: 'Storm spire', short: 'Spire', icon: 'spire', cost: [110, 120, 180], range: [5.5, 6.0, 6.5], dmg: [17, 25, 35], jumps: [3, 4, 6], rate: [2.3, 2.1, 1.9], slow: [.36, .42, .48], slowT: [1.3, 1.5, 1.7], air: true, ground: true, light: [16, 20, 26], desc: ['Chain lightning that slows.', 'Can hit flyers.'] },
  guard: { name: 'Guard post', short: 'Guards', icon: 'guard', cost: [80, 90, 150], range: [3.4, 3.7, 4.0], n: [2, 3, 3], hp: [62, 90, 135], dmg: [7, 10, 15], rate: [7, 6, 5], air: false, ground: true, light: [55, 70, 90], desc: ['Footmen who block', 'and duel on the road.'] },
  snare: { name: 'Briar Lodge', short: 'Briar', icon: 'snare', cost: [90, 100, 145], range: [5.1, 5.5, 5.9], dmg: [7, 10, 14], splash: [2.05, 2.4, 2.75], root: [.85, 1.1, 1.35], rate: [3.15, 2.9, 2.65], air: false, ground: true, light: [20, 25, 32], desc: ['Roots a patch of ground.', 'Bosses break free sooner.'] },
  prism: { name: 'Prism Lance', short: 'Prism', icon: 'prism', cost: [125, 135, 180], range: [8, 8.8, 9.6], dmg: [30, 48, 73], pierce: [2, 3, 4], width: [.36, .40, .44], rate: [2.2, 2, 1.85], air: true, ground: true, light: [22, 29, 37], desc: ['Pierces foes in a line.', 'Can hit flyers.'] },
};
const TOWER_KINDS = ['archer', 'bombard', 'spire', 'guard', 'snare', 'prism'];

function blueprint(kind, lvl) {
  const pieces = [], mounts = {};
  function piece(id, draw) {
    const soup = new Soup();
    draw(soup);
    let y = Infinity;
    for (let i = 1; i < soup.P.length; i += 3) y = Math.min(y, soup.P[i]);
    for (let i = 1; i < soup.P.length; i += 3) soup.P[i] -= y;
    pieces.push({ id, y, soup });
  }
  const draw = { archer: archerBlueprint, bombard: bombardBlueprint, spire: spireBlueprint, guard: guardBlueprint, snare: snareBlueprint, prism: prismBlueprint }[kind];
  draw(piece, mounts, lvl);
  return { pieces, mounts };
}

function scaffoldGeo(w, h) {
  const S = new Soup(), c = mulC(COL.woodL, .9), c2 = COL.wood;
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.seg([a * w, 0, b * w], [a * w, h, b * w], .04, .035, c, { l: L_WOOD, n: 4 });
  for (let y = .9; y < h; y += 1.05) for (let k = 0; k < 4; k++) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]], [a, b] = q[k], [cc, d] = q[(k + 1) % 4]; S.seg([a * w, y, b * w], [cc * w, y, d * w], .03, .03, c2, { l: L_WOOD, n: 4 }); if (k & 1) S.seg([a * w, y - .9, b * w], [cc * w, y, d * w], .022, .022, c, { l: L_WOOD, n: 3 }); }
  S.box(w * 1.2, .05, .34, 0, Math.min(h - .2, 1.95), w + .12, c2, { l: L_WOOD }); S.box(.34, .05, w * 1.2, -w - .12, Math.min(h - .25, .95), 0, c, { l: L_WOOD });
  return S.build();
}

let TOWER_STUN = false;
function findTarget(x, z, range, air, ground, minRange = 0, focusSupport = false) {
  if (G.phase !== 'play' || TOWER_STUN) return null;
  let best = null, bp = -1, bestPriority = 0; const r2 = range * range, m2 = minRange * minRange;
  for (const m of G.mons) {
    if (m.dead || m.hp <= 0 || !m.vis) continue; if (m.fly ? !air : !ground) continue;
    const d = dist2(x, z, m.x, m.z); if (d > r2 || d < m2) continue;
    const priority = focusSupport ? (m.type === 'drummer' ? 2 : m.type === 'necro' ? 1 : 0) : 0;
    const sc = m.prog + (m.fly ? 2 : 0);
    if (priority > bestPriority || (priority === bestPriority && sc > bp)) { bestPriority = priority; bp = sc; best = m; }
  }
  return best;
}
function aimPoint(m, dt, out) {
  if (m.fly) { out.x = m.x + m.vx * dt; out.y = m.y; out.z = m.z + m.vz * dt; return out; }
  const B = G.B, adv = m.blocked ? 0 : m.spdNow * dt, s2 = Math.min(B.L - .1, m.s + adv);
  pathAt(B, s2, out); out.x += -out.tz * m.lat; out.z += out.tx * m.lat; out.y += m.hitH; return out;
}

const _tv = new THREE.Vector3(), _tq = new THREE.Quaternion(), _tm = new THREE.Matrix4(), _tz = new THREE.Vector3(0, 0, 1), _ts = new THREE.Vector3(1, 1, 1), _ap = { x: 0, y: 0, z: 0, tx: 0, tz: 0 };

class Tower {
  constructor(pad, kind, idx) {
    this.pad = pad; this.kind = kind; this.idx = idx; this.lvl = 0; this.def = TOWER[kind];
    this.x = pad.x; this.y = pad.y; this.z = pad.z; this.yaw = pad.face; this.cs = Math.cos(this.yaw); this.sn = Math.sin(this.yaw);
    this.spent = this.def.cost[0]; this.state = 'build'; this.bt = 0; this.cool = rr(.2, .8); this.kills = 0; this.dealt = 0; this.alive = true; this.recent = 0;
    this.element = ELEMENT_ORDER[(G.runeNext || 0) % ELEMENT_ORDER.length]; G.runeNext = (G.runeNext || 0) + 1;
    this.group = new THREE.Group(); this.group.position.set(this.x, this.y, this.z); this.group.rotation.y = this.yaw; R.scene.add(this.group);
    this.pieces = []; this.staticMesh = null; this.scaf = null; this.flame = null; this.flame2 = null; this.archers = []; this.men = []; this.respawn = 0;
    this.em = { x: this.x, y: this.y + 3, z: this.z, r: 1, g: .56, b: .26, I: 0, range: 13, on: 0, alive: true, seed: rnd() * 50, spot: ['archer', 'bombard', 'guard'].includes(kind), dx: this.sn, dz: this.cs, fl: 1, _spot: 0 };
    LT.emitters[idx] = this.em; pad.tower = this;
    this.gunYaw = 0; this.recoil = 0; this.charge = 0; this.spin = rnd() * 6; this.hover = 0; this.appear = 0;
    this.begin();
  }
  get range() { return this.def.range[this.lvl]; }
  w(l, out) { out.x = this.x + l[0] * this.cs + l[2] * this.sn; out.y = this.y + l[1]; out.z = this.z - l[0] * this.sn + l[2] * this.cs; return out; }
  begin() {
    const bp = blueprint(this.kind, this.lvl); this.mounts = bp.mounts; this.bt = 0; this.state = this.lvl ? 'upgrade' : 'build';
    this.clearModel(true);
    const n = bp.pieces.length, gap = Math.min(.2, 1.45 / n);
    bp.pieces.forEach((p, i) => {
      const mesh = new THREE.Mesh(p.soup.build(), MAT.world); mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false; mesh.position.y = p.y + 2.4;
      this.group.add(mesh); this.pieces.push({ mesh, y: p.y, t0: .32 + i * gap, landed: false, soup: p.soup });
    });
    this.tEnd = .32 + n * gap + .3;
    this.scaf = new THREE.Mesh(scaffoldGeo(1.25, Math.min(4.4, bp.mounts.top + .3)), MAT.world); this.scaf.castShadow = true; this.scaf.scale.set(1, .01, 1); this.group.add(this.scaf);
    fxDust(this.x, this.y + .1, this.z, 7, 1.0, { speed: 1.6 });
    sfx('hammer', this.x, this.z, .8, .3);
  }
  clearModel(keepLights) {
    for (const p of this.pieces) { this.group.remove(p.mesh); p.mesh.geometry.dispose(); } this.pieces.length = 0;
    for (const k of ['staticMesh', 'scaf', 'carriage', 'crystal']) if (this[k]) { this.group.remove(this[k]); this[k].traverse(o => { if (o.geometry) o.geometry.dispose(); }); this[k] = null; }
    this.barrel = null; this.core = null; this.shards = null; this.ringG = null;
    this.briarPatch = null; this.prismBeam = null;
    if (this.cmat) { this.cmat.dispose(); this.cmat = null; }
    removeFlame(this.flame); removeFlame(this.flame2); this.flame = this.flame2 = null; this.em.on = keepLights ? this.em.on * .4 : 0;
    this.archers.length = 0;
  }
  finish() {
    const M = new Soup(); for (const p of this.pieces) M.merge(p.soup, { p: [0, p.y, 0], ao: [0, 1.0, .72] });
    for (const p of this.pieces) { this.group.remove(p.mesh); p.mesh.geometry.dispose(); } this.pieces.length = 0;
    this.staticMesh = new THREE.Mesh(M.build(), MAT.world); this.staticMesh.castShadow = this.staticMesh.receiveShadow = true; this.group.add(this.staticMesh);
    if (this.scaf) { this.group.remove(this.scaf); this.scaf.geometry.dispose(); this.scaf = null; }
    const mt = this.mounts, lvl = this.lvl, d = this.def;
    if (mt.flame) { const p = this.w(mt.flame, {}); this.flame = addFlame({ x: p.x, y: p.y, z: p.z, size: mt.flameSize, on: 0, layers: mt.flameSize > .7 ? 2 : 1, glow: 1 }); this.em.x = p.x; this.em.y = p.y + .25; this.em.z = p.z; this.em.r = 1; this.em.g = .56; this.em.b = .26; }
    if (mt.flame2) { const p = this.w(mt.flame2, {}); this.flame2 = addFlame({ x: p.x, y: p.y, z: p.z, size: mt.flameSize, on: 0 }); }
    if (mt.lightAt) { const p = this.w(mt.lightAt, {}); this.em.x = p.x; this.em.y = p.y; this.em.z = p.z; [this.em.r, this.em.g, this.em.b] = mt.lightColor || [.45, .72, 1]; }
    this.em.I = d.light[lvl]; this.em.range = this.kind === 'archer' ? 12 : 10.5;
    if (this.kind === 'archer') mt.archers.forEach((a, i) => this.archers.push({ l: a, yaw: this.yaw, draw: 0, cool: .4 + i * .3, e: { scale: .82, ph: 0, mv: 0, atk: -1, bow: true, draw: 0, pitch: 0, tint: [1, .9, .7], x: 0, y: 0, z: 0, yaw: 0, flash: 0 } }));
    if (this.kind === 'bombard') this.makeGun();
    if (this.kind === 'spire') this.makeCrystal();
    if (this.kind === 'guard') { this.respawn = .2; }
    this.state = 'active'; this.appear = 0;
    fxDust(this.x, this.y + .2, this.z, 10, 1.3, { speed: 2.2 });
    sfx('buildDone', this.x, this.z, 1);
    if (this.flame) fxEmbers(this.flame.x, this.flame.y, this.flame.z, 10, .2);
  }
  makeGun() {
    const mt = this.mounts, L = mt.gunLen, r = mt.gunR, p = TOWER_PALETTE, S = new Soup();
    towerTurning(S, [[0, .47], [.06, .50], [.13, .47], [.20, .37], [.21, 0]], p.copper, L_METAL);
    for (const sign of [-1, 1]) {
      const x = sign * (r + .1);
      towerSpar(S, [[x, .12, -.46], [x, .30, -.24], [x, .42, -.04], [x, .32, .17], [x, .13, .39]],
        [.095, .12, .14, .12, .08], p.gunmetal, L_METAL);
      S.cyl(.16, .16, x, .4, 0, p.brass, { l: L_METAL, r: [0, 0, HPI], n: 14, smooth: true, rough: .30 });
    }
    this.carriage = new THREE.Mesh(S.build(), MAT.world);
    this.carriage.castShadow = this.carriage.receiveShadow = true;
    this.carriage.position.set(...mt.gun); this.group.add(this.carriage);
    const gun = new Soup(), forward = [HPI, 0, 0], muzzle = L - .2;
    const coat = this.lvl === 2 ? p.gunmetal : p.copper;
    towerTurning(gun, [[-.54, .02], [-.50, r * .53], [-.43, r * .87], [-.26, r * 1.07],
      [.03, r * 1.05], [L * .26, r * .87], [muzzle - .15, r * .76], [muzzle - .10, r * .94],
      [muzzle - .025, r], [muzzle, r * .88], [muzzle, r * .64], [muzzle - .22, r * .56]],
      coat, L_METAL, { r: forward, n: 22, rough: .33 });
    gun.cyl(r * .57, .018, 0, 0, muzzle - .22, COL.black, { r: forward, n: 18, rough: .86 });
    for (const [z, width] of [[-.28, 1.07], [-.07, 1.06], [L * .23, .90], [muzzle - .09, .95]])
      towerRim(gun, 0, 0, z, r * width, p.brass, .075, [0, 0, 0]);
    for (const sign of [-1, 1]) towerSpar(gun, [[sign * r * .57, r * .78, -.27],
      [sign * r * .74, r * .95, -.13], [sign * r * .71, r, .03], [sign * r * .55, r * .81, .14]],
      [.025, .034, .034, .025], p.brass, L_METAL, 5);
    this.barrel = new THREE.Mesh(gun.build(), MAT.world);
    this.barrel.castShadow = this.barrel.receiveShadow = true;
    this.barrel.position.set(0, .4, 0); this.barrel.rotation.x = -.42;
    this.carriage.add(this.barrel); this.gunYaw = this.yaw;
  }
  makeCrystal() {
    const mt = this.mounts, p = TOWER_PALETTE;
    const gem = (r, height) => {
      const S = new Soup(), n = 7, tip = [0, height, 0], base = [0, -height * .93, 0];
      for (let i = 0; i < n; i++) {
        const a = i * TAU / n, b = (i + 1) * TAU / n;
        const P = towerPolar(a, r, height * .17), Q = towerPolar(b, r, height * .17);
        const R = towerPolar(a + .16, r * .81, -height * .24), T = towerPolar(b + .16, r * .81, -height * .24);
        const c = .66 + .24 * Math.cos(a - .3), color = [c * .76, c, 1];
        S.tri(P, tip, Q, [c, c + .1, 1], L_PLAIN, .2);
        S.quad(R, P, Q, T, color, L_PLAIN, .2);
        S.tri(base, R, T, [c * .54, c * .7, .83], L_PLAIN, .2);
      }
      return S.build();
    };
    this.cmat = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.crystal = new THREE.Group(); this.crystal.position.set(...mt.crystal);
    this.core = new THREE.Mesh(gem(mt.crystalS, mt.crystalS * 1.8), this.cmat);
    this.core.castShadow = true; this.crystal.add(this.core);
    this.shards = [];
    for (let i = 0; i < mt.shards; i++) {
      const shard = new THREE.Mesh(gem(.074, .16), this.cmat);
      this.crystal.add(shard); this.shards.push(shard);
    }
    const bands = new Soup(), radius = .65 + .07 * this.lvl;
    towerRim(bands, 0, 0, 0, radius, p.brass, .06, [.7, .12, .28]);
    if (this.lvl > 0) towerRim(bands, 0, 0, 0, radius * .90, p.copper, .044, [2.05, -.31, .82]);
    this.ringG = new THREE.Mesh(bands.build(), MAT.world); this.ringG.castShadow = true;
    this.crystal.add(this.ringG); this.group.add(this.crystal);
  }
  upgrade() { if (this.lvl >= 2 || this.state !== 'active') return false; this.lvl++; this.spent += this.def.cost[this.lvl]; for (const m of this.men) m.lvlUp = true; this.begin(); return true; }
  sell() {
    this.alive = false; this.em.alive = false; this.em.on = 0; LT.emitters[this.idx] = null; this.pad.tower = null;
    for (let i = 0; i < 14; i++) { _tm.compose(_tv.set(this.x + rr(-.7, .7), this.y + rr(.3, 2.4), this.z + rr(-.7, .7)), _tq.set(rr(-1, 1), rr(-1, 1), rr(-1, 1), 1).normalize(), _ts.set(1, 1, 1)); addDebris(this.kind === 'archer' || this.kind === 'guard' ? KIT.plank : KIT.rubble, _tm, null, rr(-2, 2), rr(1, 4), rr(-2, 2), rr(3, 9), rr(2, 3.5)); }
    fxDust(this.x, this.y + .4, this.z, 16, 1.6, { speed: 2.6 }); sfx('sell', this.x, this.z, 1);
    for (const m of this.men) m.leave = true;
    this.clearModel(false); R.scene.remove(this.group);
  }
  update(dt) {
    const d = this.def, lvl = this.lvl; this.recent = Math.max(0, this.recent - dt * .25);
    if (this.state !== 'active') {
      this.bt += dt; const bt = this.bt;
      if (this.scaf) this.scaf.scale.y = bt < this.tEnd - .25 ? easeOutBack(bt / .3) : Math.max(.01, 1 - (bt - (this.tEnd - .25)) / .25);
      for (const p of this.pieces) {
        const u = (bt - p.t0) / .24;
        if (u < 0) continue; p.mesh.visible = true;
        if (u < 1) p.mesh.position.y = p.y + (1 - u * u) * 2.2;
        else { p.mesh.position.y = p.y; const sq = clamp((u - 1) / .5, 0, 1); p.mesh.scale.y = 1 - .1 * Math.sin(sq * PI) * (1 - sq);
          if (!p.landed) { p.landed = true; fxDust(this.x + rr(-.5, .5), this.y + p.y + .1, this.z + rr(-.5, .5), 3, .55, { speed: 1.2, a: .4 }); sfx('hammer', this.x, this.z, .7, rnd()); } }
      }
      this.em.on = damp(this.em.on, 0, 4, dt);
      if (bt >= this.tEnd) this.finish();
      return;
    }
    this.appear = Math.min(1, this.appear + dt * 2.2);
    TOWER_STUN = this.stun > 0;
    if (TOWER_STUN) { this.stun -= dt; const k = Math.min(1, this.stun * 2); FX.add.push(this.x, this.y + 1.7, this.z, 4.2, 5.6, 0, 0, .2, .5, 1.2, .3 * k, 2, 0, 0, 0); if (rnd() < dt * 5) { const a = rnd() * TAU, h = rr(.6, 3); fxBolt([this.x + Math.cos(a) * .8, this.y + h, this.z + Math.sin(a) * .8], [this.x + Math.cos(a + 1.2) * .8, this.y + h + rr(-.5, .5), this.z + Math.sin(a + 1.2) * .8], .12, [.5, .85, 1.5], .03); } if (rnd() < dt * 18) fxPart(this.x + rr(-.7, .7), this.y + rr(.4, 3.2), this.z + rr(-.7, .7), 0, rr(-.5, .1), 0, rr(.4, .9), rr(.05, .08), .6, 1.1, 2.0, { drag: .5 }); }
    this.em.on = damp(this.em.on, TOWER_STUN ? .12 : 1, TOWER_STUN ? 8 : 3, dt);
    if (this.flame) this.flame.on = this.em.on; if (this.flame2) this.flame2.on = this.em.on;
    this.cool -= dt;
    if (this.kind === 'archer') this.updArcher(dt, d, lvl);
    else if (this.kind === 'bombard') this.updBombard(dt, d, lvl);
    else if (this.kind === 'spire') this.updSpire(dt, d, lvl);
    else if (this.kind === 'snare') this.updSnare(dt, d, lvl);
    else if (this.kind === 'prism') this.updPrism(dt, d, lvl);
    else this.updGuard(dt, d, lvl);
    TOWER_STUN = false;
  }
  updArcher(dt, d, lvl) {
    const tgt = findTarget(this.x, this.z, d.range[lvl], true, true, 0, this.focusSupport);
    for (const a of this.archers) {
      const p = this.w(a.l, _ap), e = a.e; e.x = p.x; e.y = p.y - (1 - easeOut(this.appear)) * .5; e.z = p.z; e.scale = .82 * (.3 + .7 * this.appear);
      a.cool -= dt;
      if (tgt) {
        const T = clamp(Math.hypot(tgt.x - p.x, tgt.z - p.z) / 14, .22, .62), q = aimPoint(tgt, T, _ap2);
        a.yaw = angDamp(a.yaw, Math.atan2(q.x - p.x, q.z - p.z), 12, dt);
        e.pitch = clamp(Math.atan2(q.y - (p.y + 1), Math.hypot(q.x - p.x, q.z - p.z)) * .7 + .2, -.5, .6);
        a.draw = a.cool < .34 ? Math.min(1, a.draw + dt * 3.6) : Math.max(0, a.draw - dt * 6);
        if (a.cool <= 0 && a.draw > .95) {
          a.cool = d.rate[lvl] * rr(.9, 1.12); a.draw = 0;
          shootArrow(p.x + Math.sin(a.yaw) * .3, p.y + 1.0, p.z + Math.cos(a.yaw) * .3, tgt, d.dmg[lvl], this);
          sfx('bow', p.x, p.z, .6, rnd());
        }
      } else { a.draw = Math.max(0, a.draw - dt * 3); a.yaw = angDamp(a.yaw, this.yaw + Math.sin(G.t * .5 + a.l[0] * 3) * .5, 2, dt); e.pitch = damp(e.pitch, 0, 4, dt); if (a.cool < .3) a.cool = .3; }
      e.yaw = a.yaw; e.draw = a.draw;
      rigHuman(KIT.foot, SPEC.foot, e);
    }
  }
  updBombard(dt, d, lvl) {
    const tgt = findTarget(this.x, this.z, d.range[lvl], false, true, d.minRange, this.focusSupport);
    this.recoil = Math.max(0, this.recoil - dt * 1.6);
    let aligned = false;
    if (tgt) {
      const dist = Math.hypot(tgt.x - this.x, tgt.z - this.z), T = clamp(dist / 7.2, .75, 1.45), q = aimPoint(tgt, T, _ap2);
      const want = Math.atan2(q.x - this.x, q.z - this.z); this.gunYaw = angDamp(this.gunYaw, want, 5, dt); aligned = Math.abs(angDiff(this.gunYaw, want)) < .12;
      if (aligned && this.cool <= 0) {
        this.cool = d.rate[lvl] * rr(.95, 1.08); this.recoil = 1;
        this.carriage.rotation.y = this.gunYaw - this.yaw;
        this.carriage.updateWorldMatrix(true, true);
        const mz = _tv.set(0, 0, this.mounts.gunLen - .2).applyMatrix4(this.barrel.matrixWorld);
        const gy = G.B.heightAt(q.x, q.z);
        G.shells.push({ x0: mz.x, y0: mz.y, z0: mz.z, tx: q.x, ty: Math.max(gy, q.y - tgt.hitH) + .05, tz: q.z, t: 0, T, dmg: d.dmg[lvl], splash: d.splash[lvl], tower: this, x: mz.x, y: mz.y, z: mz.z, sm: 0, arc: 1.5 + dist * .2 });
        const dx = Math.sin(this.gunYaw), dz = Math.cos(this.gunYaw);
        lightFlash(mz.x, mz.y + .2, mz.z, 0xffc880, 420, .16, 15);
        fxMuzzle(mz.x, mz.y, mz.z, dx, dz, this);
        fxTimed(3, mz.x + dx * .35, mz.y + .12, mz.z + dz * .35, .83, .75, 3.5, 2.7, 1.8, .9, .2, { grow: .64 });
        for (let i = 0; i < 6; i++) fxSmoke(mz.x + dx * .3, mz.y + .1, mz.z + dz * .3, dx * rr(1, 3.4) + rr(-.5, .5), rr(.3, 1.2), dz * rr(1, 3.4) + rr(-.5, .5), rr(1.2, 2.4), rr(.35, .6), .9, .3, .29, .28, .5, { drag: 2.2, rise: .2 });
        fxSparks(mz.x + dx * .2, mz.y, mz.z + dz * .2, 8, 5, 3, 1.8, .6, { lo: 0, hi: .6 });
        sfx('cannon', this.x, this.z, 1, lvl / 2); FX.shake = Math.min(1, FX.shake + .12);
      }
    } else this.gunYaw = angDamp(this.gunYaw, this.yaw + Math.sin(G.t * .3 + this.idx) * .7, 1.2, dt);
    this.carriage.rotation.y = this.gunYaw - this.yaw;
    const k = this.recoil; this.barrel.position.z = -.3 * k * k; this.barrel.rotation.x = -.42 - .1 * k * k;
    if (this.cool > 0 && this.cool < 1.2 && rnd() < dt * 5) { this.carriage.updateMatrixWorld(true); const mz = _tv.set(0, 0, this.mounts.gunLen - .2).applyMatrix4(this.barrel.matrixWorld); fxSmoke(mz.x, mz.y, mz.z, rr(-.1, .1), rr(.3, .6), rr(-.1, .1), 1.2, .18, .35, .3, .3, .3, .22, { drag: 1 }); }
  }
  updSpire(dt, d, lvl) {
    const tgt = findTarget(this.x, this.z, d.range[lvl], true, true, 0, this.focusSupport);
    const was = this.charge;
    this.charge = tgt ? Math.min(1, this.charge + dt / d.rate[lvl]) : Math.max(0, this.charge - dt * .25);
    if (was < .68 && this.charge >= .68 && tgt) sfx('charge', this.x, this.z, .5);
    const c = this.charge, pulse = .85 + .15 * Math.sin(G.t * (6 + c * 20));
    this.spin += dt * (.8 + c * 5); this.core.rotation.y = this.spin; this.core.position.y = Math.sin(G.t * 1.6 + this.idx) * .05;
    this.shards.forEach((s, i) => { const a = this.spin * .7 + i * TAU / this.shards.length; s.position.set(Math.cos(a) * .58, Math.sin(a * 1.3) * .14 - .05, Math.sin(a) * .58); s.rotation.y = -a * 2; });
    this.ringG.rotation.y = -this.spin * .45;
    this.ringG.rotation.z = .17 * Math.sin(this.spin * .53) + c * .24;
    const k = (.9 + 4.5 * c * c) * pulse * this.appear; this.cmat.color.setRGB(.28 * k, .62 * k, 1.15 * k);
    this.em.I = (d.light[lvl] + 70 * c * c) * pulse;
    const cp = this.w(this.mounts.crystal, _ap);
    drawSpireCharge(cp, c, this);
    FX.add.push(cp.x, cp.y, cp.z, 1.5 + c, 1.5 + c, 0, 0, .25, .55, 1.0, (.1 + .22 * c) * pulse, 2, 0, 0, 0);
    if (c > .5 && rnd() < dt * 14 * c) { const a = rnd() * TAU; fxBolt([cp.x, cp.y, cp.z], [cp.x + Math.cos(a) * .7, cp.y + rr(-.5, .5), cp.z + Math.sin(a) * .7], .1, [.45, .7, 1.4], .035); }
    if (c >= 1 && tgt) {
      this.charge = 0; let from = [cp.x, cp.y, cp.z], cur = tgt, dmg = d.dmg[lvl]; const hit = [];
      for (let j = 0; j < d.jumps[lvl] && cur; j++) {
        hit.push(cur); const to = [cur.x, cur.y + cur.hitH, cur.z];
        fxBolt(from, to, .26 - j * .015, combatInk(this, COMBAT_ARC), .112 - j * .008);
        fxSparks(to[0], to[1], to[2], 5, 3.5, 1.2, 2, 4, { grav: 3, size: .06 }); fxTimed(2, to[0], to[1], to[2], 1.6, 1.6, .5, .9, 2, .7, .16);
        const cx = cur.x, cz = cur.z; slowMonster(cur, d.slow[lvl], d.slowT[lvl]); hitMonster(cur, dmg, 'bolt', 0, 0, this);
        dmg *= .86; from = to; let nb = null, nd = 3.0 * 3.0;
        for (const m of G.mons) { if (m.dead || m.hp <= 0 || !m.vis || hit.includes(m)) continue; const dd = dist2(cx, cz, m.x, m.z); if (dd < nd) { nd = dd; nb = m; } }
        cur = nb;
      }
      lightFlash(tgt.x, tgt.y + 1.2, tgt.z, 0x9fd0ff, 520, .22, 16); lightFlash(cp.x, cp.y, cp.z, 0x9fd0ff, 300, .18, 12);
      sfx('zap', this.x, this.z, 1, lvl / 2); FX.shake = Math.min(1, FX.shake + .08);
    }
  }
  updSnare(dt, d, lvl) {
    const tgt = this.cool <= 0 && findTarget(this.x, this.z, d.range[lvl], false, true, 0, this.focusSupport);
    if (tgt) {
      this.cool = d.rate[lvl];
      const x = tgt.x, z = tgt.z, y = G.B.heightAt(x, z) + .09, radius = d.splash[lvl], duration = d.root[lvl];
      this.briarPatch = { x, y, z, radius, age: 0, duration };
      fxTimed(8, x, y, z, radius * 2.25, radius * 2.25, .53, 2.1, .64, .9, duration, { ground: true });
      fxTimed(5, this.em.x, this.em.y, this.em.z, .9, .9, .8, 2.6, .63, .85, .22);
      sfx('arrowHit', x, z, .72, .3);
      // Fix the original group before collateral effects can create split enemies.
      const targets = G.mons.filter(m => !m.dead && m.hp > 0 && m.vis && !m.fly && dist2(x, z, m.x, m.z) <= (radius + m.rad) ** 2);
      for (const m of targets) {
        if (m.dead || m.hp <= 0 || (G.match && G.match.state !== 'combat')) continue;
        if (G.t >= (m.briarReadyAt || 0)) {
          slowMonster(m, 1, duration);
          m.briarReadyAt = G.t + duration + 1;
        }
        hitMonster(m, d.dmg[lvl], 'thorn', 0, 0, this);
      }
    }
    const patch = this.briarPatch;
    if (!patch) return;
    patch.age += dt;
    const u = patch.age / patch.duration;
    if (u >= 1) { this.briarPatch = null; return; }
    const lift = Math.min(1, u * 7, (1 - u) * 5);
    for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5 + this.yaw, r = patch.radius, x = patch.x, y = patch.y, z = patch.z;
      const bx = x + r * .8 * Math.cos(a + .23), bz = z + r * .8 * Math.sin(a + .23), by = y + .65 * lift;
      FX.segs.push(x + r * Math.cos(a), y, z + r * Math.sin(a), .085, bx, by, bz, .061, .40, 1.45, .36, lift);
      FX.segs.push(bx, by, bz, .061, x + r * .53 * Math.cos(a + .41), by + .16 * lift, z + r * .53 * Math.sin(a + .41), .008, .89, 2.3, .46, lift);
    }
  }
  updPrism(dt, d, lvl) {
    const range = d.range[lvl], tgt = this.cool <= 0 && findTarget(this.x, this.z, range, true, true, 0, this.focusSupport);
    if (tgt) {
      this.cool = d.rate[lvl];
      const x = this.em.x, y = this.em.y, z = this.em.z;
      const distance = Math.hypot(tgt.x - x, tgt.z - z) || .001;
      const dx = (tgt.x - x) / distance, dz = (tgt.z - z) / distance, slope = (tgt.y + tgt.hitH - y) / distance;
      const hits = [];
      for (const m of G.mons) {
        if (m.dead || m.hp <= 0 || !m.vis) continue;
        const rx = m.x - x, rz = m.z - z, along = rx * dx + rz * dz;
        if (along < 0 || rx * rx + rz * rz > range * range) continue;
        const width = d.width[lvl] + m.rad, elevation = m.y + m.hitH - (y + slope * along);
        if (Math.abs(rx * dz - rz * dx) <= width && Math.abs(elevation) <= width + m.hitH * .5) hits.push({ m, along });
      }
      hits.sort((a, b) => a.along - b.along);
      const count = Math.min(hits.length, d.pierce[lvl]);
      if (count) {
        if (this.focusSupport && (tgt.type === 'drummer' || tgt.type === 'necro')) {
          const focused = hits.findIndex(hit => hit.m === tgt);
          if (focused >= count) hits[count - 1] = hits[focused];
        }
        const end = hits[count - 1].along;
        this.prismBeam = { x, y, z, endX: x + dx * end, endY: y + slope * end, endZ: z + dz * end, age: 0 };
        fxTimed(5, x, y, z, 1.2, 1.2, 2.7, 1.4, 3.5, .95, .22);
        sfx('zap', x, z, .82, .7);
        for (let i = 0; i < count; i++) {
          const { m } = hits[i];
          if (m.dead || m.hp <= 0 || (G.match && G.match.state !== 'combat')) continue;
          fxTimed(5, m.x, m.y + m.hitH, m.z, .85, .85, 2.6, 1.2, 3.7, .9, .18);
          hitMonster(m, d.dmg[lvl] * .82 ** i, 'prism', 0, 0, this);
        }
      }
    }
    const beam = this.prismBeam;
    if (!beam) return;
    beam.age += dt;
    const strength = 1 - beam.age / .23;
    if (strength <= 0) { this.prismBeam = null; return; }
    FX.segs.push(beam.x, beam.y, beam.z, .22 * strength, beam.endX, beam.endY, beam.endZ, .15 * strength, 1.8, .68, 3.3, strength);
    FX.segs.push(beam.x, beam.y, beam.z, .08 * strength, beam.endX, beam.endY, beam.endZ, .04 * strength, 3.9, 3.3, 4.4, strength);
  }
  updGuard(dt, d, lvl) {
    for (let i = this.men.length - 1; i >= 0; i--) if (this.men[i].gone) this.men.splice(i, 1);
    if (this.men.length < d.n[lvl]) { this.respawn -= dt; if (this.respawn <= 0) { this.respawn = this.men.length === 0 && G.t < 4 ? .5 : d.rate[lvl]; spawnFootman(this); } }
  }
  dispose() { this.alive = false; this.em.alive = false; LT.emitters[this.idx] = null; this.clearModel(false); R.scene.remove(this.group); this.pad.tower = null; }
}
const _ap2 = { x: 0, y: 0, z: 0, tx: 0, tz: 0 };

function shootArrow(x, y, z, m, dmg, tower) {
  const dist = Math.hypot(m.x - x, m.z - z), T = clamp(dist / 14, .22, .62), q = aimPoint(m, T, _ap2);
  const c = combatInk(tower, COMBAT_AMBER);
  fxTimed(5, x, y, z, .82, .82, c[0], c[1], c[2], .98, .14);
  G.arrows.push({ x0: x, y0: y, z0: z, tx: q.x, ty: q.y, tz: q.z, t: 0, T, m, dmg, tower, x, y, z, dx: 0, dy: 0, dz: 1, arc: .25 + dist * .07, alive: true, lI: 22, lCol: 0xff9040, lx: x, ly: y, lz: z, lseed: rnd() * 9, ember: 0 });
}
function arrowMatrix(x, y, z, dx, dy, dz) { _tq.setFromUnitVectors(_tz, _tv.set(dx, dy, dz).normalize()); return _tm.compose(_tv.set(x, y, z), _tq, _ts.set(1, 1, 1)); }
function updateProjectiles(dt) {
  const A = G.arrows, B = G.B;
  for (let i = A.length - 1; i >= 0; i--) {
    const a = A[i]; a.t += dt; const u = Math.min(1, a.t / a.T), m = a.m;
    if (m && !m.dead && m.hp > 0) { const q = aimPoint(m, Math.max(0, a.T - a.t), _ap2), k = Math.min(1, dt * 9); a.tx = lerp(a.tx, q.x, k); a.ty = lerp(a.ty, q.y, k); a.tz = lerp(a.tz, q.z, k); }
    const px = a.x, py = a.y, pz = a.z;
    a.x = lerp(a.x0, a.tx, u); a.z = lerp(a.z0, a.tz, u); a.y = lerp(a.y0, a.ty, u) + a.arc * 4 * u * (1 - u);
    const dx = a.x - px, dy = a.y - py, dz = a.z - pz, l = Math.hypot(dx, dy, dz) || 1; a.dx = dx / l; a.dy = dy / l; a.dz = dz / l;
    a.lx = a.x; a.ly = a.y; a.lz = a.z;
    KIT.arrow.put(arrowMatrix(a.x, a.y, a.z, a.dx, a.dy, a.dz), 0, null);
    const hx = a.x + a.dx * .25, hy = a.y + a.dy * .25, hz = a.z + a.dz * .25;
    drawShotTrail(a, false);
    const ink = combatInk(a.tower, COMBAT_AMBER);
    a.ember += dt * 19; while (a.ember > 1) { a.ember -= 1; fxPart(hx, hy, hz, rr(-.4, .4), rr(-.1, .6), rr(-.4, .4), rr(.18, .44), .065, ink[0], ink[1], ink[2], { drag: 1.5, rise: .6 }); }
    if (u >= 1) {
      a.alive = false; swapRemove(A, i);
      if (m && !m.dead && m.hp > 0 && dist2(a.tx, a.tz, m.x, m.z) < 1.0) {
        fxSparks(a.x, a.y, a.z, 5, 3.7, ink[0] + .8, ink[1] + .6, ink[2] + .4, { size: .085, grav: 6 });
        fxTimed(5, a.x, a.y, a.z, 1.05, 1.05, ink[0], ink[1], ink[2], .86, .15);
        sfx('arrowHit', a.x, a.z, .55, rnd()); hitMonster(m, a.dmg, 'arrow', a.dx, a.dz, a.tower);
      } else if (!m || !m.fly) {
        const gy = B.heightAt(a.x, a.z);
        G.stuck.push({ x: a.x, y: gy + .12, z: a.z, dx: a.dx, dy: Math.min(-.5, a.dy), dz: a.dz, life: 3.2 });
        fxSparks(a.x, gy + .1, a.z, 3, 2, 3, 1.5, .4, { size: .05 });
      }
    }
  }
  const St = G.stuck;
  for (let i = St.length - 1; i >= 0; i--) {
    const s = St[i]; s.life -= dt; if (s.life <= 0) { swapRemove(St, i); continue; }
    KIT.arrow.put(arrowMatrix(s.x, s.y - Math.max(0, .5 - s.life) * .5, s.z, s.dx, s.dy, s.dz), 0, null);
    if (s.life > 1.4) { FX.add.push(s.x - s.dx * .25, s.y - s.dy * .25 + .04, s.z - s.dz * .25, .2, .2, 0, 0, 3, 1.4, .3, Math.min(1, (s.life - 1.4)), 0, 0, 0, 0); if (rnd() < dt * 5) fxPart(s.x, s.y + .1, s.z, rr(-.1, .1), rr(.4, .9), rr(-.1, .1), .6, .045, 2.4, 1, .2, { drag: .5, wob: 1 }); }
  }
  const Sh = G.shells;
  for (let i = Sh.length - 1; i >= 0; i--) {
    const s = Sh[i]; s.t += dt; const u = Math.min(1, s.t / s.T);
    s.x = lerp(s.x0, s.tx, u); s.z = lerp(s.z0, s.tz, u); s.y = lerp(s.y0, s.ty, u) + s.arc * 4 * u * (1 - u);
    _tm.compose(_tv.set(s.x, s.y, s.z), _tq.setFromAxisAngle(_tz, s.t * 9), _ts.set(1, 1, 1)); KIT.shell.put(_tm, 0, null);
    drawShotTrail(s, true);
    s.sm += dt * 30; while (s.sm > 1) { s.sm -= 1; fxSmoke(s.x, s.y, s.z, rr(-.1, .1), rr(0, .2), rr(-.1, .1), rr(.5, .9), .16, .3, .26, .25, .25, .32, { drag: 1 }); if (rnd() < .5) fxPart(s.x, s.y, s.z, rr(-.5, .5), rr(-.2, .5), rr(-.5, .5), .4, .05, 2.5, 1.1, .2, { grav: 2 }); }
    if (u >= 1) { swapRemove(Sh, i); explodeAt(s.tx, s.ty, s.tz, s.dmg, s.splash, s.tower); }
  }
}
function explodeAt(x, y, z, dmg, splash, tower) {
  const sc = splash / 1.7;
  fxExplosion(x, y, z, sc);
  FX.decals.add(G.B.heightAt, x, z, splash * 1.2, .016, .013, .011, .85, 45);
  sfx('explode', x, z, 1, clamp(sc - .6, 0, 1));
  for (const m of G.mons) {
    if (m.dead || m.hp <= 0 || m.fly || !m.vis) continue;
    const d = Math.hypot(m.x - x, m.z - z); if (d > splash + m.rad) continue;
    const k = lerp(1, .45, sat(d / splash)), l = d || 1;
    hitMonster(m, dmg * k, 'blast', (m.x - x) / l, (m.z - z) / l, tower);
  }
  for (let i = 0; i < 5; i++) { _tm.compose(_tv.set(x + rr(-.3, .3), y + .2, z + rr(-.3, .3)), _tq.set(rr(-1, 1), rr(-1, 1), rr(-1, 1), 1).normalize(), _ts.set(.6, .6, .6)); addDebris(KIT.rubble, _tm, [.5, .45, .4], rr(-3, 3), rr(3, 6), rr(-3, 3), rr(4, 10), rr(1.6, 2.6)); }
}
