// Gameplay tests for elemental chains and the status effects that feed them.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const state = {
  G: { t: 0, mons: [], elementCombos: 0, elementDamage: 0, B: { heightAt: () => 0 }, ashFields: [] },
  fxTimed() {}, fxBolt() {},
  dist2: (x, z, a, b) => (x - a) ** 2 + (z - b) ** 2,
  slowMonster(m, fraction, duration) {
    if (m.def.boss) { fraction *= .4; duration *= .6; }
    m.slowF = Math.max(m.slowF || 0, fraction);
    m.slowT = Math.max(m.slowT || 0, duration);
  },
  hitMonster(m, damage) { m.hp -= damage; state.G.elementDamage += damage; },
};
vm.createContext(state);
vm.runInContext(fs.readFileSync('src/63-elements.js', 'utf8') + '\nthis.api = { setTowerElement, applyElementHit, updateElementMonster, updateAshFields };', state);
const { setTowerElement, applyElementHit, updateElementMonster, updateAshFields } = state.api;
const foe = (x = 0, boss = false) => ({ hp: 1000, x, z: 0, y: 0, hitH: 1, def: { boss }, element: 'none', vis: true });
for (const [first, second] of [['wood', 'fire'], ['fire', 'earth'], ['earth', 'metal'], ['metal', 'water'], ['water', 'wood']]) {
  state.G.t = 10; state.G.elementCombos = 0;
  const target = foe(0, true), neighbor = foe(1), tower = { alive: true, element: first };
  state.G.mons = [target, neighbor];
  applyElementHit(target, 20, tower); tower.element = second; applyElementHit(target, 20, tower);
  assert.equal(state.G.elementCombos, 1, `${first} to ${second} triggers`);
  tower.element = first; applyElementHit(target, 20, tower); tower.element = second; applyElementHit(target, 20, tower);
  assert.equal(state.G.elementCombos, 1, 'reaction cannot retrigger during cooldown');
  if (second === 'wood') assert(target.slowF <= .401 && target.slowT <= .841, 'boss crowd control is reduced');
}
state.G.t = 20;
const tower = { alive: true, element: 'wood' }, target = foe();
applyElementHit(target, 10, tower); state.G.t = 20.3; applyElementHit(target, 10, tower);
state.G.t = 20.5; updateElementMonster(target);
assert(target.hp < 1000, 'refreshing poison does not postpone its next tick');
assert(setTowerElement(tower, 'water')); assert.equal(tower.element, 'water');
assert(!setTowerElement(tower, 'unknown')); assert.equal(tower.element, 'water');
const counter = foe(); counter.element = 'earth'; tower.element = 'wood'; state.G.t = 30;
assert(Math.abs(applyElementHit(counter, 100, tower) - 115) < 1e-9, 'wood counters earth for 15% more damage');
state.G.t = 40; state.G.ashFields = [];
const ashTarget = foe(), ashTower = { alive: true, element: 'fire' };
state.G.mons = [ashTarget]; applyElementHit(ashTarget, 10, ashTower);
ashTower.element = 'earth'; applyElementHit(ashTarget, 10, ashTower);
assert.equal(state.G.ashFields.length, 1, 'fire then earth creates a persistent field');
const late = foe(5); state.G.mons = [late]; state.G.t = 41; updateAshFields();
assert(!late.slowF, 'enemy outside field remains unaffected');
late.x = 1; state.G.t = 42; updateAshFields(); assert.equal(late.slowF, .4, 'later entrant is slowed');
state.G.t = 44; const after = foe(1); state.G.mons = [after]; updateAshFields();
assert.equal(state.G.ashFields.length, 0, 'ash field expires'); assert(!after.slowF, 'expired field does not slow');
state.G.t = 50; const rooted = foe(); const vineTower = { alive: true, element: 'water' }; state.G.mons = [rooted];
applyElementHit(rooted, 10, vineTower); vineTower.element = 'wood'; applyElementHit(rooted, 10, vineTower);
assert.equal(rooted.slowF, 1, 'water then wood roots ground enemies');
state.G.t = 60; const flyer = foe(); flyer.fly = true; vineTower.element = 'water'; state.G.mons = [flyer];
applyElementHit(flyer, 10, vineTower); vineTower.element = 'wood'; applyElementHit(flyer, 10, vineTower);
assert(flyer.slowF < 1, 'flying enemies are not rooted');
console.log('Elemental gameplay tests passed.');
