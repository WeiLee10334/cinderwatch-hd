// Contract tests for the timed match, independent of WebGL and rendering.
// Run with: node --test tests/match-timeline.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'src', '64-match.js'), 'utf8');

function createGame({ manual = true, boss = 'giant' } = {}) {
  const env = {
    Math, Number, isFinite,
    G: { phase: 'play', B: { cave: { x: 0, z: 0, s: 0 }, L: 50 }, mons: [], maxLives: 20, lives: 20, gold: 300 },
    MON: {},
    UI: { playerActive: () => manual, banner: () => {}, closeMenu: () => {} },
    beginBattle: () => {}, updateWaves: () => {}, callWaveEarly: () => {},
    sfx: () => {}, bossType: () => boss,
    removeMonster: m => { m.dead = true; },
    spawnMonster(type) { const m = { type, def: { name: type }, hp: 100, dead: false }; env.G.mons.push(m); return m; },
    setPhase(phase) { env.G.phase = phase; },
  };
  for (const type of ['skel', 'rat', 'ghoul', 'bat', 'knight', 'spider', 'ogre', 'giant', 'wraith', 'wolf', 'gargoyle', 'bomber', 'necro']) env.MON[type] = { name: type };
  vm.createContext(env);
  vm.runInContext(source, env, { filename: '64-match.js' });
  env.beginBattle(true);
  env.tick = seconds => { for (let i = 0; i < seconds; i++) { env.updateMatchClock(1); env.updateWaves(); } };
  return env;
}

function reachFirstPrep(game) {
  game.tick(40);
  assert.equal(game.G.match.state, 'prep');
  assert.equal(game.G.match.prep, 15);
}

function defeatMidBoss(game) {
  game.tick(8);
  assert.equal(game.G.match.boss, 'mid');
  assert.notEqual(game.G.match.bossEntity.type, game.bossType());
  game.G.match.bossEntity.hp = 0;
  game.G.match.bossEntity.dead = true;
  game.tick(22);
  assert.equal(game.G.match.state, 'prep');
}

test('three stages, two complete 15-second intermissions, distinct bosses and victory', () => {
  const game = createGame();
  reachFirstPrep(game);
  assert.equal(game.callWaveEarly(), false);
  game.tick(14);
  assert.equal(game.G.match.stage, 1);
  assert.equal(game.G.match.prep, 1);
  game.tick(1);
  assert.equal(game.G.match.stage, 2);
  defeatMidBoss(game);
  assert.equal(game.G.match.prep, 15);
  game.tick(14);
  assert.equal(game.G.match.stage, 2);
  game.tick(1);
  assert.equal(game.G.match.stage, 3);
  game.tick(8);
  assert.equal(game.G.match.boss, 'final');
  assert.equal(game.G.match.bossEntity.type, 'giant');
  game.G.match.bossEntity.hp = 0;
  game.tick(1);
  assert.equal(game.G.match.state, 'victory');
  assert.equal(game.G.phase, 'clear');
  assert(game.G.match.elapsed <= 180);
  const finalTime = game.G.match.elapsed;
  game.tick(10);
  assert.equal(game.G.match.elapsed, finalTime);
});

test('one reward per break: gold, power and capped healing', () => {
  for (const [index, check] of [
    [0, game => assert.equal(game.G.gold, 420)],
    [1, game => assert.equal(game.G.match.damageMul, 1.2)],
    [2, game => assert.equal(game.G.lives, 20)],
  ]) {
    const game = createGame();
    reachFirstPrep(game);
    game.G.lives = 18;
    assert.equal(game.chooseReward(-1), false);
    assert.equal(game.chooseReward(3), false);
    assert.equal(game.chooseReward(index), true);
    assert.equal(game.chooseReward(index), false);
    check(game);
  }
});

test('AI selects a reward and unattended manual choice receives a fallback', () => {
  const ai = createGame({ manual: false });
  reachFirstPrep(ai);
  ai.tick(2);
  assert.equal(ai.G.match.rewardChosen, 'power');
  const manual = createGame();
  reachFirstPrep(manual);
  manual.G.lives = 10;
  manual.tick(15);
  assert.equal(manual.G.lives, 15);
  assert.equal(manual.G.match.stage, 2);
});

test('missed miniboss deadline and escaped boss end the match', () => {
  const timeout = createGame();
  reachFirstPrep(timeout);
  timeout.tick(15);
  timeout.tick(55);
  assert.equal(timeout.G.match.state, 'defeat');
  assert.equal(timeout.G.match.failureReason, 'mid boss');
  const escaped = createGame();
  reachFirstPrep(escaped);
  escaped.tick(15 + 8);
  escaped.G.match.bossEntity.dead = true;
  escaped.tick(1);
  assert.equal(escaped.G.match.state, 'defeat');
  assert.equal(escaped.G.match.failureReason, 'boss escaped');
});

test('a miniboss defeated at the deadline can finish its death animation', () => {
  const game = createGame();
  reachFirstPrep(game);
  game.tick(15 + 54);
  const boss = game.G.match.bossEntity;
  boss.hp = 0;
  game.tick(1);
  assert.equal(game.G.match.state, 'combat');
  boss.dead = true;
  game.tick(1);
  assert.equal(game.G.match.state, 'prep');
});

test('the global 180-second deadline defeats an undefeated final boss', () => {
  const game = createGame();
  reachFirstPrep(game);
  game.tick(15);
  defeatMidBoss(game);
  game.tick(15);
  game.tick(180 - game.G.match.elapsed);
  assert.equal(game.G.match.elapsed, 180);
  assert.equal(game.G.match.remaining, 0);
  assert.equal(game.G.match.state, 'defeat');
  assert.equal(game.G.match.failureReason, 'time');
});

test('paused, terminal and invalid clock inputs never advance the countdown', () => {
  const game = createGame();
  for (const dt of [0, -1, NaN, Infinity, -Infinity]) game.updateMatchClock(dt);
  assert.equal(game.G.match.remaining, 180);
  game.G.paused = true;
  game.updateMatchClock(10);
  assert.equal(game.G.match.remaining, 180);
  game.G.paused = false;
  game.G.phase = 'defeat';
  game.updateMatchClock(10);
  assert.equal(game.G.match.remaining, 180);
});
