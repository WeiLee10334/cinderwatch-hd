// Five runes are applied to towers, and enemies carry one element each.
// Generating and overcoming cycles intentionally differ (相生 / 相剋).
const ELEMENT_ORDER = ['wood', 'fire', 'earth', 'metal', 'water'];
const ELEMENTS = {
  wood:  { name: 'Wood',  color: '#77d786', rgb: [.45, 1.8, .55], motif: 8, next: 'fire',  beats: 'earth' },
  fire:  { name: 'Fire',  color: '#ff8650', rgb: [2.5, .65, .16], motif: 9, next: 'earth', beats: 'metal' },
  earth: { name: 'Earth', color: '#dfb15c', rgb: [1.8, 1.05, .3], motif: 10, next: 'metal', beats: 'water' },
  metal: { name: 'Metal', color: '#e0e9f4', rgb: [1.8, 2.0, 2.3], motif: 11, next: 'water', beats: 'wood' },
  water: { name: 'Water', color: '#70c6ff', rgb: [.35, 1.2, 2.5], motif: 12, next: 'wood',  beats: 'fire' },
};
const ELEMENT_REACTIONS = {
  'wood:fire': 'Burning Vines', 'fire:earth': 'Ash Field', 'earth:metal': 'Shatter Armor',
  'metal:water': 'Conduction', 'water:wood': 'Overgrowth',
};
function setTowerElement(tower, key) {
  if (!tower || !tower.alive || !ELEMENTS[key]) return false;
  tower.element = key; return true;
}
function monsterElement(type) {
  // Stable across runs and immediately recognizable as the same enemy type.
  let h = 0; for (const c of type) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ELEMENT_ORDER[h % ELEMENT_ORDER.length];
}
function elementStats() { return { combos: G.elementCombos || 0, damage: Math.round(G.elementDamage || 0) }; }
function elementalDamage(m, damage, tower, kind = 'element') {
  if (!m || m.dead || m.hp <= 0 || damage <= 0) return;
  hitMonster(m, damage, kind, 0, 0, tower);
}
function updateElementMonster(m) {
  if (m.dead || m.hp <= 0) return;
  if (m.elementDot && G.t >= m.elementDot.next) {
    const dot = m.elementDot;
    if (G.t >= dot.until) { m.elementDot = null; return; }
    dot.next += .5; elementalDamage(m, dot.damage, dot.tower);
  }
}
function updateAshFields() {
  const fields = G.ashFields || (G.ashFields = []);
  for (let i = fields.length - 1; i >= 0; i--) {
    const field = fields[i];
    if (G.t >= field.until) { fields.splice(i, 1); continue; }
    // Refresh a brief slow only while a ground enemy is actually in the area.
    for (const m of G.mons) if (!m.dead && m.hp > 0 && !m.fly && dist2(field.x, field.z, m.x, m.z) < field.radius * field.radius) slowMonster(m, .4, .3);
    if (G.t >= field.nextVisual) {
      field.nextVisual = G.t + .55;
      fxTimed(ELEMENTS.earth.motif, field.x, field.y + .1, field.z, field.radius * 2, field.radius * 2, 2.0, .77, .25, .66, .65, { ground: true });
    }
  }
}
function applyElementHit(m, damage, tower) {
  const key = tower.element, info = ELEMENTS[key]; if (!info) return damage;
  const enemy = ELEMENTS[m.element];
  if (enemy) { if (info.beats === m.element) damage *= 1.15; else if (enemy.beats === key) damage *= .85; }
  if ((m.shatterUntil || 0) > G.t) damage *= 1.2;
  if (key === 'metal') damage *= 1.08;
  if (key === 'earth') slowMonster(m, .16, 1.1);
  if (key === 'water') slowMonster(m, .22, 1.4);
  if (key === 'wood' || key === 'fire') {
    const tick = Math.max(1, damage * (key === 'wood' ? .08 : .11));
    const next = m.elementDot && m.elementDot.key === key ? m.elementDot.next : G.t + .5;
    m.elementDot = { key, until: G.t + 2.6, next, damage: tick, tower };
  }
  const pair = m.elementMark && m.elementMark + ':' + key;
  if (pair && ELEMENT_REACTIONS[pair] && G.t <= (m.elementMarkUntil || 0) && G.t >= (m.elementComboUntil || 0)) {
    m.elementComboUntil = G.t + 2;
    G.elementCombos = (G.elementCombos || 0) + 1;
    G.lastReaction = { name: ELEMENT_REACTIONS[pair], until: G.t + 2.4, element: key };
    const c = info.rgb, y = m.y + m.hitH;
    const grounded = !m.fly && (key === 'earth' || key === 'wood' || key === 'water');
    const size = m.def.boss ? 4.4 : 3.4;
    fxTimed(info.motif, m.x, grounded ? m.y + .12 : y, m.z, size, size, c[0] * 1.5, c[1] * 1.5, c[2] * 1.5, .93, .56, { ground: grounded });
    fxTimed(5, m.x, y, m.z, 1.35, 1.35, c[0], c[1], c[2], .74, .19);
    if (pair === 'wood:fire') {
      damage *= 1.3;
      for (const o of G.mons.slice()) if (o !== m && !o.dead && o.hp > 0 && dist2(m.x, m.z, o.x, o.z) < 2.2 * 2.2) elementalDamage(o, damage * .35, tower, 'reaction');
    } else if (pair === 'fire:earth') {
      const fields = G.ashFields || (G.ashFields = []);
      if (fields.length >= 16) fields.shift();
      fields.push({ x: m.x, y: G.B.heightAt(m.x, m.z), z: m.z, radius: 2.4, until: G.t + 3.5, nextVisual: G.t });
      updateAshFields();
    } else if (pair === 'earth:metal') {
      m.shatterUntil = G.t + 3.5; damage *= 1.25;
    } else if (pair === 'metal:water') {
      const others = G.mons.filter(o => o !== m && !o.dead && o.hp > 0 && o.vis && dist2(m.x, m.z, o.x, o.z) < 3.5 * 3.5).sort((a,b) => dist2(m.x,m.z,a.x,a.z) - dist2(m.x,m.z,b.x,b.z)).slice(0, 3);
      for (const o of others) { fxBolt([m.x, y, m.z], [o.x, o.y + o.hitH, o.z], .16, [.4, 1.1, 2.2], .045); elementalDamage(o, damage * .4, tower, 'reaction'); }
    } else if (pair === 'water:wood') {
      // Roots ground foes briefly; bosses retain the normal control resistance.
      if (!m.fly) slowMonster(m, 1, 1.1); damage *= 1.2;
    }
    m.elementMark = null; m.elementMarkUntil = 0;
  } else { m.elementMark = key; m.elementMarkUntil = G.t + 3.2; }
  return damage;
}
