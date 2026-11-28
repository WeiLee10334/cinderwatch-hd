
const UI = (() => {
  const hudRandom = makeRng(0x51c0);
  const U = {
    ctx: null, s: 3, insetTop: 0, goldShown: 0, hurt: 0, coins: [], msg: null, hover: null, menu: null, armed: null, idle: 99, mx: -1, my: -1, inside: false,
    btns: [], hotBtn: null, press: null, gp: { sel: -1, t: 0, prev: [] , active: false }, goldBump: 0, deny: 0, hintT: 0, titleT: 0, rangeMesh: null, padMesh: null, soundRect: null, cmdRect: null, manual: false, moved: 99, focus: 0, slainBump: 0, lastSlain: 0,
    touch: false, ptrs: new Map(), gest: null, lastTap: { t: -9, x: 0, y: 0 }, waveRect: null, followRect: null, menuRect: null, wake: null, panning: false,
    hud: [], panels: [], tips: [], tip: null, keys: new Set(), sndArmed: false, vvT: 0, vvN: 0, guide: false, guidePage: 0, intro: false,
  };
  const COLR = { bg: 'rgba(9,11,17,0.86)', bg2: 'rgba(24,27,38,0.94)', bd: '#5d4c35', bdHi: '#e8b04a', tx: '#efe4cd', dim: '#a79e8a', amber: '#e8b04a', ember: '#ff8a3c', cold: '#8fc7ff', red: '#e5553c', dark: '#0b0d14', ok: '#9fd08a' };
  const _pv = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
  function proj(x, y, z) { _pv.set(x, y, z).project(R.cam); return { x: (_pv.x * .5 + .5) * R.dw, y: (1 - (_pv.y * .5 + .5)) * R.dh }; }
  U.proj = proj;
  U.playerActive = () => U.manual;
  U.setManual = on => { U.manual = !!on; if (!on) { U.menu = null; U.armed = null; } };
  U.banner = (text, dur, big) => { U.msg = { text, t: 0, dur, big }; };
  U.ping = (x, y, z, byPlayer) => { fxTimed(4, x, y + .12, z, 5, 5, byPlayer ? 1.0 : 1.5, byPlayer ? 1.4 : 1.1, byPlayer ? 1.8 : .5, .7, .55, { ground: true }); };
  U.closeMenu = () => { U.menu = null; U.armed = null; };
  const heroChoices = {
    vanguard: { name: 'Vanguard', info: '260 HP · Blocks up to three ground enemies in melee.', move:'Slam and slow nearby foes. Briefly take less damage.', mark:'✥', accent:'#eebd6e' },
    mage: { name: 'Mage', info: '104 HP · Blasts groups of ground enemies from range.', move:'Call down a star on a cluster of ground enemies.', mark:'✦', accent:'#79e3df' },
    ranger: { name: 'Elf ranger', info: '136 HP · Shoots ground and flying enemies from long range.', move:'Loose arrows at up to five ground or flying enemies.', mark:'➶', accent:'#a8dc87' },
    duelist: { name: 'Duelist', info: '158 HP · Alternates blades. Every third hit lands a heavy crossing cut.', move:'Strike three times at close range, prioritizing bosses.', mark:'⚔', accent:'#efa0bb' },
    none: { info: 'Defend with towers alone.' },
  };
  const heroOrder = ['vanguard', 'mage', 'ranger', 'duelist'];
  let skillButton, skillMark, skillName, skillState, noTargetUntil = 0;
  function moveDescription(kind) {
    return I18N.tr(HERO_CLASSES[kind].ultimate) + ' · ' + I18N.tr(heroChoices[kind].move);
  }
  function focusHero() {
    const hero = G.hero;
    if (!hero || U.intro || U.guide || matchEnded()) return;
    const point = hero.dead ? pathAt(G.B, G.B.L - 2.25, {}) : hero;
    camGrab(); CAM.za = null;
    CAM.mx = clamp(point.x, -17, 17); CAM.mz = clamp(point.z, -17, 17);
    sfx('uiClick', point.x, point.z, .6);
  }
  function useUltimate() {
    if (!U.manual || !isHeroUltimateReady()) return;
    if (castHeroUltimate()) { noTargetUntil = 0; buzz(20); }
    else { noTargetUntil = performance.now() + 1100; sfx('uiDeny', CAM.x, CAM.z, .35); }
  }
  function showUltimate(hero, preparing, right, bottom) {
    const def = heroChoices[hero.kind], charge = Math.floor(hero.charge);
    const ready = U.manual && isHeroUltimateReady();
    const name = I18N.tr(HERO_CLASSES[hero.kind].ultimate);
    const state = hero.dead ? I18N.tr('Returns in ' + Math.ceil(hero.respawn) + 's') : G.paused ? I18N.tr('Paused')
      : preparing ? I18N.tr('Prepare') : !U.manual ? 'AI · ' + charge + '%' : ready
        ? I18N.tr(performance.now() < noTargetUntil ? 'No target in range' : 'Cast now') : I18N.tr('Charge') + ' ' + charge + '%';
    const key = [name, state, charge, ready, U.touch, right, bottom].join('|');
    skillButton.hidden = false;
    if (key === skillButton.dataset.view) return;
    skillButton.dataset.view = key;
    skillButton.dataset.ready = String(ready); skillButton.setAttribute('aria-disabled', String(!ready));
    skillButton.setAttribute('aria-label', name + ' · ' + state);
    skillButton.style.right = right + 'px'; skillButton.style.bottom = bottom + 'px';
    skillButton.style.setProperty('--charge', charge + '%'); skillButton.style.setProperty('--accent', def.accent);
    skillMark.textContent = U.touch ? def.mark : 'R'; skillName.textContent = name; skillState.textContent = state;
  }
  let deploymentDialog, deck, selectedHero = 'vanguard', lastHero = 'vanguard', selectedDifficulty = 'normal';
  let manualScroll = false, drag = null, touchSlide = null, pendingSwipe = null, ignoreClickUntil = 0, settleTimer;
  function deckCard(kind) { return deck.querySelector('[data-hero="' + kind + '"]'); }
  function centerCard(card, smooth) {
    const rect = deck.getBoundingClientRect(), target = card.getBoundingClientRect();
    const left = deck.scrollLeft + target.left + target.width / 2 - rect.left - rect.width / 2;
    if (Math.abs(left - deck.scrollLeft) < .8) return;
    deck.scrollTo({left, behavior:smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant'});
  }
  function arrangeDeck() {
    const index = heroOrder.indexOf(lastHero), active = document.activeElement;
    if (deck.children[1]?.dataset.hero !== lastHero) {
      const cards = [-1, 0, 1, 2].map(delta => deckCard(heroOrder[(index + delta + heroOrder.length) % heroOrder.length]));
      deck.append(...cards);
      if (cards.includes(active)) active.focus({preventScroll:true});
    }
    centerCard(deckCard(lastHero), false);
  }
  function nearestCard() {
    const rect = deck.getBoundingClientRect(), middle = rect.left + rect.width / 2;
    let nearest = null, best = Infinity;
    for (const card of deck.children) {
      const bounds = card.getBoundingClientRect(), distance = Math.abs(bounds.left + bounds.width / 2 - middle);
      if (distance < best) { nearest = card; best = distance; }
    }
    return nearest;
  }
  function settleDeck() {
    if (!U.intro || drag?.moving || touchSlide || (selectedHero === 'none' && !manualScroll)) return;
    const card = nearestCard();
    if (manualScroll) selectedHero = lastHero = card.dataset.hero;
    else if (card.dataset.hero !== lastHero) return;
    pendingSwipe = null; manualScroll = false; translateDeployment(); arrangeDeck();
  }
  function chooseHero(kind) {
    clearTimeout(settleTimer); pendingSwipe = null; manualScroll = false; selectedHero = kind;
    if (kind !== 'none') { lastHero = kind; centerCard(deckCard(kind), true); }
    translateDeployment();
  }
  function cycleHero(delta) {
    chooseHero(heroOrder[(heroOrder.indexOf(lastHero) + delta + heroOrder.length) % heroOrder.length]);
  }
  function initDeck() {
    deck = deploymentDialog.querySelector('.hero-options');
    deck.addEventListener('wheel', e => {
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) manualScroll = true;
    }, {passive:true});
    deck.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button === 0) drag = {id:e.pointerId, start:e.clientX, left:deck.scrollLeft, moving:false};
    });
    deck.addEventListener('pointermove', e => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.start;
      if (!drag.moving && Math.abs(dx) < 6) return;
      if (!drag.moving) { drag.moving = true; deck.setPointerCapture(e.pointerId); deck.style.scrollSnapType = 'none'; }
      manualScroll = true; deck.scrollLeft = drag.left - dx;
    });
    const finishDrag = e => {
      if (!drag || drag.id !== e.pointerId) return;
      const moved = drag.moving; drag = null;
      if (moved) {
        const card = nearestCard(); deck.style.scrollSnapType = ''; ignoreClickUntil = performance.now() + 200;
        chooseHero(card.dataset.hero);
      }
    };
    deck.addEventListener('pointerup', finishDrag); deck.addEventListener('pointercancel', finishDrag);
    deck.addEventListener('touchstart', e => {
      const t = e.touches[0];
      if (e.touches.length === 1) touchSlide = {x:t.clientX, y:t.clientY, kind:nearestCard().dataset.hero};
      else touchSlide = null;
      pendingSwipe = null;
    }, {passive:true});
    deck.addEventListener('touchmove', e => {
      const t = e.touches[0];
      if (touchSlide && e.touches.length === 1 && Math.abs(t.clientX - touchSlide.x) > Math.max(8, Math.abs(t.clientY - touchSlide.y))) manualScroll = true;
    }, {passive:true});
    deck.addEventListener('touchend', e => {
      if (!touchSlide) return;
      const t = e.changedTouches[0], dx = t.clientX - touchSlide.x, dy = t.clientY - touchSlide.y;
      if (manualScroll && Math.abs(dx) > Math.max(30, Math.abs(dy))) {
        const nearest = nearestCard().dataset.hero, start = heroOrder.indexOf(touchSlide.kind);
        pendingSwipe = nearest !== touchSlide.kind ? nearest : heroOrder[(start - Math.sign(dx) + heroOrder.length) % heroOrder.length];
        selectedHero = lastHero = pendingSwipe; translateDeployment();
      }
      touchSlide = null;
    }, {passive:true});
    deck.addEventListener('touchcancel', () => { touchSlide = null; pendingSwipe = null; }, {passive:true});
    if ('onscrollend' in deck) deck.addEventListener('scrollend', settleDeck);
    else deck.addEventListener('scroll', () => { clearTimeout(settleTimer); settleTimer = setTimeout(settleDeck, 140); }, {passive:true});
    new ResizeObserver(() => { if (U.intro && deploymentDialog.open) arrangeDeck(); }).observe(deck);
  }
  U.openDeployment = () => {
    skillButton.hidden = true;
    if (!deploymentDialog) {
      if (Object.hasOwn(heroChoices, HASH.hero)) selectedHero = HASH.hero;
      selectedDifficulty = G.match?.difficulty === 'hard' ? 'hard' : 'normal';
      deploymentDialog = document.getElementById('deployment');
      if (selectedHero !== 'none') lastHero = selectedHero;
      initDeck();
      deploymentDialog.addEventListener('cancel', e => e.preventDefault());
      deploymentDialog.addEventListener('click', e => {
        const button = e.target.closest('button');
        if (!button) return;
        if (button.dataset.hero) { if (performance.now() >= ignoreClickUntil) chooseHero(button.dataset.hero); return; }
        else if (button.dataset.action === 'prev' || button.dataset.action === 'next') { cycleHero(button.dataset.action === 'next' ? 1 : -1); return; }
        else if (button.dataset.difficulty) selectedDifficulty = button.dataset.difficulty;
        else if (button.dataset.action === 'language') toggleLanguage();
        else { U.startDeployment(button.dataset.action === 'play'); return; }
        translateDeployment();
      });
    }
    for (const card of deck.children) {
      const image = card.querySelector('img');
      if (!image.hasAttribute('src')) image.src = HERO_PORTRAITS[card.dataset.hero];
    }
    U.closeMenu(); U.guide = false; U.intro = true; U.keys.clear(); U.dropTouches();
    translateDeployment();
    if (!deploymentDialog.open) deploymentDialog.showModal();
    arrangeDeck();
    deploymentDialog.querySelector('[data-action="play"]').focus({preventScroll:true});
    deploymentDialog.querySelector('.deployment-content').scrollTop = 0;
  };
  function translateDeployment() {
    for (const node of deploymentDialog.querySelectorAll('[data-copy]')) node.textContent = I18N.tr(node.dataset.copy);
    for (const node of deploymentDialog.querySelectorAll('[data-aria]')) node.setAttribute('aria-label', I18N.tr(node.dataset.aria));
    deploymentDialog.querySelector('.roster-nav output').textContent = selectedHero === 'none' ? I18N.tr('Classic') : (heroOrder.indexOf(selectedHero) + 1) + ' / ' + heroOrder.length;
    for (const button of deploymentDialog.querySelectorAll('[data-hero]')) button.setAttribute('aria-pressed', String(button.dataset.hero === selectedHero));
    for (const button of deploymentDialog.querySelectorAll('[data-difficulty]')) button.setAttribute('aria-pressed', String(button.dataset.difficulty === selectedDifficulty));
    deploymentDialog.querySelector('[data-action="language"]').textContent = I18N.lang === 'zh' ? 'English' : '繁體中文';
    deploymentDialog.querySelector('.hero-details').textContent = I18N.tr(heroChoices[selectedHero].info);
    const move = deploymentDialog.querySelector('.hero-move');
    move.hidden = selectedHero === 'none';
    move.textContent = move.hidden ? '' : moveDescription(selectedHero);
    deploymentDialog.querySelector('.difficulty-copy').textContent = I18N.tr(selectedDifficulty === 'hard' ? '235 gold · 16 beacon health · stronger enemies' : '300 gold · 24 beacon health');
    deploymentDialog.querySelector('.briefing').textContent = I18N.tr(selectedHero === 'none' ? 'Tap a pad to build. Repel three assaults and defeat both bosses.' : 'Tap a flag to build or open ground to post your hero. Heroes pursue nearby enemies and return.');
  }
  U.startDeployment = manual => {
    if (!U.intro) return;
    if (pendingSwipe) selectedHero = pendingSwipe;
    else if (manualScroll) settleDeck();
    setMatchDifficulty(selectedDifficulty); selectHero(selectedHero);
    U.setManual(manual); U.intro = false; U.idle = 0; U.titleT = 7; U.dropTouches();
    beginOpeningPreparation();
    deploymentDialog.close();
    for (const card of deck.children) card.querySelector('img').removeAttribute('src');
    audioGesture(); U.keepAwake();
  };
  U.coinFrom = (x, y, z, value) => {
    if (U.coins.length > 70) { U.goldShown += value; return; }
    const p = proj(x, y, z); U.coins.push({ sx: p.x, sy: p.y, t: 0, T: hudRandom.range(.55, .8), value, cx: p.x + hudRandom.range(-60, 60) * U.s, cy: p.y - hudRandom.range(30, 70) * U.s });
  };

  function plate(x, y, w, h, o = {}) {
    const c = U.ctx, s = U.s; x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    if (!o.passthrough) U.panels.push({x, y, w, h});
    c.fillStyle = o.bd || COLR.bd; c.fillRect(x + s, y, w - 2 * s, h); c.fillRect(x, y + s, w, h - 2 * s);
    c.fillStyle = o.bg || COLR.bg; c.fillRect(x + 2 * s, y + s, w - 4 * s, h - 2 * s); c.fillRect(x + s, y + 2 * s, w - 2 * s, h - 4 * s);
    if (o.hi) { c.fillStyle = o.hi; c.fillRect(x + 2 * s, y + s, w - 4 * s, s); }
  }
  function text(str, x, y, col, o) { return PX.text(U.ctx, I18N.tr(str), x, y, U.s, col || COLR.tx, o); }
  const tw = str => PX.measure(I18N.tr(str)) * U.s;

  function initUI() {
    document.documentElement.lang = I18N.lang === 'zh' ? 'zh-Hant' : 'en';
    skillButton = document.getElementById('hero-ultimate');
    skillMark = skillButton.querySelector('.skill-mark'); skillName = skillButton.querySelector('.skill-name'); skillState = skillButton.querySelector('.skill-state');
    // The map listens on window and document. Keep native skill taps off the map.
    for (const type of ['pointerdown','pointerup','touchstart','touchend','dblclick']) skillButton.addEventListener(type, e => e.stopPropagation());
    skillButton.addEventListener('click', () => { audioGesture(); U.keepAwake(); useUltimate(); });
    const cv = document.getElementById('hud'); U.ctx = cv.getContext('2d'); U.ctx.imageSmoothingEnabled = false;
    const mk = (seg, col) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((seg + 1) * 6), 3)); const idx = [];
      for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide }));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 6; m.seg = seg; R.scene.add(m); return m;
    };
    U.rangeMesh = mk(96, new THREE.Color(1.5, 1.15, .6)); U.padMesh = mk(40, new THREE.Color(2.2, 1.7, .9));
    U.touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    const D = () => R.dpr || 1, pos = e => [e.clientX * D(), e.clientY * D()];
    window.addEventListener('pointerdown', e => {
      if (U.intro) return;
      const [x, y] = pos(e); U.touch = e.pointerType !== 'mouse'; U.mx = x; U.my = y; U.inside = true; U.gp.active = false; U.moved = 0;
      U.ptrs.set(e.pointerId, { x, y, x0: x, y0: y });
      audioGesture();
      CAM.za = null;
      if (U.ptrs.size === 1) { const b = btnAt(x, y); U.gest = { mode: 'tap', hud: !!b || hudAt(x, y), btn: b }; U.press = b ? b.id : null; }
      else if (U.ptrs.size === 2) { const [a, b] = [...U.ptrs.values()]; U.gest = { mode: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; U.press = null; }
      e.preventDefault();
    }, { passive: false });
    window.addEventListener('pointermove', e => {
      if (U.intro) return;
      const [x, y] = pos(e), p = U.ptrs.get(e.pointerId);
      if (e.pointerType === 'mouse' || p) { U.mx = x; U.my = y; U.inside = true; U.moved = 0; U.gp.active = false; }
      if (!p) return;
      const g = U.gest;
      if (g && g.mode === 'pinch' && U.ptrs.size >= 2) {
        p.x = x; p.y = y; const [a, b] = [...U.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        camPan(cx - g.cx, cy - g.cy); camZoomAt(d / g.d, cx, cy); g.d = d; g.cx = cx; g.cy = cy; return;
      }
      if (g && g.mode === 'tap' && !g.hud && Math.hypot(x - p.x0, y - p.y0) > (U.touch ? 10 : 6) * D()) { g.mode = 'pan'; U.press = null; }
      if (g && g.mode === 'pan') camPan(x - p.x, y - p.y);
      p.x = x; p.y = y;
    });
    const up = e => {
      const p = U.ptrs.get(e.pointerId); if (!p) return; U.ptrs.delete(e.pointerId); audioGesture(); U.keepAwake();
      const g = U.gest;
      if (U.ptrs.size === 0) { if (g && g.mode === 'tap' && e.type === 'pointerup') onTap(p.x, p.y, g.btn); U.gest = null; U.press = null; if (U.touch) U.inside = false; }
      else if (g && g.mode === 'pinch') U.gest = { mode: 'pan' };
    };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    window.addEventListener('pointerleave', () => { if (!U.ptrs.size) U.inside = false; });
    document.addEventListener('mouseleave', () => { if (!U.ptrs.size) U.inside = false; });
    window.addEventListener('wheel', e => { if (U.intro) return; const [x, y] = pos(e), d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; camZoomTo(camZoomNow() * Math.exp(-clamp(d, -160, 160) * (e.ctrlKey ? .012 : .0024)), x, y, 16); e.preventDefault(); }, { passive: false });
    const stop = e => { if (!U.intro && e.cancelable) e.preventDefault(); };
    for (const ev of ['touchmove', 'touchcancel', 'dblclick', 'gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, stop, { passive: false });
    document.addEventListener('touchstart', e => {
      stop(e); const n = e.touches.length;
      if (n < U.ptrs.size) { const keys = [...U.ptrs.keys()]; for (let i = 0; i < keys.length - n; i++) U.ptrs.delete(keys[i]); if (U.ptrs.size <= 1) { const p = [...U.ptrs.values()][0]; U.gest = p ? { mode: 'tap', hud: !!btnAt(p.x, p.y) || hudAt(p.x, p.y) } : null; } }
    }, { passive: false });
    document.addEventListener('touchend', e => { audioGesture(); stop(e); if (!e.touches.length && U.ptrs.size) setTimeout(() => { if (U.ptrs.size) U.dropTouches(); }, 80); }, { passive: false });
    if (window.visualViewport) for (const ev of ['resize', 'scroll']) window.visualViewport.addEventListener(ev, fixPageZoom);
    try { AU.setMuted(localStorage.getItem('cinderwatch.muted') === '1'); AU.setMusicMuted(localStorage.getItem('cinderwatch.musicMuted') === '1'); G.best = +localStorage.getItem('cinderwatch.best') || 0; } catch (e) {}
    window.addEventListener('keyup', e => { U.keys.delete(e.code); });
    window.addEventListener('blur', () => U.keys.clear());
    window.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', e => {
      if (e.target === skillButton && (e.key === 'Enter' || e.key === ' ')) return;
      if (U.intro) {
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); cycleHero(e.key === 'ArrowRight' ? 1 : -1); return; }
        if (/^[0-4]$/.test(e.key)) {
          e.preventDefault();
          chooseHero(deploymentDialog.querySelector('[aria-keyshortcuts="' + e.key + '"]').dataset.hero);
          deploymentDialog.querySelector('[data-action="play"]').focus({preventScroll:true}); return;
        }
        if (e.key.toLowerCase() === 'c') { e.preventDefault(); U.startDeployment(false); }
        if (e.key.toLowerCase() === 'l') { e.preventDefault(); toggleLanguage(); translateDeployment(); }
        return; // Enter, Space and Tab use the dialog's focused native button.
      }
      if (matchEnded() || U.guide) {
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
        const k = e.key.toLowerCase();
        if (k === 'l') toggleLanguage();
        else if (matchEnded() && (k === 'enter' || k === ' ')) restartMatch();
        else if (U.guide && (k === 'arrowleft' || k === 'arrowright' || k === 'tab')) U.guidePage = 1 - U.guidePage;
        else if (U.guide && (k === 'escape' || k === 'h' || k === 'enter')) U.guide = false;
        e.preventDefault(); return;
      }
      if (PAN[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) { U.keys.add(e.code); e.preventDefault(); }
      if (e.repeat) return; audioGesture(); U.keepAwake(); U.touch = false;
      const k = e.key;
      if (/^[1-9]$/.test(k) && +k <= TOWER_KINDS.length) { pickKind(TOWER_KINDS[+k - 1]); e.preventDefault(); }
      else if (k === ' ' || k === 'Enter') { callWave(); e.preventDefault(); }
      else if (k === 'Escape') { if (U.guide) U.guide = false; else U.closeMenu(); }
      else if (k === 'u' || k === 'U') { const t = (U.menu && U.menu.tower) || (U.hover && U.hover.tower); if (t) { touchInput(); doUpgrade(t); } }
      else if ((k === 't' || k === 'T') && U.menu?.tower) { toggleTowerTarget(U.menu.tower); }
      else if (k === 'x' || k === 'X' || k === 'Delete' || k === 'Backspace') { const t = U.menu && U.menu.tower; if (t) { touchInput(); if (U.menu.sellArm) doSell(t); else { U.menu.sellArm = true; sfx('uiHover', t.x, t.z, .8); } } }
      else if (k === 'p' || k === 'P') { togglePause(); }
      else if ((k === 'r' || k === 'R') && !e.ctrlKey && !e.metaKey && !e.altKey) { useUltimate(); e.preventDefault(); }
      else if (k === 'q' || k === 'Q') { toggleQuality(); }
      else if (k === 'l' || k === 'L') { toggleLanguage(); }
      else if (k === 'h' || k === 'H') { openGuide(); }
      else if (k === 'Tab') { if (!G.match) cycleSpeed(); e.preventDefault(); }
      else if (k === '0') { camReset(); }
      else if (k === 'm' || k === 'M') { setMute(!AU.muted); }
      else if (k === 'b' || k === 'B') { toggleMusic(); }
      else if (k === '+' || k === '=') { camZoomBy(1.4); }
      else if (k === '-' || k === '_') { camZoomBy(1 / 1.4); }
      else if (k === 'c' || k === 'C') { toggleCommand(); }
      else if (k === 'f' || k === 'F' || k === 'Home') { camReset(); }
    });
  }
  const PAN = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], KeyA: [1, 0], KeyD: [-1, 0], KeyW: [0, 1], KeyS: [0, -1] };
  function toggleQuality() {
    R.hd = !R.hd; R.quality = 1; R.lite = 0;
    try { localStorage.setItem('cinderwatch.hd', R.hd ? '1' : '0'); } catch (e) {}
    resizeRenderer(); sfx('uiClick', CAM.x, CAM.z, .6);
  }
  function toggleLanguage() { I18N.toggle(); sfx('uiClick', CAM.x, CAM.z, .6); }
  function togglePause() { G.paused = !G.paused; sfx('uiClick', CAM.x, CAM.z, .6); }
  function cycleSpeed() { G.speed = G.speed % 3 + 1; if (G.paused) G.paused = false; sfx('uiClick', CAM.x, CAM.z, .6); }
  function soundTap() { if (AU.ready && U.sndArmed) setMute(!AU.muted); }
  U.sawMonster = type => { if (G.seen[type]) return; G.seen[type] = 1; if (MON[type].tip && U.tips.length < 4) U.tips.push(type); };
  U.keepAwake = () => { try { if (navigator.wakeLock && !document.hidden && (!U.wake || U.wake.released)) navigator.wakeLock.request('screen').then(w => { U.wake = w; }, () => {}); } catch (e) {} };
  U.dropTouches = () => { U.ptrs.clear(); U.gest = null; U.press = null; if (U.touch) U.inside = false; };
  function fixPageZoom() {
    const vv = window.visualViewport, m = document.getElementById('vp'); if (!vv || !m || Math.abs(vv.scale - 1) < .02) { U.vvN = 0; return; }
    const now = performance.now(); if (now - U.vvT < 250 || U.vvN > 12) return; U.vvT = now; U.vvN++;
    const c = 'width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
    m.setAttribute('content', c + ',shrink-to-fit=no'); setTimeout(() => { m.setAttribute('content', c); try { window.scrollTo(0, 0); } catch (e) {} resizeRenderer(); }, 40);
  }
  function toggleMusic() {
    AU.setMusicMuted(!AU.musicMuted);
    try { localStorage.setItem('cinderwatch.musicMuted', AU.musicMuted ? '1' : '0'); } catch (e) {}
  }
  function setMute(b) { AU.setMuted(b); try { localStorage.setItem('cinderwatch.muted', b ? '1' : '0'); } catch (e) {} }
  function fullscreenOK() { const d = document; return !!(d.fullscreenEnabled || d.webkitFullscreenEnabled) && !(window.navigator.standalone); }
  function isFull() { const d = document; return !!(d.fullscreenElement || d.webkitFullscreenElement); }
  function toggleFull() {
    const d = document, el = d.documentElement;
    try { if (isFull()) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => {}); } } catch (e) {}
  }
  function buzz(p) { if (U.touch && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }
  function inRect(r, x, y, min = 0) {
    if (!r) return false; const m = min * (R.dpr || 1), mw = Math.max(0, m - r.w) / 2, mh = Math.max(0, m - r.h) / 2;
    return x >= r.x - mw && x <= r.x + r.w + mw && y >= r.y - mh && y <= r.y + r.h + mh;
  }
  function btnAt(x, y) { const m = U.touch ? 44 : 0; for (const b of U.btns) if (inRect(b, x, y, m)) return b; for (const b of U.hud) if (inRect(b, x, y, m)) return b; return null; }
  function hudAt(x, y) { return inRect(U.menuRect, x, y, 0) || U.panels.some(r => inRect(r, x, y)); }
  function matchEnded() { return G.match && (G.match.state === 'victory' || G.match.state === 'defeat'); }
  function openGuide() { U.guide = true; U.guidePage = 0; U.keys.clear(); }
  function restartMatch() {
    const url = new URL(location.href), params = new URLSearchParams(url.hash.slice(1));
    if (params.has('ff') || params.has('demo') || params.has('manual') || params.has('phase')) {
      for (const key of ['ff', 'demo', 'manual', 'phase', 'k', 'cam']) params.delete(key);
      url.hash = params.toString(); history.replaceState(null, '', url);
    }
    location.reload();
  }
  function callWave() {
    if (G.match) { if (G.match.state === 'prep' && skipPreparation()) { sfx('uiClick', CAM.x, CAM.z, .8); buzz(10); } return; }
    touchInput(); if (callWaveEarly()) { sfx('uiClick', CAM.x, CAM.z, .8); buzz(10); } else sfx('uiDeny', CAM.x, CAM.z, .5);
  }
  function audioGesture() {
    if (U.intro) return;
    AU.setPaused(!!(document.hidden || G.paused || U.guide));
    AU.unlock();
  }
  function touchInput() { U.idle = 0; U.manual = true; }
  function toggleCommand() { U.setManual(!U.manual); U.idle = 0; sfx('uiClick', CAM.x, CAM.z, .8); }
  function deny() { U.deny = 1; sfx('uiDeny', CAM.x, CAM.z, .6); buzz([18, 40, 18]); }
  function doBuild(pad, kind) { touchInput(); if (buildTower(pad, kind, true)) { sfx('uiClick', pad.x, pad.z, .8); buzz(12); U.menu = null; U.armed = null; return true; } deny(); return false; }
  function doUpgrade(t) { if (upgradeTower(t, true)) { sfx('uiClick', t.x, t.z, .8); buzz(12); U.menu = null; return true; } deny(); return false; }
  function doSell(t) { if (sellTower(t)) { U.menu = null; return true; } return false; }
  function toggleTowerTarget(t) {
    if (t.kind === 'guard') return;
    touchInput(); t.focusSupport = !t.focusSupport; sfx('uiClick', t.x, t.z, .6); buzz(10);
  }
  function pickKind(kind) {
    touchInput();
    if (U.menu && U.menu.pad && !U.menu.pad.tower) { doBuild(U.menu.pad, kind); return; }
    if (U.hover && !U.hover.tower) { doBuild(U.hover.pad, kind); return; }
    if (U.gp.active && U.gp.sel >= 0 && !G.B.pads[U.gp.sel].tower) { doBuild(G.B.pads[U.gp.sel], kind); return; }
    U.armed = U.armed === kind ? null : kind; U.menu = null; sfx('uiHover', CAM.x, CAM.z, .7);
  }
  function pickPad(mx, my) {
    if (!G.B || G.phase !== 'play') return null;
    const cam = R.cam; _o.set(mx / R.dw * 2 - 1, 1 - my / R.dh * 2, -1).unproject(cam); cam.getWorldDirection(_d);
    let best = null, bd = 1e9; const slop = U.touch ? clamp(24 * (R.viewW || 40) / (R.cssW || 800), 1.55, 2.3) : 1.55;
    for (const pad of G.B.pads) {
      const top = pad.tower ? Math.min(3.4, pad.tower.mounts ? pad.tower.mounts.top : 2) : .1;
      for (let h = 0; h <= top; h += .6) {
        const t = (pad.y + h - _o.y) / _d.y, x = _o.x + _d.x * t, z = _o.z + _d.z * t, d = Math.hypot(x - pad.x, z - pad.z), r = h === 0 ? slop : slop - .55;
        if (d < r && d + h * .01 < bd) { bd = d; best = pad; }
      }
    }
    return best ? { pad: best, tower: best.tower } : null;
  }
  function onTap(x, y, held) {
    const now = performance.now();
    if (matchEnded() || U.guide) {
      const button = btnAt(x, y);
      if (button && (matchEnded() ? button.id === 'restart' : button.id === 'close-guide' || button.id === 'guide-page')) button.fn();
      return;
    }
    const b = held && inRect(held, x, y, U.touch ? 44 : 8) ? held : btnAt(x, y); if (b) { if (!b.hud) touchInput(); b.fn(); return; }
    if (hudAt(x, y)) return;
    const h = pickPad(x, y);
    if (h) {
      touchInput(); U.lastTap.t = -9;
      if (!h.tower && U.armed) { doBuild(h.pad, U.armed); return; }
      if (U.menu && U.menu.pad === h.pad) { U.menu = null; return; }
      U.menu = { pad: h.pad, tower: h.tower, t: 0, focus: 0, sel: null, sellArm: false }; U.armed = null; sfx('uiHover', h.pad.x, h.pad.z, .9); buzz(6); return;
    }
    if (U.menu || U.armed) { U.menu = null; U.armed = null; U.lastTap.t = -9; return; }
    if (U.manual && G.hero && !G.hero.dead && !G.paused && commandHeroScreen(x, y)) {
      U.idle = 0; U.lastTap.t = -9; buzz(8); return;
    }
    if (now - U.lastTap.t < 330 && Math.hypot(x - U.lastTap.x, y - U.lastTap.y) < 40 * (R.dpr || 1)) { U.lastTap.t = -9; if (CAM.man && CAM.mzoom > 1.3) camReset(); else camZoomTo(Math.max(1.9, (CAM.man ? CAM.mzoom : CAM.zoom) * 1.6), x, y); }
    else { U.lastTap.t = now; U.lastTap.x = x; U.lastTap.y = y; }
  }
  function setRing(mesh, cx, cz, radius, width) {
    const P = mesh.geometry.attributes.position, a = P.array, H = G.B.heightAt, n = mesh.seg;
    for (let i = 0; i <= n; i++) { const t = i / n * TAU, c = Math.cos(t), s = Math.sin(t); for (let k = 0; k < 2; k++) { const r = radius + (k ? width : 0), x = cx + c * r, z = cz + s * r, o = (i * 2 + k) * 3; a[o] = x; a[o + 1] = H(x, z) + .1; a[o + 2] = z; } }
    P.needsUpdate = true; mesh.visible = true;
  }
  function pollGamepad(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; let gp = null; for (const p of pads) if (p && p.connected) { gp = p; break; }
    if (!gp || !G.B || G.phase !== 'play') return;
    const st = U.gp, b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), was = i => !!st.prev[i], hit = i => b(i) && !was(i);
    let ax = (Math.abs(gp.axes[0]) > .5 ? Math.sign(gp.axes[0]) : 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), ay = (Math.abs(gp.axes[1]) > .5 ? Math.sign(gp.axes[1]) : 0) + (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
    st.t -= dt;
    if (U.intro) {
      if (!ax && !ay) st.t = 0;
      if ((ax || ay) && st.t <= 0) {
        const buttons = Array.from(deploymentDialog.querySelectorAll('button'));
        const next = buttons.indexOf(document.activeElement) + Math.sign(ax || ay);
        buttons[(next + buttons.length) % buttons.length].focus(); st.t = .24;
      }
      if (hit(0)) document.activeElement?.click();
      else if (hit(9)) U.startDeployment(true);
      for (let i = 0; i < 16; i++) st.prev[i] = b(i);
      return;
    }
    if (matchEnded() || U.guide) {
      if (matchEnded()) { if (hit(0) || hit(9)) restartMatch(); }
      else if (hit(14) || hit(15)) U.guidePage = 1 - U.guidePage;
      else if (hit(0) || hit(1)) U.guide = false;
      for (let i = 0; i < 16; i++) st.prev[i] = b(i);
      return;
    }
    if ((ax || ay) && st.t <= 0) {
      st.t = .22; st.active = true; touchInput(); audioGesture();
      if (U.menu) { const n = U.btns.length || 1; U.menu.focus = ((U.menu.focus + (ax || ay * (U.menu.cols || 1))) % n + n) % n; sfx('uiHover', CAM.x, CAM.z, .6); }
      else {
        const P = G.B.pads; if (st.sel < 0) st.sel = 0; const cur = proj(P[st.sel].x, P[st.sel].y, P[st.sel].z); let best = -1, bs = 1e9;
        P.forEach((p, i) => { if (i === st.sel) return; const q = proj(p.x, p.y, p.z), dx = q.x - cur.x, dy = q.y - cur.y, along = dx * ax + dy * ay; if (along <= 4) return; const off = Math.abs(-dx * ay + dy * ax), sc = along + off * 2.2; if (sc < bs) { bs = sc; best = i; } });
        if (best >= 0) { st.sel = best; sfx('uiHover', CAM.x, CAM.z, .6); }
      }
    }
    if (!ax && !ay) st.t = 0;
    if (hit(0)) { touchInput(); audioGesture(); st.active = true; if (st.sel < 0) st.sel = 0; if (U.menu) { const bt = U.btns[U.menu.focus]; if (bt) bt.fn(); } else { const pad = G.B.pads[st.sel]; U.menu = { pad, tower: pad.tower, t: 0, focus: 0, sel: null, sellArm: false }; sfx('uiHover', pad.x, pad.z, .9); } }
    if (hit(1)) { U.closeMenu(); touchInput(); }
    if (hit(2)) { const pad = st.sel >= 0 ? G.B.pads[st.sel] : null; if (pad && pad.tower) { touchInput(); doUpgrade(pad.tower); } }
    if (hit(3) || hit(9)) callWave();
    for (let i = 0; i < 16; i++) st.prev[i] = b(i);
  }

  function update(dt) {
    U.idle += dt; U.moved += dt; U.hurt = Math.max(0, U.hurt - dt * 1.6); U.goldBump = Math.max(0, U.goldBump - dt * 5); U.deny = Math.max(0, U.deny - dt * 3); U.titleT += dt; U.slainBump = Math.max(0, U.slainBump - dt * 4);
    if (G.slain !== U.lastSlain) { U.lastSlain = G.slain; U.slainBump = 1; }
    { const dpr = R.dpr || 1, iw = n => PX.iconSize(n)[0], m3 = PX.measure('000'); let sc = Math.max(2, Math.round(clamp(Math.min(R.cssH / 430, R.cssW / 225), 1.6, 4) * dpr));
      let st = 4; for (const [ic, v] of [['flame', G.lives], ['coin', Math.floor(U.goldShown)], ['skull', G.slain]]) st += iw(ic) + 8 + Math.max(PX.measure('' + v), m3);
      const cm = Math.max(iw('helm') + 3 + PX.measure(I18N.tr('AI commander')), PX.measure(I18N.tr(U.touch ? 'Tap a pad to play' : 'Click a pad to take over'))) + 12, minS = Math.max(2, Math.ceil(1.3 * dpr));
      while (sc > minS && (st + cm + 13) * sc + R.safe[0] + R.safe[2] > R.dw) sc--;
      U.s = sc; }
    U.panning = !!(U.gest && U.gest.mode === 'pan');
    if (AU.ready && !U.ptrs.size) U.sndArmed = true;
    if (U.keys.size) { let kx = 0, ky = 0; for (const k of U.keys) { kx += PAN[k][0]; ky += PAN[k][1]; } if (kx || ky) { CAM.za = null; camPan(kx * R.dh * .9 * dt, ky * R.dh * .9 * dt); } }
    if (U.tip) { U.tip.t += dt; if (U.tip.t > 5.2) U.tip = null; } else if (U.tips.length && U.titleT > 7.5) U.tip = { type: U.tips.shift(), t: 0 };
    if (window.visualViewport && Math.abs(window.visualViewport.scale - 1) > .02) fixPageZoom();
    pollGamepad(dt);
    if (U.menu) { U.menu.t += dt; if ((U.menu.tower && !U.menu.tower.alive) || G.phase !== 'play') U.menu = null; else if (U.menu.pad.tower !== U.menu.tower) U.menu.tower = U.menu.pad.tower; }
    if (G.phase !== 'play') { U.armed = null; U.hover = null; }
    else U.hover = (U.inside && !U.touch && !U.hotBtn && !U.panning) ? pickPad(U.mx, U.my) : null;
    if (U.goldShown > G.gold) U.goldShown = G.gold;
    if (!U.coins.length && U.goldShown < G.gold) U.goldShown = Math.min(G.gold, U.goldShown + Math.max(1, (G.gold - U.goldShown) * 6 * dt));
    const tgt = U.menu ? U.menu : (U.gp.active && U.gp.sel >= 0 && G.phase === 'play' ? { pad: G.B.pads[U.gp.sel], tower: G.B.pads[U.gp.sel].tower } : U.hover);
    if (tgt && G.B && G.phase === 'play') {
      const pad = tgt.pad, pulse = .5 + .5 * Math.sin(G.t * 5);
      setRing(U.padMesh, pad.x, pad.z, 1.5, .1); U.padMesh.material.opacity = .45 + .25 * pulse;
      let range = 0; if (tgt.tower) range = tgt.tower.range; else { const kind = (U.menu && (U.menu.sel || (U.hotBtn && U.hotBtn.kind))) || U.armed || (U.menu && U.btns[U.menu.focus] && U.gp.active && U.btns[U.menu.focus].kind) || 'archer'; range = TOWER[kind].range[0]; }
      setRing(U.rangeMesh, pad.x, pad.z, range, .07); U.rangeMesh.material.opacity = .34;
    } else { U.padMesh.visible = false; U.rangeMesh.visible = false; }
    R.canvas.style.cursor = U.panning ? 'grabbing' : (U.hotBtn || U.hover || U.hudHot) ? 'pointer' : 'default';
  }

  function draw() {
    const c = U.ctx, s = U.s, W = R.dw, H = R.dh, pad = 5 * s, LH = PX.LINE * s;
    c.clearRect(0, 0, W, H); U.btns.length = 0; U.panels.length = 0; let hot = null;
    if (U.intro) { U.hud.length = 0; U.hotBtn = null; return; }
    const pix = Math.max(1, Math.round(R.dh / R.ih));
    for (const b of G.hbars) {
      const p = proj(b.x, b.y, b.z), w = (b.boss ? 34 : b.man ? 8 : 9) * pix, h = (b.boss ? 2 : 1) * pix, x = Math.round(p.x - w / 2), y = Math.round(p.y);
      if (x < -w || x > W || y < 0 || y > H) continue;
      c.globalAlpha = b.f >= .999 ? .4 : .95;
      c.fillStyle = COLR.dark; c.fillRect(x - pix, y - pix, w + 2 * pix, h + 2 * pix);
      c.fillStyle = b.man ? '#7fb6ea' : (b.f > .5 ? '#d9a13c' : b.f > .25 ? '#e0762c' : '#e04a32'); c.fillRect(x, y, Math.max(pix, Math.round(w * b.f)), h);
      if (b.element && ELEMENTS[b.element]) { c.fillStyle = ELEMENTS[b.element].color; c.fillRect(x - 4 * pix, y - pix, 2 * pix, h + 2 * pix); }
      c.globalAlpha = 1;
      if (b.boss && !G.match) text(b.name, p.x, y - LH - 2 * pix, COLR.tx, { align: 'c', outline: COLR.dark });
    }
    const [iL, iT, iR, iB] = R.safe, Wr = W - iR, Hb = H - iB, tch = U.touch, mouse = U.inside && !tch && !U.panning;
    const over = (x, y, w, h) => mouse && U.mx >= x && U.mx <= x + w && U.my >= y && U.my <= y + h;
    const match = G.match, preparing = match?.state === 'prep', hero = G.hero;
    const stats = [['flame', '' + G.lives, U.hurt > 0 ? COLR.red : COLR.tx], ['coin', '' + Math.floor(U.goldShown), U.deny > 0 ? COLR.red : (U.goldBump > 0 ? '#ffe2a0' : COLR.tx)], ['skull', '' + G.slain, U.slainBump > .5 ? '#ffffff' : COLR.tx]];
    if (match) stats.push(['banner', Math.min(STAGE_COUNT, Math.max(1, match.stage + (preparing ? 1 : 0))) + '/' + STAGE_COUNT, COLR.amber]);
    const heroState = hero && (hero.dead ? 'Returns in ' + Math.max(0, Math.ceil(hero.respawn)) + 's' : 'HP ' + Math.ceil(hero.hp) + '/' + hero.maxHp);
    const heroLine = hero ? I18N.tr(heroChoices[hero.kind].name) + ' · ' + I18N.tr(heroState) : '';
    const bonus = match?.shield > 0 ? 'Ward ' + match.shield : match?.attackBonus > 0 ? 'Tower power +' + match.attackBonus + '%' : '';
    let wS = pad; for (const st of stats) wS += PX.iconSize(st[0])[0] * s + 2 * s + tw(st[1]) + 4 * s; wS += pad - 4 * s;
    wS = Math.max(wS, tw(heroLine) + 2 * pad, tw(bonus) + 2 * pad);
    const statH = 10 * s + pad * 2 - 2 * s, hS = statH + (hero ? LH + 4 * s : 0) + (bonus ? LH + s : 0), x0 = 5 * s + iL, y0 = 5 * s + iT + U.insetTop;
    plate(x0, y0, wS, hS, U.hurt > 0 ? { bd: COLR.red } : {});
    let x = x0 + pad; const goldPos = { x: 0, y: 0 };
    for (const st of stats) {
      const [iw, ih] = PX.iconSize(st[0]); const iy = y0 + Math.round((statH - ih * s) / 2);
      PX.icon(c, st[0], x, iy, s, st[0] === 'flame' ? .55 + .45 * (G.lives / G.maxLives) : 1); if (st[0] === 'coin') { goldPos.x = x + iw * s / 2; goldPos.y = iy + ih * s / 2; }
      x += iw * s + 2 * s; text(st[1], x, y0 + Math.round((statH - LH) / 2) + s, st[2]); x += tw(st[1]) + 4 * s;
    }
    U.hud.length = 0; U.hudHot = false;
    if (hero) {
      const rect = {id:'focus-hero', x:x0, y:y0 + statH, w:wS, h:LH + 4 * s, fn:focusHero, hud:true};
      U.hud.push(rect);
      const hovering = over(rect.x, rect.y, rect.w, rect.h);
      if (hovering) U.hudHot = true;
      text(heroLine, x0 + pad, y0 + statH, hero.dead ? COLR.ember : hovering ? COLR.amber : COLR.tx);
      c.fillStyle = '#343633'; c.fillRect(x0 + pad, y0 + statH + LH, wS - 2 * pad, 2 * s);
      c.fillStyle = COLR.ok; c.fillRect(x0 + pad, y0 + statH + LH, Math.round((wS - 2 * pad) * sat(hero.hp / hero.maxHp)), 2 * s);
    }
    if (bonus) text(bonus, x0 + pad, y0 + hS - LH - 2 * s, COLR.cold);
    const you = U.playerActive(), compact = R.cssW < 600;
    const ct = compact ? (you ? 'Manual' : 'AI') : (you ? 'You command' : 'AI commander');
    const cs = compact ? (you ? 'Watch AI' : 'Play') : tch ? (you ? 'Tap for the AI' : 'Tap a pad to play') : (you ? 'Click here for the AI' : 'Click a pad to take over');
    const ic = you ? 'hand' : 'helm', icw = PX.iconSize(ic)[0] * s, cW = Math.max(icw + 3 * s + tw(ct), tw(cs)) + pad * 2 + 2 * s;
    const xc = Wr - cW - 5 * s, g3 = 3 * s, hC = LH * 2 + pad * 2 + s;
    const yc = xc < x0 + wS + g3 ? y0 + hS + g3 : y0;
    let topH = Math.max(y0 + hS, yc + hC) - y0;
    let heading = '', subtitle = '', fraction = -1, callable = false;
    const boss = match?.state === 'combat' ? match.bossEntity : null;
    if (preparing) {
      const label = {gold:'Gold', repair:'Beacon health', power:'Tower power', ward:'Beacon ward'};
      const reward = match.reward;
      heading = reward ? I18N.tr(label[reward.kind]) + ' +' + reward.amount + (reward.kind === 'power' ? '%' : '') : I18N.tr('Fortify the pass');
      subtitle = I18N.tr('Start assault') + ' · ' + I18N.tr(Math.max(0, Math.ceil(match.prep - 1e-9)) + 's');
      callable = !G.paused;
    } else if (boss && !boss.dead && boss.hp > 0) {
      fraction = sat(boss.hp / boss.maxHp);
      heading = I18N.tr(boss.def.name) + '  ' + Math.ceil(fraction * 100) + '%';
    } else if (!match) {
      heading = 'Wave ' + Math.max(1, waveNumber());
      if (G.phase === 'play') {
        callable = !G.spawning && !G.bossWave && G.nextIn > .4;
        subtitle = callable ? (tch ? 'Tap to call · +' : 'Call now · +') + Math.round(G.nextIn * 3) : (G.mons.length + G.queue.length) + ' on the road';
      } else subtitle = G.phase === 'defeat' ? 'The fire has died' : G.phase === 'clear' ? 'Boss defeated' : 'A new pass awaits';
    }
    U.waveRect = null;
    if (heading) {
      const w = Math.max(tw(heading), tw(subtitle)) + 2 * pad + (fraction >= 0 ? 4 * s : 0);
      const h = (subtitle ? LH * 2 + s : LH + 3 * s) + 2 * pad;
      const xPanel = Math.round((iL + Wr - w) / 2);
      const fits = xPanel >= x0 + wS + g3 && xPanel + w <= xc - g3 && yc === y0;
      const y = fits ? y0 : y0 + topH + g3;
      const hovered = callable && over(xPanel, y, w, h);
      if (callable) {
        U.waveRect = {id:'wave', x:xPanel, y, w, h, fn:callWave, hud:true};
        U.hud.push(U.waveRect); if (hovered) U.hudHot = true;
      }
      plate(xPanel, y, w, h, {bd:fraction >= 0 ? '#a3584e' : hovered ? COLR.bdHi : COLR.bd, passthrough:!callable});
      const middle = xPanel + w / 2;
      text(heading, middle, y + pad - s, fraction >= 0 ? '#ffceba' : COLR.amber, {align:'c'});
      if (subtitle) text(subtitle, middle, y + pad + LH, callable ? COLR.ok : COLR.dim, {align:'c'});
      if (fraction >= 0) {
        c.fillStyle = '#482a29'; c.fillRect(xPanel + pad, y + h - 4 * s, w - 2 * pad, 2 * s);
        c.fillStyle = '#e86d51'; c.fillRect(xPanel + pad, y + h - 4 * s, Math.round((w - 2 * pad) * fraction), 2 * s);
      }
      topH = Math.max(topH, y + h - y0);
    }
    R.hudTop = y0 + topH;
    const hotC = over(xc, yc, cW, hC); U.cmdRect = { id: 'cmd', x: xc, y: yc, w: cW, h: hC, hot: hotC, fn: toggleCommand, hud: true }; U.hud.push(U.cmdRect); if (hotC) U.hudHot = true;
    plate(xc, yc, cW, hC, hotC ? { bd: COLR.bdHi, bg: COLR.bg2 } : you ? { bd: COLR.bdHi } : {});
    PX.icon(c, ic, xc + pad, yc + pad - s, s); text(ct, xc + pad + icw + 3 * s, yc + pad, you ? COLR.amber : COLR.tx); text(cs, xc + pad, yc + pad + LH + s, COLR.dim);
    const dpr = R.dpr || 1, hB = LH + pad * 2 - s, zb = tch ? Math.max(22 * s, Math.round(40 * dpr)) : hB, yB = Hb - zb - 5 * s; let tipB = null;
    const sq = (id, x, w, fn, tip, icon, on, by = yB) => {
      const r = { id, x, y: by, w, h: zb, fn, hud: true }, hot = over(x, by, w, zb), down = U.press === id, dy = down ? s : 0; U.hud.push(r); if (hot) { U.hudHot = true; tipB = { x: x + w / 2, y: by, tip }; }
      plate(x, by + dy, w, zb, hot || down ? { bd: COLR.bdHi, bg: COLR.bg2 } : on ? { bd: '#8a6a3a' } : {}); icon(x, by + dy, hot || down); return r;
    };
    const glyph = (g, col) => (x, y) => { const k = Math.max(s, Math.floor(zb / 10)); PX.text(c, g, x + zb / 2, y + Math.round(zb / 2 - 3.5 * k), k, col, { align: 'c' }); };
    const label = (t, col) => (x, y) => { const k = Math.max(s, Math.floor(zb / 15)); PX.text(c, t, x + zb / 2, y + Math.round((zb - PX.LINE * k) / 2) + k, k, col, { align: 'c' }); };
    const bars = (x, y) => { const u = zb / 18; c.fillStyle = COLR.tx; if (G.paused) { for (let i = 0; i < 4; i++) c.fillRect(Math.round(x + (6.5 + i * 1.5) * u), Math.round(y + (5 + i) * u), Math.ceil(1.5 * u), Math.round((8 - 2 * i) * u)); } else { c.fillRect(Math.round(x + 6 * u), Math.round(y + 5 * u), Math.round(2.2 * u), Math.round(8 * u)); c.fillRect(Math.round(x + 9.8 * u), Math.round(y + 5 * u), Math.round(2.2 * u), Math.round(8 * u)); } };
    const corners = (x, y) => { const u = Math.round(zb / 9), q = Math.round(zb / 5), f = isFull(); c.fillStyle = COLR.tx; for (const [ax, ay] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const cx = x + (ax ? zb - q - u : q), cy = y + (ay ? zb - q - u : q), ix = f ? (ax ? -1 : 1) : (ax ? 1 : -1), iy = f ? (ay ? -1 : 1) : (ay ? 1 : -1); c.fillRect(cx, cy, u, u); c.fillRect(cx - ix * u, cy, u, u); c.fillRect(cx, cy - iy * u, u, u); } };
    const play = G.phase === 'play' || G.phase === 'defeat', nR = (fullscreenOK() && tch ? 3 : 2), rightW = nR * zb + (nR - 1) * g3;
    let xl = 5 * s + iL;
    sq('pause', xl, zb, togglePause, G.paused ? 'Resume (P)' : 'Pause (P)', bars, G.paused); xl += zb + g3;
    if (!match) { sq('speed', xl, zb, cycleSpeed, 'Speed (Tab)', label(G.speed + 'x', G.speed > 1 ? COLR.amber : COLR.tx), G.speed > 1); xl += zb + g3; }
    { const on = AU.ready && !AU.muted, icn = on ? 'sound' : 'mute', k = Math.max(s, Math.floor(zb / 14)), [iw2, ih2] = PX.iconSize(icn), lbl = tch ? 'Tap for sound' : 'Click for sound', wl = iw2 * s + 3 * s + tw(lbl) + pad * 2;
      const wide = !AU.ready && xl + wl + g3 + 2 * (zb + g3) + rightW + 5 * s + iR <= W;
      U.soundRect = sq('sound', xl, wide ? wl : zb, soundTap, AU.ready ? (AU.muted ? 'Sound is off (M)' : 'Sound is on (M)') : 'Sound', (x, y) => { if (wide) { PX.icon(c, icn, x + pad, y + Math.round((zb - ih2 * s) / 2), s, .85); text(lbl, x + pad + iw2 * s + 3 * s, y + Math.round((zb - LH) / 2) + s, COLR.tx); } else PX.icon(c, icn, x + Math.round((zb - iw2 * k) / 2), y + Math.round((zb - ih2 * k) / 2), k, AU.ready ? 1 : .8); }, !AU.ready);
      xl += (wide ? wl : zb) + g3; }
    let controlX = xl, controlY = yB;
    function control(id, fn, tip, icon, on) {
      if (controlY === yB && controlX + zb + g3 > Wr - 5 * s - rightW) {
        controlX = 5 * s + iL; controlY -= zb + g3;
      }
      sq(id, controlX, zb, fn, tip, icon, on, controlY);
      controlX += zb + g3;
      if (controlY === yB) xl = controlX;
    }
    const musicIcon = (x, y) => {
      const key = AU.musicMuted ? 'musicOff' : 'music', [width, height] = PX.iconSize(key);
      const scale = Math.max(s, Math.floor(zb / 14));
      PX.icon(c, key, x + Math.round((zb - width * scale) / 2), y + Math.round((zb - height * scale) / 2), scale);
    };
    control('music', toggleMusic, AU.musicMuted ? 'Music is off (B)' : 'Music is on (B)', musicIcon, !AU.musicMuted);
    control('quality', toggleQuality, R.hd ? 'HD quality (Q)' : 'Classic quality (Q)', label(R.hd ? 'HD' : 'SD', R.hd ? COLR.amber : COLR.tx), R.hd);
    control('language', toggleLanguage, I18N.lang === 'zh' ? 'English (L)' : '中文 (L)', label(I18N.lang === 'zh' ? '中' : 'EN', COLR.tx), false);
    control('guide', openGuide, 'Field guide (H)', label('?', COLR.tx), U.guide);
    let xr = Wr - 5 * s - zb; const cur = camZoomNow();
    if (nR === 3) { sq('full', xr, zb, toggleFull, 'Full screen', corners, false); xr -= zb + g3; }
    sq('zin', xr, zb, () => camZoomBy(1.5), 'Zoom in (+)', glyph('+', cur < 2.99 ? COLR.tx : '#5a5448'), false); xr -= zb + g3;
    sq('zout', xr, zb, () => camZoomBy(1 / 1.5), 'Zoom out (-)', glyph('-', cur > camZoomMin() + .01 ? COLR.tx : '#5a5448'), false);
    let yUp = controlY - g3;
    if (CAM.man && play) {
      const lbl = 'Follow the fight', w = tw(lbl) + pad * 2, fits = xr - g3 - w >= xl, xf2 = fits ? xr - g3 - w : Wr - w - 5 * s, yf = fits ? yB + Math.round((zb - hB) / 2) : yB - g3 - hB, hotF = over(xf2, yf, w, hB);
      plate(xf2, yf, w, hB, hotF ? { bd: COLR.bdHi, bg: COLR.bg2 } : { bd: '#8a6a3a' }); text(lbl, xf2 + pad, yf + pad - s, COLR.tx);
      U.followRect = { id: 'follow', x: xf2, y: yf, w, h: hB, hot: hotF, fn: () => { camReset(); sfx('uiClick', CAM.x, CAM.z, .6); }, hud: true }; U.hud.push(U.followRect); if (hotF) U.hudHot = true; if (!fits) yUp = yf - g3;
    } else U.followRect = null;
    // Put the skill just above the right-hand controls, including their wrapped rows.
    if (hero && !U.menu && !U.guide && !matchEnded() && G.phase === 'play') {
      const right = Math.round((iR + 5 * s) / dpr), leftEdge = W - (151 + right) * dpr;
      let bottomEdge = yB - g3;
      for (const r of U.hud) if (r.y > H / 2 && r.x + r.w > leftEdge - g3) bottomEdge = Math.min(bottomEdge, r.y - g3);
      showUltimate(hero, preparing, right, Math.ceil((H - bottomEdge) / dpr));
      yUp = Math.min(yUp, bottomEdge - 44 * dpr - g3);
    } else skillButton.hidden = true;
    if (tipB && !tch) { const w = tw(tipB.tip) + pad * 2, x = clamp(Math.round(tipB.x - w / 2), 4 * s + iL, Wr - w - 4 * s); plate(x, tipB.y - g3 - hB, w, hB, { bd: COLR.bdHi }); text(tipB.tip, x + pad, tipB.y - g3 - hB + pad - s, COLR.tx); yUp = Math.min(yUp, tipB.y - g3 - hB - g3); }
    const wrap = (str, maxW) => { str = I18N.tr(str); const out = []; let cur2 = ''; const chinese = /[\u2e80-\u9fff]/.test(str); for (const wd of chinese ? [...str] : str.split(' ')) { const t = cur2 ? cur2 + (chinese ? '' : ' ') + wd : wd; if (cur2 && tw(t) > maxW) { out.push(cur2); cur2 = wd; } else cur2 = t; } if (cur2) out.push(cur2); return out; };
    const boxW = Wr - iL - 10 * s;
    if (G.paused) { const k = s + 1, t1 = I18N.tr('Paused'), w = PX.measure(t1) * k + pad * 4, h = PX.LINE * k + pad * 2; plate(Math.round(W / 2 - w / 2), yUp - h, w, h, { bd: COLR.bdHi }); PX.text(c, t1, W / 2, yUp - h + pad, k, COLR.amber, { align: 'c' }); yUp -= h + g3; }
    if (U.tip && !U.menu && !preparing && (!match || !MON[U.tip.type].boss)) {
      const d = MON[U.tip.type], a = sat(Math.min(U.tip.t * 4, (5.2 - U.tip.t) * 2)), head = (d.boss ? 'Boss: ' : 'New: ') + d.name, lines = wrap(d.tip, Math.min(boxW - pad * 2, 46 * 6 * s));
      let w = tw(head); for (const l of lines) w = Math.max(w, tw(l)); w += pad * 2; const h = LH * (lines.length + 1) + pad * 2 - s, x = Math.round((iL + Wr - w) / 2), y = yUp - h;
      c.globalAlpha = a; plate(x, y, w, h, { bd: d.boss ? COLR.ember : '#8a6a3a' }); text(head, x + w / 2, y + pad - s, COLR.amber, { align: 'c' }); lines.forEach((l, k) => text(l, x + w / 2, y + pad - s + (k + 1) * LH, COLR.tx, { align: 'c' })); c.globalAlpha = 1; yUp = y - g3;
    }
    for (let i = U.coins.length - 1; i >= 0; i--) {
      const q = U.coins[i]; q.t += R.frameDt; const u = sat(q.t / q.T), e = u * u * (3 - 2 * u), a = 1 - e;
      const px = a * a * q.sx + 2 * a * e * q.cx + e * e * goldPos.x, py = a * a * q.sy + 2 * a * e * q.cy + e * e * goldPos.y;
      PX.icon(c, 'coin', Math.round(px - 4 * s * .75), Math.round(py - 4 * s * .75), Math.max(2, s - 1), 1);
      if (u >= 1) { U.goldShown = Math.min(G.gold, U.goldShown + q.value); U.goldBump = 1; sfx('coin', CAM.x, CAM.z, .35, hudRandom()); U.coins.splice(i, 1); }
    }
    if (G.lastReaction && G.lastReaction.until > G.t && !U.msg && !U.guide) {
      const label = G.lastReaction.name, w = tw(label) + pad * 2, h = LH + pad * 2 - s, x = Math.round((W - w) / 2), y = y0 + topH + 4 * s;
      plate(x, y, w, h, {bd:ELEMENTS[G.lastReaction.element].color}); text(label, W / 2, y + pad - s, ELEMENTS[G.lastReaction.element].color, {align:'c'});
    }
    if (U.msg) {
      const m = U.msg; m.t += R.frameDt; const a = sat(Math.min(m.t * 3, (m.dur - m.t) * 2));
      if (m.t >= m.dur) U.msg = null; else { const msg = I18N.tr(m.text); let sc = s + (m.big ? 2 : 1); while (sc > 2 && PX.measure(msg) * sc + pad * 4 > Wr - iL - 6 * s) sc--; const w = PX.measure(msg) * sc + pad * 4, h = PX.LINE * sc + pad * 2; c.globalAlpha = a; const yb = Math.max(Math.round(H * .2), y0 + topH + 4 * s); plate(Math.round(W / 2 - w / 2), yb, w, h, { bd: m.big ? COLR.ember : COLR.bdHi, passthrough: preparing }); PX.text(c, msg, W / 2, yb + pad, sc, m.big ? '#ffd9a8' : COLR.tx, { align: 'c' }); c.globalAlpha = 1; }
    }
    U.menuRect = null;
    if (U.menu && G.phase === 'play') {
      const m = U.menu, p = proj(m.pad.x, m.pad.y + (m.tower ? Math.min(3.6, m.tower.mounts.top) : 1.2), m.pad.z), a = sat(m.t * 8), mp = 6 * s;
      const button = (bx, by, bw2, bh2, id, enabled, fn, kind, on) => {
        const ov = over(bx, by, bw2, bh2) && !U.gp.active, focused = U.gp.active && U.btns.length === m.focus;
        const b = { id, fn, kind, x: bx, y: by, w: bw2, h: bh2 }; U.btns.push(b); if (ov) hot = b; const down = U.press === id, lit = ov || focused || on || down;
        plate(bx, by + (down ? s : 0), bw2, bh2, { bg: lit ? COLR.bg2 : 'rgba(16,18,27,0.96)', bd: lit ? COLR.bdHi : (enabled ? COLR.bd : '#3a342c'), hi: lit ? 'rgba(232,176,74,0.18)' : null });
        return { lit, dy: down ? s : 0 };
      };
      const place = (wP, hP) => { const below = p.y - hP - 7 * s < y0 + topH + 2 * s && p.y + 26 * s + hP < Hb - 4 * s; return [clamp(Math.round(p.x - wP / 2), 4 * s + iL, Wr - wP - 4 * s), below ? Math.round(p.y + 26 * s) : clamp(Math.round(p.y - hP - 7 * s), Math.min(y0 + topH + 4 * s, Hb - hP - 4 * s), Hb - hP - 4 * s)]; };
      c.globalAlpha = a;
      if (!m.tower) {
        const bwid = 31 * s, bh = 35 * s, gapb = 3 * s, maxWidth = Wr - iL - 8 * s - 2 * mp;
        const cols = TOWER_KINDS.length * (bwid + gapb) - gapb <= maxWidth ? TOWER_KINDS.length : Math.min(3, Math.max(1, Math.floor((maxWidth + gapb) / (bwid + gapb))));
        const rows = Math.ceil(TOWER_KINDS.length / cols), rowW = cols * (bwid + gapb) - gapb, gridH = rows * (bh + gapb) - gapb;
        m.cols = cols;
        let lit = null; const fk = U.gp.active ? TOWER_KINDS[m.focus] : null;
        const instructions = tch ? ['Choose a tower', 'Tap one to see what it does,', 'then tap it again to build.'] : ['Choose a tower', 'Hover to inspect a tower.', 'Press 1-6 or click to build.'];
        const lines = k => (k ? [TOWER[k].name, ...TOWER[k].desc] : instructions).flatMap(line => tw(line) <= maxWidth ? [I18N.tr(line)] : wrap(line, maxWidth));
        let textW = tw('Tap again to build'), lineCount = 0;
        for (const kind of [null, ...TOWER_KINDS]) { const info = lines(kind); lineCount = Math.max(lineCount, info.length); for (const line of info) textW = Math.max(textW, tw(line)); }
        const wP = Math.max(rowW, textW) + mp * 2, hP = mp * 2 + LH + 3 * s + gridH + 4 * s + LH * lineCount + 2 * s + (tch ? LH + s : 0), [px, py] = place(wP, hP);
        U.menuRect = { x: px, y: py, w: wP, h: hP };
        plate(px, py, wP, hP); text('Build here', px + mp, py + mp - s, COLR.amber);
        const bx0 = px + Math.round((wP - rowW) / 2), by = py + mp + LH + 3 * s;
        TOWER_KINDS.forEach((kind, i) => {
          const d = TOWER[kind], can = G.gold >= d.cost[0], bx = bx0 + i % cols * (bwid + gapb), cellY = by + Math.floor(i / cols) * (bh + gapb);
          const r = button(bx, cellY, bwid, bh, 'b' + kind, can, () => { if (U.touch && m.sel !== kind) { m.sel = kind; sfx('uiHover', m.pad.x, m.pad.z, .8); } else doBuild(m.pad, kind); }, kind, m.sel === kind);
          const [iw] = PX.iconSize(d.icon); PX.icon(c, d.icon, bx + Math.round((bwid - iw * s) / 2), cellY + 6 * s + r.dy, s, can ? 1 : .45);
          if (!tch) text('' + (i + 1), bx + 3 * s, cellY + 2 * s + r.dy, COLR.dim);
          const cw2 = 8 * s + 2 * s + tw('' + d.cost[0]), cx0 = bx + Math.round((bwid - cw2) / 2);
          PX.icon(c, 'coin', cx0, cellY + bh - LH - 3 * s + r.dy, s, can ? 1 : .5); text('' + d.cost[0], cx0 + 10 * s, cellY + bh - LH - 3 * s + r.dy, can ? COLR.amber : COLR.red);
          if (r.lit) lit = kind;
        });
        const ls = lines(lit || fk), ty = by + gridH + 4 * s;
        ls.forEach((line, j) => text(line, px + mp, ty + j * LH + (j ? s : 0), j === 0 && (lit || fk) ? COLR.tx : COLR.dim));
        if (tch && m.sel) { const can = G.gold >= TOWER[m.sel].cost[0]; text(can ? 'Tap again to build' : 'Not enough gold yet', px + mp, ty + LH * lineCount + 2 * s, can ? COLR.amber : COLR.red); }
      } else {
        const t = m.tower, d = t.def, maxed = t.lvl >= 2, upc = maxed ? 0 : d.cost[t.lvl + 1], can = !maxed && G.gold >= upc && t.state === 'active', refund = Math.round(t.spent * .6), L1 = t.lvl + 1;
        const ul = maxed ? 'Max level' : 'Upgrade ' + upc, sl = m.sellArm ? 'Confirm +' + refund : 'Sell +' + refund, iw9 = 9 * s, bw3 = Math.max(tw(ul), tw(sl), tw('Confirm +' + refund)) + iw9 + 11 * s, bh = (tch ? 24 : 15) * s, by0 = Math.round((bh - LH) / 2);
        const st = t.kind === 'guard' ? d.n[t.lvl] + ' footmen · ' + d.hp[t.lvl] + ' health' : 'Range ' + d.range[t.lvl].toFixed(1) + ' · Damage ' + d.dmg[t.lvl];
        const nx = maxed ? t.kills + ' kills' : (t.kind === 'guard' ? 'Next: ' + d.n[L1] + ' footmen · ' + d.hp[L1] + ' health' : 'Next: range ' + d.range[L1].toFixed(1) + ' · damage ' + d.dmg[L1]);
        const runeNames = { wood: 'Wood', fire: 'Fire', earth: 'Earth', metal: 'Metal', water: 'Water' };
        const runeShort = I18N.lang === 'zh' ? {wood:'木',fire:'火',earth:'土',metal:'金',water:'水'} : {wood:'Wd',fire:'Fi',earth:'Ea',metal:'Me',water:'Wa'};
        const runeTips = {wood:'Wood: poison',fire:'Fire: burn',earth:'Earth: slow',metal:'Metal: bonus damage',water:'Water: slow'};
        const comboTips = {wood:'Wood > Fire: Burn',fire:'Fire > Earth: Ash',earth:'Earth > Metal: Shatter',metal:'Metal > Water: Chain',water:'Water > Wood: Bind'};
        const activeRune = t.element in runeNames ? t.element : 'wood';
        const runeW = 25 * s, runeGap = 2 * s, runeRowW = runeW * 5 + runeGap * 4, runeH = (tch ? 22 : 17) * s;
        const wP = Math.max(bw3 * 2 + 3 * s, tw(d.name) + 26 * s, tw(st), tw(nx), runeRowW, tw(comboTips[activeRune])) + mp * 2;
        const targetH = t.kind === 'guard' ? 0 : (tch ? 23 : 16) * s;
        const hP = mp * 2 + LH * 6 + 12 * s + bh + runeH + (targetH ? targetH + 3 * s : 0), [px, py] = place(wP, hP);
        U.menuRect = { x: px, y: py, w: wP, h: hP };
        plate(px, py, wP, hP); text(d.name, px + mp, py + mp - s, COLR.amber);
        for (let i = 0; i < 3; i++) PX.icon(c, i <= t.lvl ? 'star' : 'starEmpty', px + wP - mp - (3 - i) * 6 * s, py + mp, s);
        text(st, px + mp, py + mp + LH + s, COLR.tx); text(nx, px + mp, py + mp + LH * 2 + 2 * s, maxed ? COLR.dim : COLR.ok);
        const by = py + mp + LH * 3 + 6 * s, bwf = Math.floor((wP - mp * 2 - 3 * s) / 2);
        let r = button(px + mp, by, bwf, bh, 'up', can, () => doUpgrade(t), null, false);
        PX.icon(c, 'upgrade', px + mp + 4 * s, by + by0 + r.dy, s, can ? 1 : .4); text(ul, px + mp + 4 * s + iw9 + 3 * s, by + by0 + r.dy, can ? COLR.tx : (maxed ? COLR.dim : COLR.red));
        r = button(px + mp + bwf + 3 * s, by, bwf, bh, 'sell', true, () => { if (!m.sellArm) { m.sellArm = true; sfx('uiHover', t.x, t.z, .8); } else { buzz(16); doSell(t); } }, null, m.sellArm);
        PX.icon(c, 'sell', px + mp + bwf + 7 * s, by + by0 + r.dy, s); text(sl, px + mp + bwf + 7 * s + iw9 + 3 * s, by + by0 + r.dy, m.sellArm ? COLR.ember : COLR.tx);
        const ry = by + bh + 3 * s;
        text(runeTips[activeRune], px + mp, ry, ELEMENTS[activeRune].color);
        const rrY = ry + LH + 2 * s, rrX = px + Math.round((wP - runeRowW) / 2);
        ELEMENT_ORDER.forEach((key, i) => {
          const bx = rrX + i * (runeW + runeGap), chosen = key === activeRune;
          const br = button(bx, rrY, runeW, runeH, 'rune-' + key, true, () => { touchInput(); setTowerElement(t, key); sfx('uiClick', t.x, t.z, .6); }, null, chosen);
          text(runeShort[key], bx + runeW / 2, rrY + Math.round((runeH - LH) / 2) + br.dy, ELEMENTS[key].color, { align: 'c' });
        });
        text(comboTips[activeRune], px + mp, rrY + runeH + 2 * s, COLR.dim);
        text('Damage dealt: ' + Math.round(t.dealt || 0), px + mp, rrY + runeH + LH + 3 * s, COLR.dim);
        if (targetH) {
          const targetY = py + hP - mp - targetH;
          const target = button(px + mp, targetY, wP - mp * 2, targetH, 'target', true, () => toggleTowerTarget(t), null, t.focusSupport);
          const label = I18N.tr(t.focusSupport ? 'Target: support' : 'Target: front') + (tch ? '' : ' (T)');
          text(label, px + wP / 2, targetY + Math.round((targetH - LH) / 2) + target.dy, t.focusSupport ? COLR.amber : COLR.tx, {align:'c'});
        }
      }
      c.globalAlpha = 1;
    }
    if (U.guide && match && match.state !== 'victory' && match.state !== 'defeat') {
      const source = U.guidePage === 0
        ? ['Heroes and stages', ...(hero ? [I18N.tr(heroChoices[hero.kind].name) + ' · ' + I18N.tr(heroChoices[hero.kind].info), moveDescription(hero.kind), 'Heroes pursue near their post. Tap their health bar to find them.', 'Hits build charge. When full, tap the skill or press R. Fallen heroes return to the gate after 10s.'] : ['Defend with towers alone.']), 'Clear the first assault. Defeat the bosses in stages 2 and 3.', 'A boss breach ends the match. A fallen boss sends its escorts into retreat.', 'Build for 10s at the start and 15s between stages. Tap the prep panel to attack early.', 'All three preparations grant different rewards. Tower power and beacon ward last one stage.']
        : ['Runes and tactics', 'Drummers within 4.5 units cut direct boss damage by 25%.', 'Use splash on the drummer or a counter rune on the boss.', 'Support targeting picks drummers, then necromancers.', 'Tap a tower to change its rune for free.', 'Wood: poison · Fire: burn', 'Earth: slow · Metal: bonus damage', 'Water: slow · enemy colors show elements', 'Hit the same enemy in order within 3s:', 'Wood > Fire > Earth > Metal > Water > Wood', 'Counters deal 15% more damage:', 'Wood > Earth > Water > Fire > Metal > Wood', 'Bosses resist slowing effects.'];
      const w = Math.min(Wr - iL - 12 * s, 210 * s), closeH = (tch ? 23 : 17) * s;
      let gs = s, lines = [];
      const makeLines = scale => { const out = []; for (const entry of source) { const str = I18N.tr(entry), chinese = /[\u2e80-\u9fff]/.test(str); let line = ''; for (const part of chinese ? [...str] : str.split(' ')) { const next = line ? line + (chinese ? '' : ' ') + part : part; if (line && PX.measure(next) * scale > w - pad * 2) { out.push(line); line = part; } else line = next; } if (line) out.push(line); } return out; };
      lines = makeLines(gs); while (gs > 1 && pad * 3 + lines.length * PX.LINE * gs + closeH > H - 6 * s) { gs--; lines = makeLines(gs); }
      const glh = PX.LINE * gs, h = pad * 3 + lines.length * glh + closeH, x = Math.round((iL + Wr - w) / 2), y = Math.max(3 * s, Math.round((H - h) / 2));
      c.fillStyle = 'rgba(4,7,12,.65)'; c.fillRect(0, 0, W, H); plate(x, y, w, h, {bd:COLR.bdHi, bg:COLR.bg2});
      lines.forEach((line, i) => PX.text(c, line, x + pad, y + pad + i * glh, gs, i === 0 ? COLR.amber : COLR.tx));
      const cx = x + pad, cy = y + pad * 2 + lines.length * glh, cw = Math.floor((w - 3 * pad) / 2);
      U.menuRect = {x:0, y:0, w:W, h:H}; U.hud.length = 0; U.btns.length = 0;
      hot = null;
      const guideButton = (id, x, caption, fn) => {
        const hover = over(x, cy, cw, closeH);
        plate(x, cy, cw, closeH, {bd:COLR.bdHi, bg:hover ? COLR.bg2 : COLR.bg});
        let bs = s; while (bs > 1 && PX.measure(I18N.tr(caption)) * bs > cw - 4 * s) bs--;
        PX.text(c, I18N.tr(caption), x + cw / 2, cy + Math.round((closeH - PX.LINE * bs) / 2), bs, COLR.amber, {align:'c'});
        const button = {id, x, y:cy, w:cw, h:closeH, fn}; U.btns.push(button); if (hover) hot = button;
      };
      guideButton('guide-page', cx, U.guidePage ? 'Heroes and stages' : 'Runes and tactics', () => { U.guidePage = 1 - U.guidePage; });
      guideButton('close-guide', cx + cw + pad, 'Close guide', () => { U.guide = false; });
    }
    if (match && (match.state === 'victory' || match.state === 'defeat')) {
      c.fillStyle = 'rgba(4,7,12,.64)'; c.fillRect(0, 0, W, H);
      const reasons = {beacon:'The beacon fell', 'boss escaped':'A boss escaped'};
      const lines = [match.state === 'victory' ? 'Victory' : 'Defeat'];
      if (match.state === 'defeat' && reasons[match.failureReason]) lines.push(reasons[match.failureReason]);
      lines.push('Enemies defeated: ' + G.slain, 'Element reactions: ' + (G.elementCombos || 0), 'Reaction damage: ' + Math.round(G.elementDamage || 0));
      const w = Math.min(Wr - iL - 12 * s, Math.max(118 * s, ...lines.map(v => tw(v) + pad * 4)));
      const buttonH = (tch ? 23 : 18) * s, h = pad * 3 + LH * lines.length + buttonH + 6 * s, x = Math.round((iL + Wr - w) / 2), y = Math.round((H - h) / 2);
      plate(x, y, w, h, {bd:COLR.bdHi, bg:COLR.bg2});
      lines.forEach((line, i) => text(line, x + w / 2, y + pad + i * LH, i === 0 ? COLR.amber : COLR.tx, {align:'c'}));
      const ry = y + pad * 2 + LH * lines.length, rx = x + pad, rw = w - 2 * pad, hov = over(rx, ry, rw, buttonH);
      plate(rx, ry, rw, buttonH, {bd:COLR.bdHi, bg:hov ? 'rgba(65,48,28,.98)' : COLR.bg});
      text('Play again', x + w / 2, ry + Math.round((buttonH - LH) / 2), COLR.amber, {align:'c'});
      const b = {id:'restart', x:rx, y:ry, w:rw, h:buttonH, fn:restartMatch};
      U.menuRect = {x:0, y:0, w:W, h:H}; U.hud.length = 0; U.btns.length = 0; U.btns.push(b); hot = hov ? b : null;
    }
    if (hot !== U.hotBtn && hot) sfx('uiHover', CAM.x, CAM.z, .5);
    U.hotBtn = hot;
    if (U.armed && mouse && G.phase === 'play') { const l = TOWER[U.armed].name + ': click a pad', w = tw(l) + pad * 2; const xx = clamp(U.mx + 10 * s, 2 * s, W - w - 2 * s), yy = clamp(U.my + 10 * s, 2 * s, H - LH - pad * 2); plate(xx, yy, w, LH + pad * 2 - s, { bd: COLR.bdHi }); text(l, xx + pad, yy + pad - s, COLR.tx); }
    if (U.titleT < 7 && !U.menu) {
      const a = sat(Math.min((U.titleT - .4) * 1.5, (6.6 - U.titleT) * 1.2));
      if (a > 0) {
        const sc = s * 2, t1 = 'Cinderwatch', full = I18N.tr(G.B.bio.name) + ' · ' + I18N.tr('The commander plays until you take over.'), t2 = tw(full) + pad * 4 > Wr - iL - 6 * s ? [G.B.bio.name, 'The commander plays', 'until you take over.'] : [full]; if (G.best > 5) t2.push('Best run: wave ' + G.best);
        let w = PX.measure(t1) * sc; for (const l of t2) w = Math.max(w, tw(l)); w += pad * 4; const h = PX.LINE * sc + LH * t2.length + pad * 2 + 2 * s, yy = Hb - h - 12 * s - zb;
        c.globalAlpha = a; plate(Math.round(W / 2 - w / 2), yy, w, h); PX.text(c, t1, W / 2, yy + pad, sc, '#ffd9a8', { align: 'c' }); t2.forEach((l, k) => text(l, W / 2, yy + pad + PX.LINE * sc + s + k * LH, k === 0 && t2.length > 1 ? COLR.tx : COLR.dim, { align: 'c' })); c.globalAlpha = 1;
      }
    }
    if (HASH.fps) { text(R.fpsText || '', 6 * s + iL, Hb - 30 * s, COLR.ok, { outline: COLR.dark }); }
  }
  U.init = initUI; U.update = update; U.draw = draw;
  return U;
})();
