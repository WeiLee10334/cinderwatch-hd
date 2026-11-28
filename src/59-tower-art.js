// Turned profiles share their source geometry. The finished buildings are still
// baked into one world-material mesh each after their construction animation.
const TOWER_PALETTE = {
  limestone: C(0xb8a991), sandstone: C(0x88765f), oak: C(0x784633), paleOak: C(0xb78355),
  brass: C(0xc69a55), copper: C(0xa96947), gunmetal: C(0x47555a), jade: C(0x536f67),
  porcelain: C(0xb5d7d5), indigo: C(0x365983), blue: C(0x547ca5), red: C(0xc25239),
  wine: C(0x823b37), ice: C(0x9bdffc),
};

function towerTurning(S, profile, color, layer, options = {}) {
  const n = options.n || 16;
  const geometry = baseGeo('tower-profile:' + n + ':' + profile.join('/'), () =>
    new THREE.LatheGeometry(profile.map(([height, radius]) => new THREE.Vector2(radius, height)), n));
  S.add(geometry, { c: color, l: layer, jit: .025, smooth: true, rough: layer === L_METAL ? .35 : .8, ...options });
}

function towerPolar(angle, radius, height) {
  return [radius * Math.cos(angle), height, radius * Math.sin(angle)];
}

// Sweep a tapered, continuous spar along a spline. Transport the cross-section
// between rows so even near-vertical sections retain a stable highlight.
function towerSpar(S, knots, radii, color, layer, sides = 7) {
  const curve = new THREE.CatmullRomCurve3(knots.map(p => new THREE.Vector3(...p)));
  const rows = (knots.length - 1) * 2, rings = [];
  let side;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, center = curve.getPoint(t), tangent = curve.getTangent(t);
    if (!side) side = new THREE.Vector3(1, 0, 0);
    if (Math.abs(side.dot(tangent)) > .97) side = new THREE.Vector3(0, 1, 0);
    side.addScaledVector(tangent, -side.dot(tangent)).normalize();
    const across = new THREE.Vector3().crossVectors(tangent, side);
    const section = Math.min(knots.length - 2, Math.floor(i / 2));
    const r = lerp(radii[section], radii[section + 1], i / 2 - section);
    const ring = [];
    for (let j = 0; j < sides; j++) {
      const a = TAU * j / sides;
      const normal = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(across, Math.sin(a));
      ring.push([center.clone().addScaledVector(normal, r), normal, j / sides, t]);
    }
    rings.push(ring);
  }
  const vertex = ([p, n, u, v]) => S.v(p.x, p.y, p.z, n.x, n.y, n.z,
    color[0], color[1], color[2], u, v, layer, layer === L_METAL ? .32 : .82);
  for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) {
    const a = rings[i][j], b = rings[i][(j + 1) % sides];
    const c = rings[i + 1][(j + 1) % sides], d = rings[i + 1][j];
    vertex(a); vertex(b); vertex(c); vertex(a); vertex(c); vertex(d);
  }
}

function towerRim(S, x, y, z, radius, color, tube = .055, rotation = [HPI, 0, 0]) {
  S.add(gTorus(24, tube, 5), { c: color, p: [x, y, z], r: rotation, s: radius, l: L_METAL, rough: .3, smooth: true, jit: 0 });
}

function towerLamp(S, x, y, z, size) {
  const p = TOWER_PALETTE;
  towerTurning(S, [[0, .05], [.07, .24], [.14, .22], [.27, .33], [.32, .34], [.33, .28]],
    p.brass, L_METAL, { s: size, p: [x, y, z], n: 12 });
  S.sph(.26 * size, x, y + .29 * size, z, COL.ember, { w: 10, h: 4, sc: [1, .4, 1], emis: .65, jit: 0 });
}

