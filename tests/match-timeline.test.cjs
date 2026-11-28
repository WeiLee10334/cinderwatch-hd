// Exercise the match clock with a short column and the production spawn API.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const readSource = name => fs.readFileSync(path.resolve(__dirname, '../src/' + name + '.js'), 'utf8');

function buildColumn(stage) {
  const wave = [{ t: 1, type: 'skel', hpMul: .95, spdMul: 1.1 }];
  wave.push({ t: stage === 1 ? 75 : 48, type: 'wolf', hpMul: 1.2, spdMul: 1.3 });
  if (stage > 1) {
    wave.push({ t: 50, type: stage === 2 ? 'ogre' : 'giant', boss: stage === 2 ? 'mid' : 'final', hpMul: 1.3, spdMul: 1.05 });
  }
  return wave;
}

function game(seed = 4, difficulty = 'normal', deploy = true) {
  const G = { phase: 'play', B: { seed, cave: { x: 0, z: 0 } }, mons: [], towers: [], level: 0 };
  const MON = Object.fromEntries(['skel', 'wolf', 'ogre', 'giant'].map(type => [type, { name: type }]));
  const env = {
    G, MON, UI: { banner() {} }, sfx() {}, THREE: { Color: class {} }, location: { hash: '#difficulty=' + difficulty },
    removeMonster(m) { m.dead = true; },
    finishBoss(m) { G.slain++; m.dead = true; },
    spawnMonster(type, options) {
      const mob = { type, def: MON[type], hp: options.hpMul * 100, speed: options.spdMul, dead: false };
      G.mons.push(mob);
      return mob;
    }
  };
  vm.createContext(env);
  for (const file of ['00-util', '62-game', '63-siege-waves', '64-match']) vm.runInContext(readSource(file), env, { filename: file });
  env.setPhase = phase => { G.phase = phase; };
  env.buildSiegeWave = buildColumn;
  env.beginBattle();
  if (deploy) { env.beginOpeningPreparation(); env.skipPreparation(); }
  env.tick = (seconds, act = () => {}) => env.advanceMatch(seconds, slice => {
    env.updateWaves();
    act(G, slice);
    G.mons = G.mons.filter(m => !m.dead);
  });
  return env;
}

function clearRoad(G) {
  for (const m of G.mons) { m.hp = 0; m.dead = true; }
}

function reachStage(g, stage) {
  if (stage >= 2) g.tick(75 + 15, clearRoad);
  if (stage === 3) g.tick(50 + 15, clearRoad);
  assert.equal(g.G.match.stage, stage);
  assert.equal(g.G.match.state, 'combat');
}

test('normal is the default and difficulty locks when the opening supply is drawn', () => {
  const g = game(4, 'normal', false), { G } = g;
  assert.equal(G.match.difficulty, 'normal');
  assert.equal(G.lives, 24); assert.equal(G.gold, 300);
  assert.equal(g.setMatchDifficulty('hard'), true);
  assert.equal(G.match.difficulty, 'hard');
  assert.equal(G.lives, 16); assert.equal(G.gold, 235);
  G.towers.push({});
  assert.equal(g.setMatchDifficulty('normal'), false);
  G.towers.pop();
  assert.equal(g.setMatchDifficulty('invalid'), false);
  g.beginOpeningPreparation();
  assert.equal(g.setMatchDifficulty('normal'), false);
  assert.equal(game(4, 'hard', false).G.gold, 235);
});

test('two safe 15-second preparations follow the first two victories; the final has no reward or prep', () => {
  const g = game(), { G } = g, M = G.match;
  for (const [stage, clearAt] of [[1, 75], [2, 50], [3, 50]]) {
    assert.equal(M.stage, stage);
    g.tick(clearAt, clearRoad);
    if (stage === 3) break;
    assert.equal(M.state, 'prep'); assert.equal(M.prep, 15);
    assert.ok(M.reward.amount > 0);
    assert.equal(M.rewardHistory.length, stage + 1);
    g.tick(14.75, G => assert.ok(G.mons.every(m => m.dead)));
    assert.ok(Math.abs(M.prep - .25) < 1e-8);
    g.tick(.25);
    assert.equal(M.combatElapsed, 0);
    assert.equal(M.reward, null);
  }
  assert.equal(M.state, 'victory');
  assert.equal(M.rewardHistory.length, 3);
});

test('stage one ends when its final enemy is resolved, never during a lull in spawning', () => {
  const g = game(), M = g.G.match;
  g.tick(74.75, clearRoad);
  assert.equal(M.state, 'combat');
  g.tick(.25);
  assert.equal(M.state, 'combat');
  assert.equal(g.G.spawning, false);
  assert.equal(g.G.mons[0].type, 'wolf');
  assert.equal(g.G.mons[0].speed, 1.3);
  assert.equal(g.G.mons[0].hp, 120);
  g.tick(1/60, clearRoad);
  assert.equal(M.state, 'prep');
  assert.equal(M.prep, 15);
  assert.ok(Math.abs(M.elapsed - (75 + 1/60)) < 1e-8);
});

