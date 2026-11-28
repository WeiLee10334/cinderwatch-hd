// Each stage gets its own combat clock. Preparation uses a separate budget.
const STAGE_SECONDS = 90;
const PREP_SECONDS = 15;
const STAGE_COUNT = 3;
const COMBAT_TICK = 1 / 60;
const MATCH_SECONDS = STAGE_COUNT * STAGE_SECONDS + (STAGE_COUNT - 1) * PREP_SECONDS;

function scheduleMatchStage(stage) {
  const M = G.match;
  M.stage = stage; M.state = 'combat'; M.combatElapsed = 0; M.prep = 0;
  M.boss = 'none'; M.bossEntity = null;
  G.queue = buildSiegeWave(stage);
  G.spawning = G.queue.length > 0; G.nextIn = 0; G.waveT = 0; G.k = stage;
  G.waveKills = 0; G.waveLeaks = 0; G.bossWave = false; G.bossAlive = false; G.bossDown = false;
  M.nextPreview = G.spawning ? MON[G.queue[0].type].name : '';
  UI.banner('Stage ' + stage, 2.5, false);
  sfx('horn', G.B.cave.x, G.B.cave.z, 1.1);
}

function finishMatch(outcome, reason = '') {
  const M = G.match;
  M.state = outcome; M.failureReason = reason; M.prep = 0; M.nextPreview = '';
  if (outcome === 'victory') M.remaining = 0;
  G.spawning = false; G.bossAlive = false;
  setPhase(outcome === 'victory' ? 'clear' : 'defeat');
}

function clearMatchStage() {
  const M = G.match;
  // Withdraw raiders directly: retreat grants no bounty and never triggers
  // splits, summons, explosions or beacon damage.
  for (const m of G.mons) if (!m.dead) removeMonster(m);
  G.queue.length = 0;
  if (M.stage === STAGE_COUNT) {
    finishMatch('victory');
  } else {
    M.state = 'prep'; M.prep = PREP_SECONDS; M.boss = 'none'; M.nextPreview = '';
    M.remaining = (STAGE_COUNT - M.stage) * (STAGE_SECONDS + PREP_SECONDS);
    G.spawning = false; G.bossWave = false; G.bossAlive = false;
    UI.banner('Fortify the pass', 2.5, false);
  }
}

function siegeBossFell(boss) {
  const M = G.match;
  if (!M || M.state !== 'combat' || boss !== M.bossEntity || boss.hp > 0) return;
  if (G.lives <= 0) { finishMatch('defeat', 'beacon'); return; }
  if (!boss.dead) finishBoss(boss);
  clearMatchStage();
}

// Use the same elapsed time for the clock and the simulation at every frame
// rate. A boundary is adjudicated after combat, including hits on its last tick.
function advanceMatch(dt, simulate) {
  if (!Number.isFinite(dt) || dt <= 0 || G.paused || UI.guide || UI.intro) return;
  const M = G.match;
  if (!M || G.phase !== 'play') { simulate(Math.min(dt, .05)); return; }
  // The renderer runs at the display rate. Combat uses the same ticks for a
  // live match and its replay, including aiming, collisions and random rolls.
  const budget = dt + M.remainder;
  const ticks = Math.floor((budget + 1e-10) / COMBAT_TICK);
  M.remainder = Math.max(0, budget - ticks * COMBAT_TICK);
  for (let i = 0; i < ticks && G.phase === 'play'; i++) {
    const combat = M.state === 'combat';
    const untilBoundary = combat ? STAGE_SECONDS - M.combatElapsed : M.prep;
    const slice = Math.min(COMBAT_TICK, untilBoundary);
    const atBoundary = untilBoundary - slice < 1e-9;
    if (combat) M.combatElapsed = atBoundary ? STAGE_SECONDS : M.combatElapsed + slice;
    else M.prep = atBoundary ? 0 : M.prep - slice;
    M.elapsed = Math.min(MATCH_SECONDS, M.elapsed + slice);
    const upcoming = (STAGE_COUNT - M.stage) * (STAGE_SECONDS + PREP_SECONDS);
    M.remaining = upcoming + (combat ? STAGE_SECONDS - M.combatElapsed : M.prep - PREP_SECONDS);
    simulate(slice);
    // A killing blow may already have cleared the stage inside simulate().
    if (combat && M.state !== 'combat') continue;
    if (G.lives <= 0) {
      finishMatch('defeat', 'beacon');
    } else if (combat && M.bossEntity && M.bossEntity.dead && M.bossEntity.hp > 0) {
      finishMatch('defeat', 'boss escaped');
    } else if (combat && M.bossEntity && M.bossEntity.hp <= 0) {
      siegeBossFell(M.bossEntity);
    } else if (combat && M.stage === 1 && (atBoundary || (!G.queue.length && !G.mons.some(m => !m.dead && m.hp > 0)))) {
      clearMatchStage();
    } else if (atBoundary) {
      if (combat) finishMatch('defeat', 'uncleared');
      else scheduleMatchStage(M.stage + 1);
    }
  }
}

function beginBattle() {
  resetDefenses();
  G.speed = 1; G.paused = false; G.slain = 0; G.elementCombos = 0; G.elementDamage = 0;
  G.runeNext = 0; G.lastReaction = null; G.ashFields = [];
  G.match = { elapsed: 0, remainder: 0, remaining: MATCH_SECONDS, failureReason: '' };
  scheduleMatchStage(1);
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
      sfx('hornBoss', G.B.cave.x, G.B.cave.z, 1.1);
    }
  }
  G.spawning = G.queue.length > 0;
  G.bossAlive = !!(M.bossEntity && !M.bossEntity.dead && M.bossEntity.hp > 0);
  M.nextPreview = G.spawning ? MON[G.queue[0].type].name : '';
}

function callWaveEarly() { return false; }
