// Three-minute encounter. The clock is advanced once per visible, unpaused
// frame by updateMatchClock, independently from the simulation step rate.
const MATCH_SECONDS = 180;
const MATCH_REWARDS = ['gold', 'power', 'repair'];

function scheduleMatchStage(stage) {
  const M = G.match;
  M.stage = stage; M.state = 'combat'; M.prep = 0; M.combatElapsed = 0;
  M.rewardChoices = []; M.rewardChosen = null; M.boss = 'none'; M.bossEntity = null;
  G.bossWave = false; G.bossDown = false; G.waveT = 0; G.k = stage;
  const q = [];
  function group(at, type, count, gap, hpMul = 1) {
    for (let i = 0; i < count; i++) q.push({ t: at + i * gap, type, hpMul });
  }
  if (stage === 1) {
    group(1, 'skel', 6, .65, .9); group(9, 'rat', 6, .32, 1);
    group(17, 'ghoul', 4, .6, 1); group(23, 'bat', 4, .5, 1);
    group(29, 'knight', 2, 1, .8);
  } else if (stage === 2) {
    group(1, 'spider', 6, .38, 1); group(5, 'knight', 3, .8, .9);
    // The miniboss enters farther up the road so the battle is resolved within
    // this short encounter rather than spending most of it walking from spawn.
    const mid = bossType() === 'ogre' ? 'giant' : 'ogre';
    q.push({ t: 8, type: mid, hpMul: .46, boss: 'mid', s: Math.max(G.B.cave.s + 1, G.B.L * .19) });
    group(15, 'wraith', 2, 1, .9); group(22, 'wolf', 4, .6, .9);
  } else {
    group(1, 'gargoyle', 3, .65, .85); group(4, 'bomber', 3, .65, .9);
    q.push({ t: 8, type: bossType(), hpMul: .75, boss: 'final', s: Math.max(G.B.cave.s + 1, G.B.L * .19) });
    group(18, 'necro', 1, 1, .8); group(20, 'knight', 4, .7, 1);
  }
  q.sort((a, b) => a.t - b.t);
  G.queue = q; G.spawning = true; G.nextIn = 0;
  M.nextPreview = q.length ? MON[q[0].type].name : '';
  UI.banner('Stage ' + stage, 2.5, false);
  sfx('horn', G.B.cave.x, G.B.cave.z, 1.1);
}

function chooseReward(index) {
  const M = G.match;
  if (!M || M.state !== 'prep' || !M.rewardChoices.length || !Number.isInteger(index) || index < 0 || index >= M.rewardChoices.length) return false;
  const reward = M.rewardChoices[index];
  M.rewardChoices = []; M.rewardChosen = reward;
  if (reward === 'gold') G.gold += 120;
  else if (reward === 'power') M.damageMul += .2;
  else if (reward === 'repair') G.lives = Math.min(G.maxLives, G.lives + 5);
  return true;
}

function beginIntermission() {
  const M = G.match;
  // The defeated stage's remaining enemies retreat, leaving a safe build phase.
  for (const m of G.mons) if (!m.dead) removeMonster(m);
  G.queue = []; G.spawning = false; G.bossWave = false; G.bossAlive = false;
  M.state = 'prep'; M.prep = 15; M.rewardChoices = MATCH_REWARDS.slice();
  M.rewardChosen = null; M.boss = 'none'; M.nextPreview = '';
  UI.closeMenu(); UI.banner('Enemies retreat', 2.5, false);
}

function finishMatch(outcome, reason) {
  const M = G.match;
  if (!M || M.state === 'victory' || M.state === 'defeat') return;
  M.state = outcome; M.failureReason = reason || ''; M.prep = 0; M.rewardChoices = [];
  G.spawning = false; G.queue = []; G.bossAlive = false;
  if (outcome === 'victory') setPhase('clear'); else setPhase('defeat');
}