test('a boss killing blow ends its stage immediately and surviving escorts withdraw with no kills', () => {
  for (const stage of [2, 3]) {
    const g = game(), M = g.G.match;
    reachStage(g, stage);
    g.tick(50);
    const boss = M.bossEntity, slainBefore = g.G.slain;
    assert.equal(M.boss, stage === 2 ? 'mid' : 'final');
    const escorts = g.G.mons.filter(m => m !== boss);
    assert.ok(escorts.length > 0);
    boss.hp = 0;
    g.siegeBossFell(boss);
    assert.equal(M.state, stage === 2 ? 'prep' : 'victory');
    assert.ok(escorts.every(m => m.dead && m.hp > 0));
    assert.equal(g.G.slain, slainBefore + 1);
    g.siegeBossFell(boss);
    assert.equal(g.G.slain, slainBefore + 1);
    assert.equal(g.G.spawning, false);
    assert.equal(g.G.queue.length, 0);
    assert.ok(g.G.lives > 0);
    assert.equal(M.rewardHistory.length, 3);
  }
});

test('unresolved raiders and bosses keep fighting past 90 seconds, including queued units behind the cap', () => {
  for (const stage of [1, 2, 3]) {
    const g = game(), M = g.G.match;
    reachStage(g, stage);
    g.tick(125);
    assert.equal(M.state, 'combat');
    assert.equal(M.failureReason, '');
    assert.ok(M.combatElapsed > 120);
    assert.ok(g.G.mons.some(m => m.hp > 0 && !m.dead));
    g.tick(1/60, clearRoad);
    assert.equal(M.state, stage === 3 ? 'victory' : 'prep');
  }
  const blocked = game();
  reachStage(blocked, 2);
  blocked.G.mons = Array.from({ length: 85 }, () => ({ hp: 1, dead: false }));
  blocked.tick(125);
  assert.equal(blocked.G.match.state, 'combat');
  assert.equal(blocked.G.match.bossEntity, null);
  assert.ok(blocked.G.queue.length);
  blocked.G.mons = [];
  blocked.tick(1/60);
  assert.ok(blocked.G.match.bossEntity);
});

test('the chosen commander gets one opening supply and ten safe build seconds, with an optional early start', () => {
  for (const manual of [true, false]) {
    const g = game(8, 'normal', false), { G } = g, M = G.match;
    g.UI.manual = manual;
    g.UI.intro = true;
    g.tick(60, () => assert.fail('deployment must wait for the player'));
    assert.equal(g.beginOpeningPreparation(), false);
    assert.equal(M.elapsed, 0); assert.equal(M.reward, null);
    g.UI.intro = false;
    assert.equal(g.beginOpeningPreparation(), true);
    assert.equal(M.stage, 0); assert.equal(M.state, 'prep'); assert.equal(M.prep, 10);
    assert.ok(M.reward.amount > 0); assert.equal(M.rewardHistory.length, 1);
    assert.equal(g.beginOpeningPreparation(), false);
    const gold = G.gold;
    g.grantStageReward();
    assert.equal(G.gold, gold); assert.equal(M.rewardHistory.length, 1);
    let simulationTicks = 0;
    g.tick(9, () => { simulationTicks++; assert.equal(G.queue.length, 0); assert.equal(G.mons.length, 0); });
    assert.equal(simulationTicks, 540);
    assert.equal(M.combatElapsed, 0); assert.equal(M.stage, 0);
    if (manual) assert.equal(g.skipPreparation(), true); else g.tick(1);
    assert.equal(M.stage, 1); assert.equal(M.state, 'combat'); assert.equal(M.combatElapsed, 0);
    assert.equal(g.skipPreparation(), false); assert.equal(g.beginOpeningPreparation(), false);
    assert.equal(M.reward, null);
    g.tick(1); assert.equal(G.mons.length, 1);
  }
});

