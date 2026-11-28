// Combat ends on the battlefield. Only the build interval has a deadline.
const PREP_SECONDS = 15;
const OPENING_PREP_SECONDS = 10;
const STAGE_COUNT = 3;
const COMBAT_TICK = 1 / 60;

function scheduleMatchStage(stage) {
  const M = G.match;
  M.stage = stage; M.state = 'combat'; M.combatElapsed = 0; M.prep = 0;
  M.boss = 'none'; M.bossEntity = null;
  M.attackBonus = M.reward?.kind === 'power' ? M.reward.amount : 0;
  M.shield = M.reward?.kind === 'ward' ? M.reward.amount : 0;
  M.reward = null;
  G.queue = buildSiegeWave(stage, M.difficulty);
  G.spawning = G.queue.length > 0; G.nextIn = 0; G.waveT = 0; G.k = stage;
  G.waveKills = 0; G.waveLeaks = 0; G.bossWave = false; G.bossAlive = false; G.bossDown = false;
  M.nextPreview = G.spawning ? MON[G.queue[0].type].name : '';
  UI.banner('Stage ' + stage, 2.5, false);
  sfx('horn', G.B.cave.x, G.B.cave.z, 1.1);
}

function finishMatch(outcome, reason = '') {
  const M = G.match;
  M.state = outcome; M.failureReason = reason; M.prep = 0; M.nextPreview = '';
  M.attackBonus = 0; M.shield = 0;
  G.spawning = false; G.bossAlive = false;
  setPhase(outcome === 'victory' ? 'clear' : 'defeat');
}

function grantStageReward() {
  const M = G.match, rules = SIEGE_DIFFICULTIES[M.difficulty];
  if (M.state !== 'prep' || M.reward) return;
  const ranges = M.stage === 0 ? rules.opening : rules.rewards;
  const missing = G.maxLives - G.lives;
  const available = Object.keys(ranges).filter(kind =>
    !M.rewardHistory.some(reward => reward.kind === kind) && (kind !== 'repair' || missing >= ranges.repair[0]));
  const kind = M.rewardRng.pick(available);
  let amount = M.rewardRng.int(...ranges[kind]);
  if (kind === 'gold') { G.gold += amount; UI.goldShown += amount; }
  if (kind === 'repair') { amount = Math.min(amount, missing); G.lives += amount; }
  M.reward = { kind, amount };
  M.rewardHistory.push(M.reward);
}

function clearMatchStage() {
  const M = G.match;
  if (M.state !== 'combat' || G.phase !== 'play') return;
  // Withdraw raiders directly: retreat grants no bounty and never triggers
  // splits, summons, explosions or beacon damage.
  for (const m of G.mons) if (!m.dead) removeMonster(m);
  G.queue.length = 0;
  if (M.stage === STAGE_COUNT) {
    finishMatch('victory');
  } else {
    M.state = 'prep'; M.prep = PREP_SECONDS; M.boss = 'none'; M.nextPreview = '';
    M.attackBonus = 0; M.shield = 0;
    grantStageReward();
    G.spawning = false; G.bossWave = false; G.bossAlive = false;
    UI.banner('Fortify the pass', 2.5, false);
  }
}

function skipPreparation() {
  const M = G.match;
  if (!M || M.state !== 'prep' || G.paused || UI.guide || UI.intro) return false;
  scheduleMatchStage(M.stage + 1);
  return true;
}

function beginOpeningPreparation() {
  const M = G.match;
  if (!M || M.state !== 'deployment' || G.phase !== 'play' || UI.intro) return false;
  M.state = 'prep'; M.prep = OPENING_PREP_SECONDS;
  grantStageReward();
  UI.banner('Fortify the pass', 2.5, false);
  return true;
}

function siegeBossFell(boss) {
  const M = G.match;
  if (!M || M.state !== 'combat' || boss !== M.bossEntity || boss.hp > 0) return;
  if (G.lives <= 0) { finishMatch('defeat', 'beacon'); return; }
  if (!boss.dead) finishBoss(boss);
  clearMatchStage();
}