// Curved two-sided fabric is divided into gores. The heavy hem and seams follow
// exactly the same surface as the body, including its dipped scalloped edges.
function towerAwning(S, point, panels, colors) {
  const p = TOWER_PALETTE, n = panels * 3;
  const start = S.P.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
    const u = i / n, u1 = (i + 1) / n, v = j / 4, v1 = (j + 1) / 4;
    S.quad(point(u, v), point(u1, v), point(u1, v1), point(u, v1),
      colors[Math.floor(i / 3) % colors.length], L_CLOTH, .9, { uvs: .6 });
  }
  S._double(start);
  for (let i = 0; i < n; i++) S.seg(point(i / n, 1), point((i + 1) / n, 1), .029, .029, p.brass, { n: 5, l: L_METAL, rough: .4 });
  for (let i = 0; i < panels; i++) for (let j = 0; j < 4; j++)
    S.seg(point(i / panels, j / 4), point(i / panels, (j + 1) / 4), .023, .018, p.paleOak, { n: 4, l: L_CLOTH });
}

function archerBlueprint(piece, mt, lvl) {
  const p = TOWER_PALETTE, H = [2, 2.7, 3.35][lvl], W = [.79, .89, .98][lvl];
  const foot = .36 + lvl * .15;
  piece('foundation', S => {
    towerTurning(S, [[0, .82], [.09, 1.00], [.19, 1.00], [.26, .81], [foot, .70], [foot, 0]], p.sandstone, L_MASON, { n: 12 });
    towerRim(S, 0, .22, 0, .87, p.brass, .035);
  });
  piece('boughs', S => {
    for (let i = 0; i < 4; i++) {
      const a = i * HPI + PI / 4;
      towerSpar(S, [towerPolar(a, .84, .14), towerPolar(a, .65, foot + .22),
        towerPolar(a - .08, .46, H * .58), towerPolar(a, .53, H * .8), towerPolar(a, W, H)],
        [.17, .16, .135, .135, .18], p.oak, L_WOOD, 8);
    }
  });
  piece('arcade', S => {
    for (let i = 0; i < 4; i++) {
      const a = i * HPI + PI / 4, b = a + HPI;
      towerSpar(S, [towerPolar(a, .50, H * .56), towerPolar(a + .20, .61, H * .77),
        towerPolar((a + b) / 2, W * .85, H - .21), towerPolar(b - .20, .61, H * .77), towerPolar(b, .50, H * .56)],
        [.09, .10, .09, .10, .09], p.paleOak, L_WOOD);
    }
  });
  piece('gallery', S => {
    towerTurning(S, [[H - .25, .58], [H - .16, W], [H - .08, W + .21], [H + .04, W + .21], [H + .10, W + .12], [H + .10, 0]], p.oak, L_WOOD);
    towerRim(S, 0, H + .02, 0, W + .20, p.brass, .04);
  });
  piece('balustrade', S => {
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8, b = (i + 1) * TAU / 8, radius = W + .1;
      S.seg(towerPolar(a, radius, H + .08), towerPolar(a, radius, H + .48), .042, .032, p.paleOak, { l: L_WOOD });
      towerSpar(S, [towerPolar(a, radius, H + .43), towerPolar((a + b) / 2, radius, H + .36), towerPolar(b, radius, H + .43)], [.028, .03, .028], p.brass, L_METAL, 5);
    }
  });
  piece('sail', S => {
    const mast = [0, H + 1.60, -.76], panels = 5;
    towerSpar(S, [[0, H + .07, -.6], [0, H + .85, -.76], mast], [.085, .065, .042], p.oak, L_WOOD);
    const point = (u, v) => {
      const x = (u * 2 - 1) * (W + .19), scallop = Math.sin(PI * panels * u) ** 2;
      return [x * (.12 + v * .88), H + 1.52 - .56 * Math.sqrt(v) + .25 * (u * 2 - 1) ** 2 * v - .09 * scallop * v,
        -.75 + v * (.65 - .36 * (u * 2 - 1) ** 2)];
    };
    towerAwning(S, point, panels, [p.red, p.wine]);
    for (const u of [0, 1]) towerSpar(S, [[(u * 2 - 1) * W * .66, H + .08, -.45], point(u, .77), point(u, 1)],
      [.045, .036, .02], p.paleOak, L_WOOD);
  });
  const bx = -W + .04, bz = -.12, bs = [.46, .53, .61][lvl];
  piece('brazier', S => towerLamp(S, bx, H + .10, bz, bs));
  if (lvl) piece('pennant', S => {
    const y = H + 1.60;
    S.seg([0, y - .2, -.76], [0, y + .38, -.76], .03, .02, p.brass, { l: L_METAL });
    clothPanel(S, { x0: 0, x1: .62, yTop: y + .34, len: .25, z: -.76, col: p.red, col2: p.brass, rag: 0, rng: makeRng(23), nx: 4, ny: 3 });
  });
  mt.flame = [bx, H + .10 + .30 * bs, bz]; mt.flameSize = bs; mt.top = H + 1.7;
  mt.archers = [[[.12, H + .1, .28]], [[-.3, H + .1, .42], [.42, H + .1, .1]],
    [[-.35, H + .1, .5], [.5, H + .1, .3], [.10, H + .1, -.12]]][lvl];
}

