// Exercise the match clock with a short column and the production spawn API.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.resolve(__dirname, '../src/64-match.js'), 'utf8');

function buildColumn(stage) {
  const wave = [{ t: 1, type: 'skel', hpMul: .95, spdMul: 1.1 }];
  wave.push({ t: stage === 1 ? 75 : 48, type: 'wolf', hpMul: 1.2, spdMul: 1.3 });
  if (stage > 1) {
    wave.push({ t: 50, type: stage === 2 ? 'ogre' : 'giant', boss: stage === 2 ? 'mid' : 'final', hpMul: 1.3, spdMul: 1.05 });
  }
  return wave;
}

function game() {
  const G = { phase: 'play', B: { cave: { x: 0, z: 0 } }, mons: [], gold: 205, lives: 12 };
  const MON = Object.fromEntries(['skel', 'wolf', 'ogre', 'giant'].map(type => [type, { name: type }]));
  const env = {
    G, MON, buildSiegeWave: buildColumn, UI: { banner() {} }, sfx() {},
    resetDefenses() {}, setPhase(p) { G.phase = p; },
    removeMonster(m) { m.dead = true; },
    finishBoss(m) { G.slain++; m.dead = true; },
    spawnMonster(type, options) {
      const mob = { type, def: MON[type], hp: options.hpMul * 100, speed: options.spdMul, dead: false };
      G.mons.push(mob);
      return mob;
    }
  };
  vm.createContext(env);
  vm.runInContext(source, env, { filename: '64-match.js' });
  env.beginBattle(true);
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

test('each stage allows 90 combat seconds, for at most 300 seconds with two build intervals', () => {
  const g = game(), M = g.G.match;
  assert.equal(M.remaining, 300);
  for (let stage = 1; stage <= 3; stage++) {
    g.tick(89.75);
    assert.equal(M.stage, stage);
    assert.equal(M.state, 'combat');
    g.tick(.25, G => {
      if (M.combatElapsed === 90) {
        if (M.bossEntity) M.bossEntity.hp = 0; else clearRoad(G);
      }
    });
    assert.equal(M.combatElapsed, 90);
    if (stage === 3) break;
    assert.equal(M.prep, 15);
    assert.equal(M.state, 'prep');
    assert.equal(g.callWaveEarly(), false);
    let builtFor = 0;
    g.tick(14.75, (G, dt) => { builtFor += dt; assert.ok(G.mons.every(m => m.dead)); });
    assert.ok(Math.abs(builtFor - 14.75) < 1e-8);
    assert.ok(Math.abs(M.prep - .25) < 1e-8);
    g.tick(.25);
    assert.equal(M.stage, stage + 1);
    assert.equal(M.combatElapsed, 0);
    assert.equal(g.G.gold, 205);
    assert.equal(g.G.lives, 12);
  }
  assert.equal(M.state, 'victory');
  assert.ok(Math.abs(M.elapsed - 300) < 1e-8);
  assert.equal(M.remaining, 0);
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
    assert.equal(g.G.lives, 12);
    assert.equal(g.G.gold, 205);
  }
});

test('holding the beacon for 90s repels all stage one raiders with no bounty or leak', () => {
  const g = game(), { G } = g;
  G.lives = 1;
  g.tick(89.95);
  const raiders = G.mons.slice();
  assert.equal(raiders.length, 2);
  g.tick(.05);
  assert.equal(G.match.state, 'prep');
  assert.equal(G.match.prep, 15);
  assert.equal(G.queue.length, 0);
  assert.ok(raiders.every(m => m.dead && m.hp > 0));
  assert.equal(G.slain, 0);
  assert.equal(G.gold, 205);
  assert.equal(G.lives, 1);

  const breached = game();
  breached.tick(90, G => { if (G.match.combatElapsed === 90) G.lives = 0; });
  assert.equal(breached.G.match.failureReason, 'beacon');
});

test('a living boss or a boss held back by the spawn cap loses at the deadline', () => {
  for (const stage of [2, 3]) {
    const g = game();
    reachStage(g, stage);
    g.tick(90);
    assert.equal(g.G.match.failureReason, 'uncleared');
  }
  const blocked = game();
  reachStage(blocked, 2);
  blocked.G.mons = Array.from({ length: 85 }, () => ({ hp: 0, dead: false }));
  blocked.tick(90);
  assert.ok(blocked.G.queue.length > 0);
  assert.equal(blocked.G.match.failureReason, 'uncleared');
});

test('boss escapes and zero beacon health lose immediately; ordinary leaks cost lives', () => {
  const escaped = game();
  reachStage(escaped, 2);
  escaped.tick(50);
  escaped.tick(.02, G => { G.match.bossEntity.dead = true; G.lives -= 5; });
  assert.equal(escaped.G.match.failureReason, 'boss escaped');
  assert.equal(escaped.G.lives, 7);
  const lostAt = escaped.G.match.elapsed;
  escaped.tick(5);
  assert.equal(escaped.G.match.elapsed, lostAt);

  const breached = game();
  breached.tick(1);
  breached.tick(.02, G => { G.lives--; G.mons[0].dead = true; });
  assert.equal(breached.G.match.state, 'combat');
  assert.equal(breached.G.lives, 11);
  breached.tick(.02, G => { G.lives = 0; });
  assert.equal(breached.G.match.failureReason, 'beacon');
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
  assert.ok(Math.abs(g.G.match.remaining - 194) < 1e-8);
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