test('all three supplies are useful, unique per run and deterministic only for a given reward seed', () => {
  const seen = new Map(), openingRolls = new Set();
  for (let seed = 1; seed <= 45; seed++) {
    const g = game(seed, 'normal', false), { G } = g;
    g.beginOpeningPreparation();
    const opening = G.match.reward;
    assert.notEqual(opening.kind, 'repair'); openingRolls.add(opening.kind);
    g.skipPreparation();
    assert.equal(G.match.attackBonus, opening.kind === 'power' ? opening.amount : 0);
    assert.equal(G.match.shield, opening.kind === 'ward' ? opening.amount : 0);
    G.lives = 12;
    const previousGold = G.gold;
    g.clearMatchStage();
    const second = G.match.reward, balances = [G.gold, G.lives];
    assert.ok(second.amount > 0);
    if (!seen.has(second.kind)) seen.set(second.kind, new Set());
    seen.get(second.kind).add(second.amount);
    if (second.kind === 'gold') assert.equal(G.gold, previousGold + second.amount);
    if (second.kind === 'repair') assert.equal(G.lives, 12 + second.amount);
    g.clearMatchStage();
    assert.deepEqual([G.gold, G.lives], balances);
    assert.equal(G.match.rewardHistory.length, 2);
    assert.equal(g.skipPreparation(), true); assert.equal(g.skipPreparation(), false);
    assert.equal(G.match.attackBonus, second.kind === 'power' ? second.amount : 0);
    assert.equal(G.match.shield, second.kind === 'ward' ? second.amount : 0);
    g.clearMatchStage();
    assert.equal(new Set(G.match.rewardHistory.map(r => r.kind)).size, 3);
    assert.equal(G.match.attackBonus, 0); assert.equal(G.match.shield, 0);
    g.beginBattle(seed);
    assert.equal(G.match.rewardHistory.length, 0);
    g.beginOpeningPreparation();
    assert.deepEqual(G.match.reward, opening);
  }
  assert.equal(openingRolls.size, 3); assert.equal(seen.size, 4);
  for (const amounts of seen.values()) assert.ok(amounts.size > 1);
  const sameMap = game(10, 'normal', false), rerolls = new Set();
  for (let seed = 0; seed < 20; seed++) {
    sameMap.beginBattle(seed);
    sameMap.beginOpeningPreparation();
    rerolls.add(JSON.stringify(sameMap.G.match.reward));
    sameMap.skipPreparation(); sameMap.clearMatchStage();
    sameMap.skipPreparation(); sameMap.clearMatchStage();
    const rewards = sameMap.G.match.rewardHistory;
    assert.equal(new Set(rewards.map(r => r.kind)).size, 3);
    assert.ok(rewards.every(r => r.kind !== 'repair'));
  }
  assert.ok(rerolls.size > 3);
});

test('ordinary leaks cost lives and the match ends when beacon health reaches zero', () => {
  const breached = game();
  breached.tick(1);
  breached.tick(.02, G => { G.lives--; G.mons[0].dead = true; });
  assert.equal(breached.G.match.state, 'combat');
  assert.equal(breached.G.lives, 23);
  breached.tick(.02, G => { G.lives = 0; });
  assert.equal(breached.G.match.failureReason, 'beacon');
  const lostAt = breached.G.match.elapsed;
  breached.tick(5);
  assert.equal(breached.G.match.elapsed, lostAt);
});

test('a stalled frame uses the same simulation and clock budget across stage boundaries', () => {
  const g = game();
  let combat = 0, preparation = 0, largestStep = 0;
  g.tick(91, (G, dt) => {
    largestStep = Math.max(largestStep, dt);
    if (G.match.state === 'combat') combat += dt; else preparation += dt;
    clearRoad(G);
  });
  assert.ok(largestStep <= .05);
  assert.ok(Math.abs(combat - 76) < 1e-8);
  assert.ok(Math.abs(preparation - 15) < 1e-8);
  assert.equal(g.G.match.stage, 2);
  assert.ok(Math.abs(g.G.match.combatElapsed - 1) < 1e-8);
  assert.ok(Math.abs(g.G.match.elapsed - 91) < 1e-8);
});

test('deployment, pause, guide and invalid frame durations cannot advance the match or actors', () => {
  const g = game(), fail = () => assert.fail('paused simulation advanced');
  for (const dt of [0, -1, NaN, Infinity, -Infinity]) g.tick(dt, fail);
  g.G.paused = true;
  g.tick(10, fail);
  g.G.paused = false;
  g.UI.guide = true;
  g.tick(10, fail);
  g.UI.guide = false;
  g.UI.intro = true;
  g.tick(10, fail);
  assert.equal(g.G.match.elapsed, 0);
});

test('combat has the same 60 ticks per second on low- and high-refresh displays', () => {
  for (const hz of [12, 20, 30, 60, 90, 120, 144]) {
    const g = game();
    let ticks = 0;
    for (let frame = 0; frame < hz * 5; frame++) {
      g.tick(1/hz, (_, dt) => { assert.equal(dt, 1/60); ticks++; });
    }
    assert.equal(ticks, 300);
    assert.equal(g.G.mons.length, 1);
    assert.ok(Math.abs(g.G.match.elapsed - 5) < 1e-8);
  }
});