function bombardBlueprint(piece, mt, lvl) {
  const p = TOWER_PALETTE, H = [1.1, 1.5, 1.9][lvl], r = [.99, 1.06, 1.12][lvl];
  piece('foundation', S => towerTurning(S, [[0, r], [.08, r + .21], [.18, r + .23], [.30, r], [.30, 0]], p.sandstone, L_MASON));
  piece('casemate', S => {
    towerTurning(S, [[.22, r], [.36, r * .97], [H * .71, r * .79], [H - .04, r * .84], [H + .03, 0]], p.jade, L_METAL);
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      towerSpar(S, [towerPolar(a, r + .13, .13), towerPolar(a, r, H * .42), towerPolar(a, r * .87, H * .78), towerPolar(a, r * .92, H)],
        [.115, .11, .075, .09], p.gunmetal, L_METAL);
    }
  });
  if (lvl) piece('armour', S => {
    towerRim(S, 0, H * .55, 0, r * .89, p.copper, .056);
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6, P = towerPolar(a, r * .96, H * .55);
      S.sph(.075, ...P, p.brass, { w: 6, h: 4, l: L_METAL, rough: .3 });
    }
  });
  if (lvl) piece('drive', S => towerTurning(S, [[H - .18, r * .84], [H - .13, r * .91], [H - .09, r * .91], [H - .07, r * .84]], p.brass, L_METAL));
  piece('turntable', S => {
    towerTurning(S, [[H - .08, r * .81], [H - .04, r], [H + .03, r + .05], [H + .09, r + .02], [H + .15, r * .89], [H + .15, 0]], p.gunmetal, L_METAL);
    towerRim(S, 0, H + .05, 0, r + .02, p.brass, .04);
  });
  piece('cradle', S => {
    for (const sg of [-1, 1]) towerSpar(S, [[sg * r * .91, H + .1, -.43], [sg * r * .98, H + .27, -.08], [sg * r * .91, H + .22, .39]],
      [.09, .10, .05], p.copper, L_METAL);
  });
  piece('ammunition', S => {
    for (const x of [-.32, -.08, .16]) S.sph(.13, x, H + .23, -.7, p.gunmetal, { w: 8, h: 5, l: L_METAL, rough: .38 });
    S.sph(.13, -.18, H + .43, -.7, p.gunmetal, { w: 8, h: 5, l: L_METAL, rough: .38 });
  });
  const x = -r * .81, z = -.36, y = H + .47;
  piece('firecups', S => {
    for (const sg of lvl === 2 ? [-1, 1] : [1]) {
      S.seg([x * sg, H + .12, z], [x * sg, y, z], .065, .048, p.copper, { l: L_METAL });
      towerLamp(S, x * sg, y, z, .65);
    }
  });
  mt.flame = [x, y + .19, z]; mt.flameSize = .30 + lvl * .05;
  mt.flame2 = lvl === 2 ? [-x, y + .19, z] : null; mt.top = H + 1.6;
  mt.gun = [0, H + .15, .05]; mt.gunLen = [1.34, 1.48, 1.60][lvl]; mt.gunR = [.255, .29, .325][lvl];
}

