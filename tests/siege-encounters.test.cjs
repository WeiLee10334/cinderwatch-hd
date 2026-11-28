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