// Called once per rendered frame with real visible, unpaused elapsed seconds.
function updateMatchClock(dt) {
  const M = G.match;
  if (!M || G.paused || G.phase !== 'play' || M.state === 'victory' || M.state === 'defeat' || !isFinite(dt) || dt <= 0) return;
  M.elapsed = Math.min(MATCH_SECONDS, M.elapsed + dt);
  M.remaining = Math.max(0, MATCH_SECONDS - M.elapsed);
  if (G.lives <= 0) { finishMatch('defeat', 'beacon'); return; }
  if (M.state === 'combat') {
    M.combatElapsed += dt;
    const boss = M.bossEntity;
    if (boss && boss.dead && boss.hp > 0) { finishMatch('defeat', 'boss escaped'); return; }
    if (M.stage === 3 && boss && boss.hp <= 0) { finishMatch('victory'); return; }
    if (M.remaining <= 0) { finishMatch('defeat', 'time'); return; }
    if (M.stage === 1 && M.combatElapsed >= 40) { beginIntermission(); return; }
    if (M.stage === 2 && boss && boss.dead && boss.hp <= 0 && M.combatElapsed >= 30) { beginIntermission(); return; }
    // A boss reduced to zero health has been defeated even while its death
    // animation is still playing; don't turn a last-second win into a loss.
    if (M.stage === 2 && M.combatElapsed >= 55 && (!boss || boss.hp > 0)) { finishMatch('defeat', 'mid boss'); return; }
  } else if (M.state === 'prep') {
    M.prep = Math.max(0, M.prep - dt);
    // AI chooses an upgrade; manual players get the full prep window to choose.
    if (M.rewardChoices.length && !UI.playerActive() && M.prep <= 13.5) chooseReward(G.lives <= G.maxLives - 5 ? 2 : 1);
    if (M.prep <= 0) { if (M.rewardChoices.length) chooseReward(G.lives <= G.maxLives - 5 ? 2 : 1); scheduleMatchStage(M.stage + 1); }
    if (M.remaining <= 0) finishMatch('defeat', 'time');
  }
}

// Keep existing construction, economy and autonomous tower-placement logic.
const _beginOriginalBattle = beginBattle;
beginBattle = function(first) {
  _beginOriginalBattle(first);
  G.speed = 1; G.paused = false; G.slain = 0; G.elementCombos = 0; G.elementDamage = 0; G.runeNext = 0; G.lastReaction = null; G.ashFields = [];
  G.match = { remaining: MATCH_SECONDS, elapsed: 0, stage: 1, combatElapsed: 0, prep: 0,
    state: 'combat', rewardChoices: [], rewardChosen: null, damageMul: 1,
    nextPreview: '', boss: 'none', bossEntity: null, failureReason: '' };
  scheduleMatchStage(1);
};

updateWaves = function() {
  const M = G.match;
  if (!M || G.phase !== 'play') return;
  if (G.lives <= 0) { finishMatch('defeat', 'beacon'); return; }
  if (M.state !== 'combat') return;
  G.waveT = M.combatElapsed;
  while (G.queue.length && G.queue[0].t <= M.combatElapsed && G.mons.length < 85) {
    const e = G.queue.shift(), mob = spawnMonster(e.type, { hpMul: e.hpMul, s: e.s });
    if (e.boss) {
      M.boss = e.boss; M.bossEntity = mob; G.bossWave = true; G.bossAlive = true;
      UI.banner((e.boss === 'mid' ? 'Mid boss: ' : 'Final boss: ') + mob.def.name, 3.2, true);
      sfx('hornBoss', G.B.cave.x, G.B.cave.z, 1.1);
    }
  }
  G.spawning = G.queue.length > 0;
  G.bossAlive = !!(M.bossEntity && !M.bossEntity.dead && M.bossEntity.hp > 0);
  M.nextPreview = G.queue.length ? MON[G.queue[0].type].name : '';
};

// Intermissions have a fixed 15-second build window; they cannot be skipped.
callWaveEarly = function() { return false; };