function spireBlueprint(piece, mt, lvl) {
  const p = TOWER_PALETTE, H = [2.7, 3.4, 4.1][lvl];
  piece('dais', S => {
    towerTurning(S, [[.0, .83], [.07, .99], [.14, 1.02], [.23, .85], [.26, .81], [.30, .79], [.32, 0]], p.limestone, L_MASON);
    towerRim(S, 0, .18, 0, .93, p.brass, .035);
    towerTurning(S, [[.28, .64], [.39, .54], [.51, .32], [.51, 0]], p.jade, L_METAL);
  });
  piece('helix', S => {
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3 + .24;
      const path = [
        towerPolar(a, .79, .16), towerPolar(a + .18, .66, H * .24), towerPolar(a + .67, .40, H * .52),
        towerPolar(a + 1.38, .35, H * .70), towerPolar(a + 1.82, .57, H * .88), towerPolar(a + 2.02, .67, H + .14),
        towerPolar(a + 2.17, .48, H + .55),
      ];
      towerSpar(S, path, [.21, .19, .16, .13, .14, .10, .009], p.porcelain, L_MASON, 9);
      towerSpar(S, path.map(([x, y, z]) => [x * 1.16, y, z * 1.16]), [.06, .065, .042, .038, .037, .025, .006], p.brass, L_METAL, 5);
    }
  });
  if (lvl) piece('equator', S => {
    towerRim(S, 0, H * .48, 0, .58, p.brass, .06, [1.2, .30, .25]);
    if (lvl === 2) towerRim(S, 0, H * .58, 0, .56, p.copper, .05, [1.85, -.32, .20]);
  });
  piece('conductor', S => {
    towerTurning(S, [[.45, .21], [H * .48, .11], [H * .73, .065], [H - .25, .02]], p.jade, L_METAL);
    for (const [y, r] of [[H * .50, .17], [H * .65, .13], [H * .80, .1]])
      S.sph(r, 0, y, 0, p.ice, { h: 5, w: 8, sc: [1, 1.5, 1], emis: .22, jit: 0, rough: .25 });
  });
  mt.crystal = [0, H + .26, 0]; mt.crystalS = [.29, .32, .37][lvl]; mt.shards = [0, 2, 4][lvl];
  mt.top = H + 1.2; mt.flame = null; mt.lightAt = mt.crystal;
}