function advanceMatch(dt, simulate) {
  if (!Number.isFinite(dt) || dt <= 0 || G.paused || UI.guide || UI.intro) return;
  const M = G.match;
  if (M?.state === 'deployment') return;
  if (!M || G.phase !== 'play') { simulate(Math.min(dt, .05)); return; }
  // The renderer runs at the display rate. Combat uses the same ticks for a
  // live match and its replay, including aiming, collisions and random rolls.
  const budget = dt + M.remainder;
  const ticks = Math.floor((budget + 1e-10) / COMBAT_TICK);
  M.remainder = Math.max(0, budget - ticks * COMBAT_TICK);
  for (let i = 0; i < ticks && G.phase === 'play'; i++) {
    const combat = M.state === 'combat';
    if (combat) M.combatElapsed += COMBAT_TICK;
    else M.prep = Math.max(0, M.prep - COMBAT_TICK);
    M.elapsed += COMBAT_TICK;
    simulate(COMBAT_TICK);
    // A killing blow may already have cleared the stage inside simulate().
    if (combat && M.state !== 'combat') continue;
    if (G.lives <= 0) {
      finishMatch('defeat', 'beacon');
    } else if (combat && M.bossEntity && M.bossEntity.hp <= 0) {
      siegeBossFell(M.bossEntity);
    } else if (combat && M.stage === 1 && !G.queue.length && !G.mons.some(m => !m.dead && m.hp > 0)) {
      clearMatchStage();
    } else if (!combat && M.prep < 1e-9) {
      scheduleMatchStage(M.stage + 1);
    }
  }
}

function beginBattle(rewardSeed = G.B.seed) {
  const difficulty = HASH.difficulty === 'hard' ? 'hard' : 'normal';
  resetDefenses(SIEGE_DIFFICULTIES[difficulty]);
  G.speed = 1; G.paused = false; G.slain = 0; G.elementCombos = 0; G.elementDamage = 0;
  G.runeNext = 0; G.lastReaction = null; G.ashFields = [];
  G.match = { difficulty, stage: 0, state: 'deployment', boss: 'none', bossEntity: null, nextPreview: '',
    combatElapsed: 0, prep: 0, elapsed: 0, remainder: 0, failureReason: '', reward: null, rewardHistory: [],
    rewardRng: makeRng(rewardSeed ^ 0x52a9b7c1), attackBonus: 0, shield: 0 };
}

function setMatchDifficulty(difficulty) {
  const M = G.match;
  if (!M || (difficulty !== 'normal' && difficulty !== 'hard') || M.state !== 'deployment' || G.towers.length) return false;
  if (difficulty !== M.difficulty) {
    M.difficulty = difficulty;
    resetDefenses(SIEGE_DIFFICULTIES[difficulty]);
  }
  return true;
}
function updateWaves() {
  const M = G.match;
  if (!M || M.state !== 'combat' || G.phase !== 'play') return;
  G.waveT = M.combatElapsed;
  while (G.queue.length && G.queue[0].t <= M.combatElapsed + 1e-9 && G.mons.length < 85) {
    const e = G.queue.shift();
    const mob = spawnMonster(e.type, { hpMul: e.hpMul, spdMul: e.spdMul, s: e.s });
    if (e.boss) {
      M.boss = e.boss; M.bossEntity = mob; G.bossWave = true;
      UI.banner((e.boss === 'mid' ? 'Mid boss: ' : 'Final boss: ') + mob.def.name, 3.2, true);
      sfx('hornBoss', G.B.cave.x, G.B.cave.z, 1.1, e.boss === 'final' ? 1 : 0);
    }
  }
  G.spawning = G.queue.length > 0;
  G.bossAlive = !!(M.bossEntity && !M.bossEntity.dead && M.bossEntity.hp > 0);
  M.nextPreview = G.spawning ? MON[G.queue[0].type].name : '';
}

function callWaveEarly() { return false; }
