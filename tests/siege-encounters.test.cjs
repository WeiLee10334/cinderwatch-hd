const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

function battlefield() {
  const world = { G: { t: 1, mons: [], match: { state: 'combat' } },
    dist2: (x,z,a,b) => (x-a)**2+(z-b)**2 };
  // Only the model registry needs these names. Damage and elemental rules run in full.
  for (const name of ['rigRat','rigBat','rigSlime','rigSpider','rigWolf','rigWraith','rigToad','rigWisp']) world[name] = () => {};
  vm.createContext(world);
  for (const file of ['61-monsters','63-elements','63-siege-waves']) {
    vm.runInContext(fs.readFileSync('src/'+file+'.js','utf8'), world);
  }
  return world;
}
test('a living drummer guards a visible boss within 4.5 units; a counter rune pierces the ward', () => {
  const w = battlefield();
  const boss = { type:'ogre', x:0, z:0, hp:1000, def:{ boss:true }, vis:true, mass:1, element:'earth', flinch:0 };
  const drummer = { type:'drummer', x:4.5, z:0, hp:1, vis:true };
  w.G.mons = [boss, drummer];
  const tower = { element:'earth', recent:0, dealt:0 };
  const hit = () => { const before=boss.hp; w.hitMonster(boss, 100, 'beam', 0, 0, tower); return Math.round(before-boss.hp); };
  assert.equal(hit(), 75);
  tower.element='wood'; assert.equal(hit(), 115);
  tower.element='earth'; drummer.x=4.51; assert.equal(hit(),100);
  drummer.x=2; drummer.hp=0; assert.equal(hit(),100);
  drummer.hp=5; drummer.vis=false; assert.equal(hit(),100);
  w.G.match.state='prep'; assert.equal(hit(),0);
});
test('ground roots have their own duration, so repeated water fire cannot extend them', () => {
  const w=battlefield(), m={def:{}, slowF:0, slowT:0};
  w.slowMonster(m,1,.8); w.slowMonster(m,.22,1.4);
  assert.equal(m.rootT,.8); assert.equal(m.slowT,1.4);
  const boss={def:{boss:true},slowF:0,slowT:0};
  w.slowMonster(boss,1,1); assert.equal(boss.rootF,.4); assert.equal(boss.rootT,.6);
});

test('the attack boon boosts direct tower hits once, including footmen, without doubling reactions', () => {
  const w = battlefield();
  w.G.match.attackBonus = 15;
  const foe = { type:'skel', def:{}, hp:1000, flinch:0, mass:1 };
  const tower = { recent:0, dealt:0 };
  for (const [kind, owner, expected] of [['sword', tower, 115], ['beam', tower, 115], ['reaction', tower, 100], ['blast', null, 100]]) {
    const before = foe.hp;
    w.hitMonster(foe, 100, kind, 0, 0, owner);
    assert.equal(Math.round(before - foe.hp), expected);
  }
});

test('the beacon ward absorbs ordinary leaks up to its capacity and never protects against a living boss', () => {
  const w = battlefield(), G = w.G;
  Object.assign(G, { B:{ beacon:{}, gate:{} }, lives:8, leaks:0, waveLeaks:0, leakTypes:{} });
  Object.assign(w, { LT:{}, UI:{}, rr:()=>0, fxEmbers(){}, fxSmoke(){}, sfx(){},
    finishMatch(outcome, reason) { G.match.state = outcome; G.match.failureReason = reason; } });
  G.match.shield = 3;
  w.leak({ type:'sapper', def:{ lives:2 } });
  assert.equal(G.match.shield, 1); assert.equal(G.lives, 8);
  w.leak({ type:'sapper', def:{ lives:2 } });
  assert.equal(G.match.shield, 0); assert.equal(G.lives, 7);
  const boss = G.match.bossEntity = { type:'ogre', def:{ lives:5, boss:true }, hp:100 };
  G.match.shield = 8;
  w.leak(boss);
  assert.equal(G.match.failureReason, 'boss escaped');
  assert.equal(G.lives, 2); assert.equal(boss.dead, true);
});

test('hard sends the same complete formations with sturdier, faster enemies', () => {
  const w = battlefield();
  w.G.B = { L:70, bio:{ key:'ashen' } }; w.bossType = () => 'giant';
  for (const stage of [1,2,3]) {
    const normal = w.buildSiegeWave(stage, 'normal'), hard = w.buildSiegeWave(stage, 'hard');
    assert.equal(normal.length, hard.length);
    for (let i = 0; i < normal.length; i++) {
      assert.equal(hard[i].type, normal[i].type);
      assert.ok(hard[i].hpMul > normal[i].hpMul);
      assert.ok(hard[i].spdMul > normal[i].spdMul);
    }
  }
});
test('every region sends a vanguard before its escorted boss, who is last in the queue', () => {
  const w=battlefield();
  for (const [key,boss] of [['ashen','giant'],['frost','jotun'],['fen','queen'],['ember','colossus'],['dunes','king']]) {
    w.G.B={L:70,bio:{key}}; w.bossType=()=>boss;
    let previousCount=0;
    for (const stage of [1,2,3]) {
      const wave=w.buildSiegeWave(stage), ordinary=wave.filter(m=>!m.boss);
      assert.ok(ordinary.length>previousCount && ordinary.length>=60); previousCount=ordinary.length;
      assert.ok(wave.every((m,i) => !i||m.t>=wave[i-1].t));
      assert.ok(wave.at(-1).t<90);
      if(stage===1){assert.equal(ordinary.length,wave.length);continue;}
      assert.equal(wave.filter(m=>m.boss).length,1);
      assert.equal(wave.at(-1).boss,stage===2?'mid':'final');
      assert.deepEqual(Array.from(wave.slice(-4,-1),m=>m.type), ['knight','knight','drummer']);
      assert.ok(wave.at(-1).t>35);
    }
  }
});