function guardBlueprint(piece, mt, lvl) {
  const p = TOWER_PALETTE, r = [.88, 1.0, 1.10][lvl], eave = [1.35, 1.55, 1.75][lvl], peak = eave + .93 + .14 * lvl;
  piece('platform', S => {
    towerTurning(S, [[0, r + .22], [.08, r + .29], [.16, r + .26], [.22, r + .11], [.22, 0]], p.sandstone, L_MASON, { s: [1, 1, .88] });
    for (const [z, h] of [[r + .01, .14], [r + .25, .07]])
      S.cyl(.43, h, 0, h / 2, z, p.limestone, { rz: .25, n: 12, l: L_MASON });
  });
  piece('pavilion', S => {
    // An open doorway faces the road; the interior remains visible behind the cloth.
    const n = 16;
    for (let i = 0; i < n; i++) {
      const a = TAU * i / n, b = TAU * (i + 1) / n;
      if (i === 3 || i === 4) continue;
      const pos = (a, t) => { const R = r * (.92 + .09 * Math.sin(t * PI) - .14 * t);
        return [Math.cos(a) * R, lerp(.22, eave, t), Math.sin(a) * R * .82]; };
      const c = i % 4 === 0 ? p.blue : p.indigo;
      for (let j = 0; j < 3; j++) S.quad(pos(a, j / 3), pos(a, (j + 1) / 3),
        pos(b, (j + 1) / 3), pos(b, j / 3), c, L_CLOTH, .93);
      if (i % 2 === 0) S.seg(pos(a, 0), pos(a, 1), .047, .035, p.paleOak, { l: L_WOOD });
    }
    for (const sign of [-1, 1]) {
      const x = sign * r * .37, z = r * .66;
      towerSpar(S, [[x * 1.26, .18, z + .12], [x, eave * .58, z + .14], [x * .76, eave * .87, z + .14], [0, eave + .02, z + .08]],
        [.077, .065, .062, .05], p.brass, L_METAL);
    }
  });
  piece('canopy', S => {
    const point = (u, v) => {
      const a = u * TAU, ridge = Math.cos(a * 8), R = (.055 + v * (r + .23)) * (1 + .035 * v * ridge);
      return [Math.cos(a) * R, peak - (peak - eave) * Math.pow(v, .65) + .064 * ridge * v,
        Math.sin(a) * R * .86 - .14 * (1 - v)];
    };
    towerAwning(S, point, 8, [p.indigo, p.blue]);
    towerTurning(S, [[0, .13], [.05, .14], [.14, .07], [.24, .02]], p.brass, L_METAL, { p: [0, peak - .04, -.14], n: 10 });
  });
  piece('shields', S => {
    for (const sign of [-1, 1]) {
      const x = sign * r * .63, z = r * .65, y = .73 + lvl * .10;
      S.sph(.27, x, y, z, p.brass, { sc: [.85, 1.2, .36], w: 10, h: 7, rough: .36, l: L_METAL });
      S.sph(.238, x, y, z + .045, p.indigo, { sc: [.85, 1.17, .3], w: 10, h: 7, l: L_CLOTH });
      S.seg([x, y - .18, z + .115], [x, y + .20, z + .115], .025, .028, p.brass, { l: L_METAL });
    }
    const crest = new Soup(), border = [[-.22,.34,0], [.22,.34,0], [.20,.02,.07], [0,-.22,.10], [-.20,.02,.07]];
    const center = [0,.12,.09];
    for (let i = 0; i < border.length; i++) {
      const a = border[i], b = border[(i + 1) % border.length];
      crest.tri(center, b, a, i % 2 ? p.blue : p.indigo, L_CLOTH, .8);
      crest.seg(a, b, .025, .025, p.brass, { l: L_METAL });
    }
    crest.sph(.066, 0,.13,.12, p.brass, { l: L_METAL, rough: .3 });
    S.merge(crest, { p: [0, eave * .62, -r * .82], ry: PI });
  });
  if (lvl === 2) piece('lances', S => {
    for (const sign of [-1, 1]) {
      const x = sign * r * .88;
      S.seg([x, .2, -.12], [x * 1.15, peak + .14, -.21], .035, .03, p.paleOak, { l: L_WOOD });
      S.cone(.09, .30, x * 1.15, peak + .25, -.21, p.brass, { n: 6, l: L_METAL });
    }
  });
  const x = r + .02, z = r * .62, h = .67 + lvl * .08, bs = .70 + lvl * .09;
  piece('torch', S => {
    towerTurning(S, [[0, .16], [.1, .18], [.16, .08], [h - .05, .05], [h, .10]], p.oak, L_WOOD, { p: [x, 0, z], n: 10 });
    towerLamp(S, x, h, z, bs);
  });
  piece('standard', S => {
    const y = peak + .44;
    S.seg([0, peak + .08, -.14], [0, y + .06, -.14], .03, .022, p.brass, { l: L_METAL });
    clothPanel(S, { x0: 0, x1: .62 + lvl * .10, yTop: y, len: .28 + lvl * .04, z: -.14, col: p.blue, col2: p.brass, rng: makeRng(14), rag: 0, nx: 4, ny: 3 });
  });
  mt.flame = [x, h + .3 * bs, z]; mt.flameSize = .34 + lvl * .13;
  mt.door = [0, 0, [1.3, 1.4, 1.5][lvl] / 2 + .45]; mt.top = lvl === 2 ? 3.4 : 2.2;
}

