const { before, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
let THREE;
before(async () => {
  const vendor = fs.readFileSync(path.join(root, 'vendor', 'three.module.min.js'));
  THREE = await import('data:text/javascript;base64,' + vendor.toString('base64'));
});

function game() {
  const context = vm.createContext({
    THREE, R: { scene: new THREE.Scene() }, MAT: { world: new THREE.MeshBasicMaterial() },
    LT: { emitters: [] }, FX: { segs: [], add: [] }, UI: { ping() {} },
    document: { createElement() { return { getContext() { return {}; } }; } },
    removeFlame() {}, fxDust() {}, sfx() {}, fxTimed() {}, fxBolt() {}, fxPart() {},
  });
  for (const name of ['00-util', '10-gfx', '32-props', '50-rig', '51-bestiary', '59-tower-art', '60-towers', '61-monsters', '62-game', '63-elements', '70-pixelfont']) {
    const file = path.join(root, 'src', name + '.js');
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  }
  const api = vm.runInContext('({ G, TOWER, TOWER_KINDS, PX, buildTower, upgradeTower, findTarget })', context);
  api.G.B = { heightAt: () => 0, pads: [{ x: 0, y: 0, z: 0, face: 0 }] };
  api.G.gold = 2000;
  api.build = kind => {
    const tower = api.buildTower(api.G.B.pads[0], kind, true);
    tower.update(tower.tEnd);
    tower.element = 'wood';
    tower.cool = 0;
    return tower;
  };
  return api;
}

function foe(x, z, options = {}) {
  return { type: 'skel', def: {}, hp: 1000, x, z, y: 0, prog: x, vis: true, fly: false, mass: 1,
    slowF: 0, slowT: 0, rootF: 0, rootT: 0, flinch: 0, hitH: .75, rad: .25, ...options };
}

test('both towers can be bought and upgraded through all three rendered tiers', () => {
  for (const kind of ['snare', 'prism']) {
    const g = game(), tower = g.build(kind), cost = g.TOWER[kind].cost;
    assert.ok(g.TOWER_KINDS.includes(kind));
    assert.deepEqual(Array.from(g.PX.iconSize(tower.def.icon)), [13, 13]);
    let spent = 0, lastHeight = 0;
    for (let lvl = 0; lvl < 3; lvl++) {
      if (lvl) {
        assert.ok(g.upgradeTower(tower, true));
        tower.update(tower.tEnd);
      }
      spent += cost[lvl];
      assert.equal(tower.state, 'active');
      assert.equal(tower.lvl, lvl);
      assert.equal(tower.spent, spent);
      assert.equal(g.G.gold, 2000 - spent);
      assert.ok(tower.mounts.top > lastHeight);
      lastHeight = tower.mounts.top;
      const geometry = tower.staticMesh.geometry;
      assert.ok(geometry.attributes.position.count > 100);
      for (const attribute of Object.values(geometry.attributes)) assert.ok(attribute.array.every(Number.isFinite));
    }
    assert.equal(g.upgradeTower(tower, true), false);
  }
});

test('briar holds a group of visible ground foes, respects boss resistance and allows recovery', () => {
  const g = game(), t = g.build('snare');
  const front = foe(3, 0, { prog: 20 }), boss = foe(3.1, .5, { def: { boss: true } });
  const fly = foe(3, 0, { fly: true }), hidden = foe(3, 0, { vis: false }), distant = foe(3, 3);
  g.G.mons = [front, boss, fly, hidden, distant];
  t.update(.02);
  assert.equal(front.hp, 1000 - t.def.dmg[0]);
  assert.equal(front.rootF, 1);
  assert.equal(front.rootT, t.def.root[0]);
  assert.equal(boss.rootF, .4);
  assert.equal(boss.rootT, t.def.root[0] * .6);
  assert.equal(front.elementDot.tower, t);
  for (const m of [fly, hidden, distant]) assert.equal(m.hp, 1000);
  const hp = front.hp;
  t.update(.02);
  assert.equal(front.hp, hp);
  g.G.t = 1;
  front.rootF = front.rootT = 0;
  t.cool = 0;
  t.update(.02);
  assert.equal(front.rootF, 0, 'a second tower firing mid-recovery cannot re-root');
  assert.ok(front.hp < hp);
});

test('prism pierces only aligned visible targets within range, in order, including airborne bodies', () => {
  const g = game(), t = g.build('prism'), y = t.em.y;
  const aligned = [2, 3, 4, 5, 6].map((x, i) => foe(x, 0, { y: y - .75, prog: 15 - i }));
  aligned[1].fly = true;
  const missed = [foe(-2, 0), foe(4, 2), foe(4, 0, { fly: true, y: y + 4 }), foe(11, 0), foe(2.5, 0, { vis: false })];
  g.G.mons = Array.from(aligned).reverse().concat(missed);
  t.update(.02);
  assert.equal(aligned[0].hp, 1000 - t.def.dmg[0]);
  assert.equal(aligned[1].hp, 1000 - t.def.dmg[0] * .82);
  assert.equal(aligned[0].elementDot.tower, t);
  assert.ok(aligned.slice(2).concat(missed).every(m => m.hp === 1000));
  assert.equal(t.prismBeam.endX, 3);
  assert.ok(t.dealt > t.def.dmg[0]);
  for (const m of aligned) m.hp = 1000;
  for (let tier = 1; tier <= 2; tier++) {
    assert.ok(g.upgradeTower(t, true));
    t.update(t.tEnd);
  }
  for (const m of aligned) m.y = t.em.y - .75;
  t.cool = 0;
  t.update(.02);
  assert.equal(aligned.filter(m => m.hp < 1000).length, 4);
  assert.ok(missed.every(m => m.hp === 1000));
});

test('support targeting ranks living in-range drummers then necromancers and actually reaches the support target', () => {
  const g = game(), t = g.build('prism'), y = t.em.y - .75;
  const front = foe(4, 0, { prog: 30, y }), near = foe(2, 0, { y });
  const drummer = foe(6, 0, { type: 'drummer', y }), necro = foe(4, 2, { type: 'necro', y });
  const out = foe(12, 0, { type: 'drummer', prog: 40 }), dead = foe(3, 0, { type: 'drummer', hp: 0 });
  g.G.mons = [necro, near, front, drummer, out, dead];
  assert.equal(g.findTarget(0, 0, 7, true, true), front);
  assert.equal(g.findTarget(0, 0, 7, true, true, 0, true), drummer);
  t.focusSupport = true;
  t.update(.02);
  assert.equal(t.prismBeam.endX, drummer.x);
  assert.ok(drummer.hp < 1000);
  assert.equal(g.G.mons.filter(m => m.hp > 0 && m.hp < 1000).length, 2);
  drummer.vis = false;
  assert.equal(g.findTarget(0, 0, 7, true, true, 0, true), necro);
  assert.equal(g.findTarget(0, 0, 7, true, true, 5, true), null);
});
