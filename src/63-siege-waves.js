// A region sends its own raiders, specialists and heavy infantry through the common cave.
const SIEGE_HOSTS = {
  ashen: { raider: 'ghoul',  specialist: 'wraith', heavy: 'brute' },
  frost: { raider: 'wolf',   specialist: 'knight', heavy: 'golem' },
  fen:   { raider: 'spider', specialist: 'toad',   heavy: 'brood' },
  ember: { raider: 'wisp',   specialist: 'bomber', heavy: 'golem' },
  dunes: { raider: 'scarab', specialist: 'mummy',  heavy: 'brute' },
};

const SIEGE_PACE = [
  { hp: 1.00, speed: 1.10 },
  { hp: 1.12, speed: 1.20 },
  { hp: 1.24, speed: 1.32 },
];

const SIEGE_DIFFICULTIES = {
  normal: { lives: 24, gold: 300, bounty: .75, troopHp: .82, bossHp: .84, marchSpeed: .94,
    opening: { gold: [12, 22], power: [5, 8], ward: [1, 2] },
    rewards: { gold: [28, 48], repair: [3, 5], power: [10, 16], ward: [2, 4] } },
  hard: { lives: 16, gold: 235, bounty: .65, troopHp: 1.08, bossHp: 1.12, marchSpeed: 1.05,
    opening: { gold: [8, 16], power: [3, 6], ward: [1, 1] },
    rewards: { gold: [18, 34], repair: [2, 4], power: [7, 12], ward: [1, 3] } },
};

function buildSiegeWave(stage, difficulty = 'normal') {
  const troops = [], pace = SIEGE_PACE[stage - 1];
  const rules = SIEGE_DIFFICULTIES[difficulty], troopHp = pace.hp * rules.troopHp;
  const host = SIEGE_HOSTS[G.B.bio.key];
  function send(at, type, count, interval, sprint = 1) {
    for (let i = 0; i < count; i++) {
      troops.push({ t: at + i * interval, type, hpMul: troopHp, spdMul: pace.speed * sprint * rules.marchSpeed });
    }
  }

  function sendBoss(at, type, rank, hpMul) {
    // Long roads should bring the boss into tower range on time as well. Its guards
    // match its world speed, so they are still alongside it when it reaches the player.
    const march = Math.max(MON[type].spd * 1.18, (G.B.L - 1) / 49) * rules.marchSpeed;
    for (const [lead, escort] of [[2.25, 'knight'], [1.45, 'knight'], [.7, 'drummer']]) {
      troops.push({ t: at - lead, type: escort, hpMul: troopHp, spdMul: march / MON[escort].spd });
    }
    troops.push({ t: at, type, hpMul: hpMul * rules.bossHp, spdMul: march / MON[type].spd, boss: rank });
  }

  if (stage === 1) {
    // First show ground and air separately, then challenge both parts of the defense.
    send(2, 'skel', 6, .76);
    send(7, 'rat', 6, .38);
    send(13, 'skel', 5, .75);
    send(18, 'bat', 4, .68);
    send(23, 'ghoul', 5, .66);
    send(29, 'knight', 2, 1.05);
    send(31, 'bat', 4, .63);
    send(35, host.raider, 6, .50);
    send(38, host.specialist, 2, 1.1);
    send(41, 'skel', 6, .65);
    send(46, 'wolf', 5, .58, 1.08);
    send(51, 'knight', 3, .94);
    send(53, 'ghoul', 5, .53);
    send(58, 'bat', 5, .60);
    send(62, host.raider, 4, .48, 1.1);
    send(67, 'rat', 4, .4, 1.16);
  } else if (stage === 2) {
    send(1, 'spider', 6, .53);
    send(4, 'knight', 3, .91);
    send(6.5, 'skel', 7, .55);
    send(10, 'bat', 5, .56);
    send(13, host.raider, 5, .46);
    send(15.4, host.specialist, 2, .84);
    send(17, 'wraith', 3, .87);
    send(19, 'ghoul', 6, .56);
    send(22.7, 'necro', 1, 0);
    send(23.5, 'spider', 6, .47);
    send(26, 'wolf', 6, .51, 1.08);
    send(29, 'gargoyle', 3, .79);
    send(31, host.raider, 6, .48);
    send(33.5, host.heavy, 1, 0);
    send(35, 'bat', 5, .55);
    send(38, 'skel', 6, .58);
    send(40, 'ghoul', 3, .5);
    send(42.5, 'knight', 3, .85);
    send(44, 'wraith', 2, .76);
    sendBoss(49, bossType() === 'ogre' ? 'giant' : 'ogre', 'mid', .56);
  } else {
    send(1, host.raider, 7, .50);
    send(3, 'knight', 3, .85);
    send(4.6, 'ghoul', 5, .58);
    send(7.8, 'bat', 6, .52);
    send(9, 'wraith', 3, .72);
    send(11, host.heavy, 1, 0);
    send(12, 'drummer', 1, 0);
    send(13, 'skel', 8, .48);
    send(16, 'gargoyle', 3, .70);
    send(17.5, 'wolf', 6, .51, 1.06);
    send(20.8, host.raider, 5, .49);
    send(22.2, host.specialist, 2, .93);
    send(23.6, 'bomber', 3, .83);
    send(25.7, 'skel', 5, .50);
    send(27, 'ghoul', 5, .53);
    send(29, 'necro', 1, 0);
    send(30, host.raider, 6, .43);
    send(33, 'bat', 5, .53);
    send(35.8, host.heavy, 1, 0);
    send(37, 'wraith', 4, .65);
    send(39, 'knight', 3, .77);
    send(40.8, 'wolf', 6, .46, 1.1);
    send(43, 'skel', 5, .56);
    send(45, 'gargoyle', 3, .7);
    send(47, host.specialist, 2, .85);
    sendBoss(51, bossType(), 'final', 1.10);
  }
  // Spread out the opening probes on boss stages while keeping the main
  // assault, its drummer and the boss in a single approaching column.
  if (stage > 1) for (const troop of troops) troop.t += Math.min(troop.t * .4, 8);
  return troops.sort((a, b) => a.t - b.t);
}