function snareBlueprint(piece, mt, lvl) {
  const p = TOWER_PALETTE, height = 1.75 + .34 * lvl;
  const bark = C(0x5e4837), moss = C(0x4a6945), leaf = C(0x7caf5b), sap = C(0xc5f188);
  piece('moss bed', S => {
    towerTurning(S, [[0, .86], [.08, 1.05], [.19, 1.09], [.3, .88], [.34, 0]], moss, L_MASON, { n: 12 });
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;
      towerSpar(S, [towerPolar(a, 1.18, .08), towerPolar(a + .13, .78, .26), towerPolar(a + .4, .39, .68)],
        [.025, .12, .18], bark, L_WOOD);
    }
  });
  piece('thorn bower', S => {
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4, h = height * (i % 2 ? .87 : 1);
      const stem = [towerPolar(a, .49, .22), towerPolar(a + .08, .28, h * .40), towerPolar(a + .44, .55, h * .68),
        towerPolar(a + .83, .77, h * .85), towerPolar(a + 1.12, .59, h), towerPolar(a + 1.26, .41, h + .13)];
      towerSpar(S, stem, [.23, .2, .14, .10, .057, .008], i % 2 ? bark : p.oak, L_WOOD, 8);
      S.seg(stem[2], towerPolar(a + .34, .84, h * .82), .09, .006, p.paleOak, { l: L_WOOD, n: 5 });
      S.seg(stem[3], towerPolar(a + .68, .91, h + .06), .073, .004, p.paleOak, { l: L_WOOD, n: 5 });
      for (let j = 0; j < 2 + lvl; j++) {
        const b = a + .58 + j * .15, pos = towerPolar(b, .69, h * .77 + .09 * j);
        S.ico(.20, ...pos, j % 2 ? leaf : moss, { d: 0, sc: [1.25, .45, .83], r: [.27, -b, .35], jit: .02 });
      }
    }
  });
  piece('seed lanterns', S => {
    S.sph(.32, 0, height * .65, 0, moss, { sc: [1, 1.6, 1], w: 8, h: 6 });
    for (let i = 0; i < 3 + lvl; i++) {
      const a = i * TAU / (3 + lvl);
      const bud = towerPolar(a, .28, height * .69 + .05 * Math.sin(2 * a));
      S.sph(.16, ...bud, sap, { sc: [.72, 1.8, .72], w: 7, h: 5, emis: .58, jit: 0 });
    }
  });
  mt.lightAt = [0, height * .69, 0]; mt.lightColor = [.55, 1, .30]; mt.top = height + .17;
}

function prismBlueprint(piece, mt, lvl) {
  const p = TOWER_PALETTE, lens = 1.65 + .34 * lvl, violet = C(0x9873e3), pearl = C(0xf3e4ff);
  piece('observatory steps', S => {
    towerTurning(S, [[0, .95], [.07, 1.13], [.20, 1.13], [.24, .94], [.35, .94], [.39, .78], [.39, 0]],
      p.limestone, L_MASON, { n: 8 });
    towerTurning(S, [[.38, .69], [.5, .7], [.58, .53], [.58, 0]], p.gunmetal, L_METAL, { n: 8 });
  });
  piece('optical frame', S => {
    for (const s of [-1, 1]) {
      const path = [[.76 * s, .23, 0], [.69 * s, .61, 0], [.42 * s, lens * .7, 0],
        [.65 * s, lens, 0], [.62 * s, lens + .37, 0], [.42 * s, lens + .57, 0]];
      towerSpar(S, path, [.29, .25, .17, .16, .12, .035], p.porcelain, L_MASON, 8);
      towerSpar(S, path.map(([x, y, z]) => [x, y, z + .13]), [.075, .09, .065, .045, .04, .012], p.brass, L_METAL, 6);
    }
    towerRim(S, 0, lens, 0, .54, p.brass, .11, [0, 0, 0]);
  });
  piece('split diamond', S => {
    const count = 6, tip = [0, lens + .81, 0], tail = [0, lens - .67, 0];
    for (let i = 0; i < count; i++) {
      const a = (i + .5) * TAU / count, b = a + TAU / count;
      const u = towerPolar(a, .41, lens), v = towerPolar(b, .41, lens);
      S.tri(u, tip, v, i % 3 ? violet : pearl, L_PLAIN, .20, { emis: .46 });
      S.tri(tail, u, v, i % 2 ? p.indigo : violet, L_PLAIN, .24, { emis: .22 });
    }
    for (let i = 0; i < lvl; i++) {
      const s = i ? 1 : -1, x = .79 * s, y = lens - .20;
      S.seg([.56 * s, lens - .38, .02], [x, y, .02], .07, .06, p.brass, { l: L_METAL, n: 6 });
      S.ico(.18, x, y + .17, .02, violet, { d: 0, sc: [.79, 1.95, .79], emis: .35, jit: 0 });
    }
  });
  mt.lightAt = [0, lens, 0]; mt.lightColor = [.82, .51, 1]; mt.top = lens + .81;
}
