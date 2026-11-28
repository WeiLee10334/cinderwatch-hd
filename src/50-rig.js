
let RIG_CAPTURE = null;
class PartBatch {
  constructor(build, cap, o = {}) {
    const S = new Soup(); build(S); const geo = S.build();
    this.cap = cap; this.n = 0;
    const m = this.mesh = new THREE.InstancedMesh(geo, MAT.inst, cap);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.flash = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); this.flash.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aFlash', this.flash);
    m.frustumCulled = false; m.castShadow = o.shadow !== false; m.receiveShadow = true; m.count = 0;
    this.rad = o.rad || .1;
    R.scene.add(m); PartBatch.all.push(this);
  }
  put(mat, flash = 0, tint = null) {
    if (RIG_CAPTURE) { RIG_CAPTURE(this, mat, tint); return; }
    if (this.n >= this.cap) return; const i = this.n++;
    mat.toArray(this.mesh.instanceMatrix.array, i * 16);
    const c = this.mesh.instanceColor.array;
    if (tint) { c[i * 3] = tint[0]; c[i * 3 + 1] = tint[1]; c[i * 3 + 2] = tint[2]; } else { c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 1; }
    this.flash.array[i] = flash;
  }
  end() {
    const m = this.mesh; m.count = this.n; m.visible = this.n > 0;
    if (this.n) {
      for (const a of [m.instanceMatrix, m.instanceColor, this.flash]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; }
    }
  }
}
PartBatch.all = [];
function beginParts() { for (const b of PartBatch.all) b.n = 0; }
function endParts() { for (const b of PartBatch.all) b.end(); }

const _rq = new THREE.Quaternion(), _re = new THREE.Euler(), _rv = new THREE.Vector3(), _rs = new THREE.Vector3(), _rm = new THREE.Matrix4();
const _M = []; for (let i = 0; i < 28; i++) _M.push(new THREE.Matrix4());
function xf(out, parent, px, py, pz, rx, ry, rz, sx = 1, sy = 1, sz = 1) {
  _rq.setFromEuler(_re.set(rx, ry, rz, 'XYZ')); _rm.compose(_rv.set(px, py, pz), _rq, _rs.set(sx, sy, sz));
  if (parent) out.multiplyMatrices(parent, _rm); else out.copy(_rm); return out;
}

const KIT = {};
// Sweep elliptical cross-sections down a centre line. Rings store x, y, z
// and the two radii. Transporting the frame keeps a bent tusk or rib smooth.
function sculptForm(S, rings, color, o = {}) {
  const sides = o.n || 8, row = [], normal = new THREE.Vector3();
  const along = new THREE.Vector3(), around = new THREE.Vector3(), u = new THREE.Vector3();
  const v = new THREE.Vector3(), tangent = new THREE.Vector3();
  const last = rings.length - 1;
  for (let i = 0; i <= last; i++) {
    const r = rings[i], prev = rings[Math.max(0, i - 1)], next = rings[Math.min(last, i + 1)];
    tangent.set(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]).normalize();
    if (!i) u.set(Math.abs(tangent.x) < .8 ? 1 : 0, Math.abs(tangent.x) < .8 ? 0 : 1, 0);
    u.addScaledVector(tangent, -tangent.dot(u)).normalize();
    v.crossVectors(tangent, u);
    row[i] = [];
    for (let j = 0; j < sides; j++) {
      const a = j * TAU / sides;
      row[i].push(new THREE.Vector3(r[0], r[1], r[2])
        .addScaledVector(u, Math.cos(a) * r[3]).addScaledVector(v, Math.sin(a) * (r[4] ?? r[3])));
    }
  }
  const normals = row.map((ring, i) => ring.map((point, j) => {
    around.subVectors(ring[(j + 1) % sides], ring[(j + sides - 1) % sides]);
    along.subVectors(row[Math.min(i + 1, last)][j], row[Math.max(i - 1, 0)][j]);
    return normal.crossVectors(around, along).normalize().clone();
  }));
  function emit(i, j) {
    const p = row[i][j], n = normals[i][j];
    const shade = .85 + .15 * (n.y * .5 + .5);
    S.v(p.x, p.y, p.z, n.x, n.y, n.z, color[0] * shade, color[1] * shade, color[2] * shade,
      p.x + p.z * .4, p.y + p.z * .3, o.l ?? L_PLAIN, o.rough ?? .78, 0, o.emis || 0);
  }
  for (let i = 0; i < last; i++) for (let j = 0; j < sides; j++) {
    const k = (j + 1) % sides;
    emit(i, j); emit(i, k); emit(i + 1, j);
    emit(i, k); emit(i + 1, k); emit(i + 1, j);
  }
  // Close both ends, including exposed cuffs and the ends of limb bones.
  for (const i of [0, last]) {
    const pts = row[i].map(p => [p.x, p.y, p.z]);
    for (let j = 1; j < sides - 1; j++)
      S.tri(pts[0], pts[i ? j : j + 1], pts[i ? j + 1 : j], color, o.l ?? L_PLAIN, o.rough ?? .78, o);
  }
}

function skeletalKit(giant, cap) {
  const bone = giant ? C(0xd6ba98) : C(0xe3d1ae), dark = C(0x998573);
  const options = { l: L_BONE, n: 6, rough: .66 };
  const joint = (S, r, x, y, z, c, scale) => S.sph(r, x, y, z, c, { sc: scale, l: L_BONE, w: 7, h: 4 });
  function longBone(length, radius, hand, foot) {
    return new PartBatch(S => {
      sculptForm(S, [[0, .015, 0, radius], [0, -.045, .005, radius * .94],
        [.007, -length * .52, -.008, radius * .58], [0, -length + .035, .004, radius * .67],
        [0, -length, 0, radius * 1.08, radius * .8]], bone, options);
      if (hand) {
        joint(S, .045, 0, -length - .016, 0, dark, [1, 1.05, .66]);
        for (const sg of [-1, 1]) sculptForm(S, [[sg * .02, -length - .025, 0, .012],
          [sg * .031, -length - .074, .008, .009], [sg * .019, -length - .085, .031, .003]], bone, { ...options, n: 4 });
      }
      if (foot) sculptForm(S, [[0, -length, -.035, .032, .029], [0, -length, .026, .05, .03],
        [0, -length - .008, .12, .038, .019], [0, -length - .008, .15, .012, .012]], dark, options);
    }, cap * 2, { rad: .07, shadow: giant });
  }
  return {
    pelvis: new PartBatch(S => {
      for (const sg of [-1, 1]) sculptForm(S, [[sg * .04, -.025, .015, .034], [sg * .085, .008, 0, .058, .047],
        [sg * .135, .07, -.01, .043, .061], [sg * .142, .105, -.045, .009]], bone, options);
      sculptForm(S, [[0, -.035, .028, .05], [0, .045, -.015, .052], [0, .14, -.035, .032]], dark, options);
      if (giant) clothPanel(S, { x0: -.14, x1: .14, yTop: -.01, len: .3, z: .09, col: COL.clothR, rng: makeRng(5), sway: 0, nx: 3, ny: 4 });
    }, cap, { rad: .1 }),
    torso: new PartBatch(S => {
      sculptForm(S, [[0, -.04, -.025, .035], [0, .1, -.065, .045], [0, .28, -.09, .04], [0, .45, -.044, .03]], dark, options);
      const rows = giant ? 4 : 3;
      for (const sg of [-1, 1]) {
        for (let i = 0; i < rows; i++) {
          const q = i / (rows - 1), y = .14 + q * .21, w = .12 + .052 * q;
          sculptForm(S, [[sg * .018, y, -.07, .02], [sg * w * .82, y + .022, -.069, .024, .016],
            [sg * w, y - .016, .018, .023, .015], [sg * w * .72, y - .034, .087, .019, .012],
            [sg * (.034 + .016 * (1 - q)), y - .013, .108, .012]], bone, { ...options, n: 5 });
        }
        sculptForm(S, [[0, .38, .09, .026], [sg * .105, .42, .072, .027],
          [sg * .205, .419, .006, .038]], bone, options);
      }
      sculptForm(S, [[0, .135, .104, .012], [0, .28, .119, .023], [0, .395, .08, .031]], dark, options);
    }, cap, { rad: .18 }),
    head: new PartBatch(S => {
      sculptForm(S, [[0, .066, .025, .072, .064], [0, .12, .011, .114, .12], [0, .2, -.006, .147, .14],
        [0, .265, -.023, .132, .125], [0, .302, -.018, .081, .09], [0, .314, -.014, .023]], bone, { ...options, n: 10 });
      sculptForm(S, [[0, .013, .066, .05, .05], [0, .041, .066, .085, .071], [0, .069, .06, .09, .062]], dark, options);
      for (const sg of [-1, 1]) {
        joint(S, .051, sg * .058, .185, .122, COL.black, [1, .78, .4]);
        sculptForm(S, [[sg * .026, .192, .137, .016], [sg * .081, .222, .109, .024], [sg * .134, .193, .061, .013]], bone, options);
        sculptForm(S, [[sg * .12, .15, .052, .024], [sg * .09, .105, .091, .027], [sg * .075, .084, .123, .018]], bone, options);
        if (giant) sculptForm(S, [[sg * .1, .23, -.04, .057], [sg * .21, .28, -.1, .052],
          [sg * .29, .34, -.096, .037], [sg * .33, .435, -.035, .017], [sg * .29, .48, .015, .002]], dark, options);
      }
    }, cap, { rad: .15 }),
    uArm: longBone(.26, .04), lArm: longBone(.245, .031, true),
    uLeg: longBone(.278, .048), lLeg: longBone(.29, .036, false, true)
  };
}

function humanKit(style, cap) {
  const k = {}, limb = cap * 2;
  if (style === 'skel' || style === 'giant') {
    return skeletalKit(style === 'giant', cap);
  } else if (style === 'foot') {
    const mail = COL.steel, cloth = mulC(COL.clothB, 1.75), leather = COL.leather;
    const fabric = { n: 8, l: L_CLOTH }, metal = { n: 8, l: L_METAL, rough: .44 };
    k.pelvis = new PartBatch(S => {
      sculptForm(S, [[0,-.095,0,.163,.104],[0,.017,.002,.148,.099],[0,.083,-.004,.123,.092]],cloth,fabric);
      sculptForm(S, [[0,.038,0,.151,.102],[0,.074,0,.141,.1]],leather,{n:8});
    }, cap, { rad: .12 });
    k.torso = new PartBatch(S => {
      sculptForm(S, [[0,-.037,0,.118,.084],[0,.096,0,.135,.095],[0,.267,.007,.18,.119],
        [0,.386,0,.199,.115],[0,.438,-.005,.115,.084]],cloth,fabric);
      sculptForm(S, [[0,.267,.011,.179,.115],[0,.33,.014,.198,.127],[0,.405,-.005,.202,.121],
        [0,.445,-.008,.094,.085]],mail,metal);
      clothPanel(S,{ x0:-.095,x1:.095,yTop:.251,len:.31,z:.118,col:cloth,col2:COL.gold,rng:makeRng(26),sway:0,nx:3,ny:5 });
    }, cap, { rad: .17 });
    k.head = new PartBatch(S => {
      sculptForm(S, [[0,.015,.029,.064,.063],[0,.072,.027,.098,.087],[0,.155,.014,.109,.101],
        [0,.191,0,.098,.095]],COL.skin,{n:8});
      S.add(gDome(10,4),{s:[.143,.149,.147],p:[0,.162,0],c:mail,l:L_METAL,rough:.39,smooth:true});
      sculptForm(S, [[0,.151,0,.183,.164],[0,.178,-.003,.14,.142]],COL.ironL,metal);
      sculptForm(S, [[0,.06,.097,.009],[0,.122,.122,.017],[0,.17,.144,.017]],mail,metal);
    }, cap, { rad: .14 });
    k.uArm = new PartBatch(S => {
      sculptForm(S,[[0,.028,0,.062],[0,-.045,0,.075],[0,-.14,0,.056],[0,-.25,-.005,.047]],cloth,fabric);
      sculptForm(S,[[0,-.084,0,.076],[0,-.04,0,.084],[0,.011,0,.079],[0,.034,0,.044]],mail,metal);
    }, limb, { rad:.07,shadow:false });
    k.lArm = new PartBatch(S => {
      sculptForm(S,[[0,.01,0,.045],[0,-.061,.006,.059],[0,-.198,.006,.039],[0,-.231,0,.035]],leather,{n:7});
      S.sph(.048,0,-.258,.011,COL.skin,{sc:[1,1.22,.9],w:7,h:4});
    }, limb, { rad:.07,shadow:false });
    k.uLeg = new PartBatch(S => { sculptForm(S,[[0,.024,0,.062],[0,-.074,.005,.072],
      [0,-.176,-.003,.062],[0,-.273,.003,.051]],COL.clothD,fabric); }, limb, { rad:.08,shadow:false });
    k.lLeg = new PartBatch(S => { sculptForm(S,[[0,.014,0,.055],[0,-.049,-.005,.064],[0,-.143,-.019,.057],
      [0,-.239,-.006,.039],[0,-.278,.027,.053,.07],[0,-.29,.055,.055,.106]],leather,{n:8}); }, limb, { rad:.08,shadow:false });
  } else {
    const hide = COL.ogre, shadow = COL.ogreD, horn = C(0xdebb89);
    const skin = { n: 9, rough: .77 }, iron = { n: 8, l: L_METAL, rough: .42 };
    k.pelvis = new PartBatch(S => {
      sculptForm(S, [[0, -.12, -.01, .12, .105], [0, -.02, .01, .207, .138], [0, .082, .008, .184, .15]], shadow, skin);
      sculptForm(S, [[0, .004, .005, .213, .148], [0, .063, .005, .205, .149]], COL.leather, { n: 10, l: L_CLOTH });
      clothPanel(S, { x0: -.145, x1: .145, yTop: .026, len: .29, z: .156, col: COL.leather, rng: makeRng(3), sway: 0, nx: 4, ny: 4 });
    }, cap, { rad: .2 });
    k.torso = new PartBatch(S => {
      sculptForm(S, [[0, -.075, .015, .16, .12], [0, .07, .025, .207, .16], [0, .22, .024, .257, .205],
        [0, .37, -.006, .32, .212], [0, .464, -.055, .255, .174], [0, .53, -.04, .115, .115]], hide, { ...skin, n: 12 });
      for (const sg of [-1, 1]) {
        sculptForm(S, [[sg * .033, .335, .186, .041], [sg * .15, .323, .173, .074, .042],
          [sg * .282, .41, .054, .085, .062]], hide, skin);
      }
      sculptForm(S, [[-.30, .43, -.012, .128, .134], [-.30, .494, -.01, .155, .156],
        [-.285, .546, -.03, .114, .134], [-.267, .57, -.025, .046, .071]], COL.ironL, iron);
      for (const z of [-.08, .06]) sculptForm(S, [[-.304, .522, z, .044], [-.347, .598, z - .02, .028],
        [-.385, .635, z - .054, .002]], horn, { n: 6, l: L_BONE });
      sculptForm(S, [[-.23, .455, .105, .046, .024], [-.123, .371, .205, .047, .018],
        [.04, .233, .222, .047, .015], [.16, .07, .132, .042, .018]], COL.leather, { n: 6 });
    }, cap, { rad: .3 });
    k.head = new PartBatch(S => {
      sculptForm(S, [[0, .012, .044, .089, .076], [0, .057, .051, .128, .102], [0, .114, .023, .143, .132],
        [0, .172, -.009, .136, .116], [0, .219, -.02, .09, .084], [0, .238, -.015, .032]], hide, skin);
      sculptForm(S, [[0, -.018, .083, .08, .059], [0, .024, .103, .139, .086], [0, .058, .098, .123, .083]], shadow, skin);
      for (const sg of [-1, 1]) {
        sculptForm(S, [[sg * .092, .024, .151, .034], [sg * .119, .071, .187, .028],
          [sg * .124, .122, .197, .018], [sg * .105, .163, .184, .003]], horn, { n: 7, l: L_BONE });
        sculptForm(S, [[sg * .017, .142, .137, .026], [sg * .07, .154, .121, .03],
          [sg * .127, .15, .062, .019]], shadow, skin);
        sculptForm(S, [[sg * .11, .114, -.01, .042], [sg * .167, .12, -.03, .032],
          [sg * .206, .164, -.063, .003]], hide, { n: 6 });
      }
    }, cap, { rad: .16 });
    k.uArm = new PartBatch(S => {
      sculptForm(S, [[0, .044, 0, .055], [0, -.024, 0, .114, .121], [0, -.118, .012, .098, .119],
        [0, -.204, -.012, .077, .081], [0, -.251, -.02, .071]], hide, skin);
    }, limb, { rad: .11, shadow: false });
    k.lArm = new PartBatch(S => {
      sculptForm(S, [[0, .025, -.01, .067], [0, -.067, .013, .102, .095], [0, -.177, .013, .068, .062],
        [0, -.223, .005, .057], [0, -.273, .02, .084, .07], [0, -.304, .032, .058, .053]], shadow, skin);
      sculptForm(S, [[0, -.143, .011, .082, .079], [0, -.195, .007, .071, .072]], COL.leather, { n: 8 });
    }, limb, { rad: .11, shadow: false });
    k.uLeg = new PartBatch(S => {
      sculptForm(S, [[0, .03, 0, .088], [0, -.06, .01, .117, .118], [0, -.154, .011, .088],
        [0, -.21, .014, .082, .074]], hide, skin);
    }, limb, { rad: .1, shadow: false });
    k.lLeg = new PartBatch(S => {
      sculptForm(S, [[0, .026, .017, .079], [0, -.058, -.017, .094, .102], [0, -.147, -.005, .061],
        [0, -.199, .034, .085, .11], [0, -.216, .062, .082, .137]], shadow, skin);
    }, limb, { rad: .1, shadow: false });
  }
  return k;
}

// A raised wrist and bowed membrane define the wing in both silhouette and
// top light. Both faces are needed when the far wing is mirrored by the rig.
function creatureWing(S, span, bone, membrane) {
  const pt = (x, y, z) => [x * span, y * span, z * span];
  const wrist = pt(.44, .14, .29), root = pt(0, .025, .10);
  const edge = [pt(1, .015, .075), pt(.83, -.045, -.055), pt(.76, -.065, -.28),
    pt(.59, -.016, -.19), pt(.47, -.05, -.43), pt(.3, -.012, -.25), pt(.15, -.045, -.41), pt(0, 0, -.24), root];
  for (let j = 0; j < edge.length - 1; j++) {
    const a = edge[j], b = edge[j + 1];
    S.tri(wrist, a, b, membrane, L_PLAIN, .66);
    S.tri(wrist, b, a, membrane, L_PLAIN, .66);
  }
  const radii = (p, r) => [...p, r * span];
  sculptForm(S, [radii(root, .053), radii(pt(.22, .08, .245), .041), radii(wrist, .032), radii(edge[0], .006)], bone, { n: 5 });
  for (const j of [2, 4, 6]) sculptForm(S, [radii(wrist, .019), radii(edge[j], .003)], bone, { n: 4 });
}

function initKits() {
  const iron = COL.iron, rust = mixC(COL.ironL, C(0x7a4a2a), .45);
  KIT.skel = humanKit('skel', 96);
  KIT.foot = humanKit('foot', 40);
  KIT.giant = humanKit('giant', 2);
  KIT.ogre = humanKit('ogre', 30);
  for (const k of ['uArm', 'lArm', 'uLeg', 'lLeg']) KIT.giant[k].mesh.castShadow = true;
  const E = KIT.item = {};
  E.sword = new PartBatch(S => { S.box(.035, .13, .035, 0, 0, 0, COL.woodD, {}); S.box(.17, .03, .05, 0, .075, 0, iron, { l: L_METAL }); S.box(.055, .5, .018, 0, .34, 0, rust, { l: L_METAL, rough: .5 }); S.cone(.03, .08, 0, .63, 0, rust, { n: 4, l: L_METAL, rough: .5, rz: .012 }); }, 100, { rad: .05, shadow: false });
  E.blade = new PartBatch(S => { S.box(.04, .13, .04, 0, 0, 0, COL.leather, {}); S.box(.2, .035, .055, 0, .075, 0, COL.brass, { l: L_METAL, rough: .4 }); S.box(.06, .52, .02, 0, .35, 0, mulC(COL.steel, 1.15), { l: L_METAL, rough: .3 }); S.cone(.032, .09, 0, .655, 0, mulC(COL.steel, 1.15), { n: 4, l: L_METAL, rough: .3 }); }, 40, { rad: .05, shadow: false });
  E.torch = new PartBatch(S => { S.box(.04, .42, .04, 0, .1, 0, COL.woodD, { l: L_WOOD }); S.cyl(.06, .1, 0, .34, 0, mulC(COL.black, 3), { n: 6 }); S.cyl(.05, .03, 0, .4, 0, COL.ember, { n: 6, emis: .5, jit: 0 }); }, 80, { rad: .05, shadow: false });
  E.shieldR = new PartBatch(S => { S.cyl(.27, .05, 0, 0, 0, COL.woodD, { n: 8, r: [HPI, 0, 0], l: L_WOOD }); S.add(gTorus(8, .13, 4), { s: .25, p: [0, 0, .01], c: iron, l: L_METAL }); S.sph(.075, 0, 0, .04, COL.ironL, { l: L_METAL, w: 6, h: 4, smooth: false }); for (let a = 0; a < 4; a++) S.box(.03, .42, .012, 0, 0, .03, iron, { l: L_METAL, r: [0, 0, a * PI / 4] }); }, 60, { rad: .2, shadow: false });
  E.shieldH = new PartBatch(S => {
    const face = mulC(COL.clothB, 1.7), trim = COL.brass;
    const rim = [[0,-.27,.024],[.12,-.127,.012],[.185,.101,0],[.139,.195,.003],[0,.221,.021],
      [-.139,.195,.003],[-.185,.101,0],[-.12,-.127,.012]];
    const centre = [0,.044,.094];
    for (let i = 0; i < rim.length; i++) {
      const a = rim[i], b = rim[(i + 1) % rim.length];
      S.tri(centre,a,b,face,L_WOOD,.7);
      S.tri([0,.044,-.016],b,a,COL.woodD,L_WOOD,.86);
      S.seg(a,b,.013,.013,trim,{n:5,l:L_METAL,rough:.42});
    }
    sculptForm(S,[[0,-.194,.038,.007],[0,.041,.095,.016],[0,.186,.039,.008]],trim,{n:5,l:L_METAL,rough:.39});
  }, 40, { rad:.2,shadow:false });
  E.helm = new PartBatch(S => { S.add(gDome(8, 3), { s: [.18, .175, .195], p: [0, .16, 0], c: iron, l: L_METAL, rough: .5 }); S.box(.035, .13, .03, 0, .15, .185, COL.ironL, { l: L_METAL }); for (const s of [-1, 1]) S.box(.03, .14, .13, s * .165, .1, .03, iron, { l: L_METAL }); S.cone(.03, .16, 0, .4, 0, COL.ironL, { n: 4, l: L_METAL }); }, 60, { rad: .16, shadow: false });
  E.plate = new PartBatch(S => {
    const steel = { l: L_METAL, rough: .38, n: 10 };
    sculptForm(S, [[0, .08, .008, .123, .104], [0, .145, .006, .16, .123], [0, .29, .02, .198, .146],
      [0, .395, 0, .202, .124], [0, .427, -.012, .117, .095]], iron, steel);
    for (const sg of [-1, 1]) sculptForm(S, [[sg * .212, .386, -.002, .09, .106],
      [sg * .217, .431, -.01, .104, .123], [sg * .198, .486, -.025, .06, .08]], COL.ironL, steel);
    sculptForm(S, [[0, .13, .132, .01], [0, .294, .165, .024], [0, .397, .117, .014]], COL.ironL, steel);
  }, 60, { rad: .2, shadow: false });
  E.bow = new PartBatch(S => { let p = [0, -.36, 0]; for (let i = 1; i <= 6; i++) { const t = i / 6 * 2 - 1, q = [0, t * .36, (1 - t * t) * .12]; S.seg(p, q, .016, .016, COL.woodL, { n: 4, l: L_WOOD }); p = q; } S.seg([0, -.36, 0], [0, .36, 0], .005, .005, COL.bone, { n: 3, jit: 0 }); }, 40, { rad: .1, shadow: false });
  E.club = new PartBatch(S => {
    const wood = { n: 9, l: L_WOOD, rough: .81 };
    sculptForm(S, [[.005, -.126, -.014, .044], [0, -.08, -.006, .046], [0, .026, .002, .041],
      [-.025, .201, .014, .054], [-.012, .323, .016, .068], [.012, .389, .007, .103, .097],
      [.04, .458, -.004, .153, .133], [.052, .542, -.012, .183, .155],
      [.048, .627, -.028, .153, .14], [.024, .679, -.042, .082, .085]], C(0xa5764e), wood);
    // A cut branch growing out of one side breaks the symmetry of the head.
    sculptForm(S, [[.104, .521, .02, .101], [.164, .563, .049, .094],
      [.217, .597, .072, .077], [.225, .604, .075, .064]], COL.woodL, wood);
    sculptForm(S, [[.005, .398, .008, .12, .11], [.019, .412, .007, .138, .123],
      [.035, .463, -.002, .165, .143], [.037, .475, -.003, .164, .142]], COL.ironL, { n: 10, l: L_METAL, rough: .45 });
    sculptForm(S, [[0, -.063, -.005, .05], [-.003, .048, .004, .05], [-.01, .092, .008, .049]], COL.leather, { n: 8 });
  }, 10, { rad: .13 });
  E.greatsword = new PartBatch(S => {
    const steel = mulC(mixC(COL.steel, C(0x7a4a2a), .22), 1.15), dark = mulC(iron, .85), fl = mulC(steel, .6);
    S.box(.05, .24, .05, 0, -.02, 0, COL.leather, {}); S.ico(.055, 0, -.17, 0, COL.bone, { l: L_BONE, d: 1 });
    S.box(.36, .05, .08, 0, .12, 0, dark, { l: L_METAL }); for (const sg of [-1, 1]) S.box(.05, .1, .08, sg * .17, .08, 0, dark, { l: L_METAL });
    S.box(.12, .82, .026, 0, .555, 0, steel, { l: L_METAL, rough: .45 }); S.box(.035, .7, .034, 0, .52, 0, fl, { l: L_METAL, rough: .5 });
    for (const z of [.013, -.013]) { const a = [-.06, .965, z], b = [.06, .965, z], c = [0, 1.14, 0]; if (z > 0) S.tri(a, b, c, steel, L_METAL, .45); else S.tri(a, c, b, steel, L_METAL, .45); }
    for (const [y, sg] of [[.42, 1], [.7, -1], [.86, 1]]) S.box(.03, .05, .034, sg * .058, y, 0, COL.black, { jit: 0 });
  }, 2, { rad: .1 });
  const fur = COL.rat, furD = COL.ratD, pink = C(0xb28476);
  KIT.rat = {
    body: new PartBatch(S => {
      sculptForm(S, [[0, .018, -.28, .047], [0, .042, -.205, .158, .134], [0, .053, -.08, .159, .146],
        [0, .023, .093, .114, .119], [0, .01, .207, .105, .103], [0, .007, .301, .085, .082],
        [0, -.017, .395, .046, .047], [0, -.027, .458, .018]], fur, { n: 10 });
      S.sph(.025, 0, -.023, .46, pink, { sc: [1.15, .75, .7], w: 6, h: 4 });
      for (const sg of [-1, 1]) {
        S.sph(.064, sg * .083, .091, .218, furD, { sc: [.8, 1.12, .42], r: [-.18, sg * .6, 0], w: 8, h: 4 });
        S.sph(.044, sg * .084, .098, .238, pink, { sc: [.8, 1.05, .35], r: [-.18, sg * .6, 0], w: 7, h: 4 });
      }
    }, 90, { rad: .15 }),
    leg: new PartBatch(S => { sculptForm(S, [[0, .016, 0, .034], [0, -.049, -.008, .042], [0, -.113, -.016, .018],
      [0, -.14, .017, .025], [0, -.144, .092, .012]], furD, { n: 6 }); }, 360, { rad: .05, shadow: false }),
    tail: new PartBatch(S => { sculptForm(S, [[0, 0, 0, .03], [0, -.014, -.084, .024],
      [.007, -.014, -.163, .018], [0, 0, -.24, .013]], pink, { n: 6 }); }, 180, { rad: .04, shadow: false }),
  };
  KIT.slime = { body: new PartBatch(S => {
    S.add(gDome(10, 5), { s: [.5, .46, .5], p: [0, 0, 0], c: COL.slime, smooth: true, rough: .32, jit: 0, emis: .006, c2: [COL.slimeD[0], COL.slimeD[1], COL.slimeD[2], v => smooth(.3, .0, v.y)] });
    S.cyl(.5, .05, 0, .0, 0, COL.slimeD, { n: 10, rough: .32, rt: .96 });
    S.ico(.17, .04, .16, -.02, mulC(COL.slimeD, .6), { d: 1, rough: .4, sc: [1, .8, 1] });
    for (const s of [-1, 1]) S.box(.07, .09, .03, s * .13, .2, .42, COL.black, { jit: 0, r: [-.35, 0, 0] });
  }, 80, { rad: .3 }) };
  KIT.bat = {
    body: new PartBatch(S => {
      sculptForm(S, [[0, -.043, -.14, .02], [0, -.003, -.074, .078, .072], [0, .021, .02, .092, .08],
        [0, .026, .1, .072, .063], [0, .012, .158, .04]], COL.bat, { n: 8 });
      for (const sg of [-1, 1]) sculptForm(S, [[sg * .038, .055, .078, .033], [sg * .057, .103, .061, .038, .025],
        [sg * .076, .17, .04, .004]], mulC(COL.bat, 1.3), { n: 6 });
    }, 50, { rad: .1 }),
    wing: new PartBatch(S => creatureWing(S, .56, COL.bat, C(0xa36c74)), 100, { rad: .13, shadow: false }),
  };
  KIT.arrow = new PartBatch(S => { S.box(.022, .022, .5, 0, 0, 0, COL.woodL, { jit: 0 }); S.cone(.035, .09, 0, 0, .29, COL.ember, { n: 4, r: [HPI, 0, 0], emis: .9, jit: 0 }); for (const r of [0, HPI]) S.box(.07, .006, .1, 0, 0, -.2, COL.bone, { r: [0, 0, r], jit: 0 }); }, 120, { shadow: false });
  KIT.shell = new PartBatch(S => { S.sph(.12, 0, 0, 0, mulC(COL.iron, .8), { l: L_METAL, w: 7, h: 5, smooth: false, rough: .5 }); S.box(.04, .04, .04, 0, .12, 0, COL.ember, { emis: 1, jit: 0 }); }, 24, {});
  KIT.coin = new PartBatch(S => { S.cyl(.075, .022, 0, 0, 0, COL.gold, { n: 8, l: L_METAL, rough: .35, emis: .16, jit: 0 }); S.cyl(.05, .026, 0, 0, 0, mulC(COL.gold, 1.3), { n: 8, l: L_METAL, rough: .3, emis: .2, jit: 0 }); }, 160, { shadow: false, rad: .05 });
  KIT.goo = new PartBatch(S => { S.ico(.08, 0, 0, 0, COL.slime, { d: 1, rough: .3, emis: .08 }); }, 200, { shadow: false, rad: .06 });
  KIT.rubble = new PartBatch(S => { S.rock(.14, 0, 0, 0, COL.stone, {}); }, 160, { rad: .1 });
  KIT.plank = new PartBatch(S => { S.box(.12, .6, .05, 0, 0, 0, COL.wood, { l: L_WOOD }); }, 100, { rad: .08 });
  initBestiary();
}

const SPEC = {
  skel: { hip: .6, pelvisH: .12, torsoH: .46, shX: .21, shY: .42, uArm: .27, lArm: .29, hipX: .085, uLeg: .29, lLeg: .3, stride: .62, lean: .12, stoop: .1, eyeX: .058, eyeY: .185, eyeZ: .15, top: 1.42 },
  foot: { hip: .59, pelvisH: .1, torsoH: .46, shX: .23, shY: .4, uArm: .27, lArm: .27, hipX: .09, uLeg: .29, lLeg: .29, stride: .55, lean: .06, stoop: 0, eyeX: 0, eyeY: 0, eyeZ: 0, top: 1.4 },
  ogre: { hip: .43, pelvisH: .08, torsoH: .5, shX: .3, shY: .43, uArm: .25, lArm: .3, hipX: .12, uLeg: .21, lLeg: .21, stride: .5, lean: .1, stoop: .14, eyeX: .055, eyeY: .125, eyeZ: .15, top: 1.2 },
};
const RIGOUT = { headM: _M[3], handR: new THREE.Vector3(), handL: new THREE.Vector3(), tip: new THREE.Vector3(), torch: new THREE.Vector3() };
function rigHuman(kit, sp, e, pose = null) {
  const s = (e.scale || 1) * (pose ? pose.scale : 1), mv = e.mv, ph = e.ph, fl = e.flash || 0, tint = e.tint || null, fz = e.flinch || 0;
  const sw = Math.sin(ph) * sp.stride * mv, cw = Math.cos(ph);
  let twist = Math.sin(ph) * .12 * mv, lean = sp.lean * mv + sp.stoop, lunge = 0, dip = 0;
  let shR = .25 * sw - .15, elR = -.35, bladeA = .55, shL = -.7 * sw - .1, elL = -.3, rzR = -.1, rzL = .1;
  if (e.shamble) { shR = -1.0 + .12 * Math.sin(ph); elR = -.7; shL = -.75 + .2 * Math.sin(ph + 1); elL = -.5; bladeA = .2; }
  if (e.shield) { shL = -.55; elL = -1.25; rzL = .2; }
  if (e.torch) { shL = -1.25 + .06 * Math.sin(ph * 2); elL = -.5; }
  if (e.heavy) { shR = -.3 + .3 * sw; elR = -.5; bladeA = 1.9; shL = -.2 - .5 * sw; elL = -.6; }
  if (e.claw) { shR = -1.25 + .45 * sw; elR = -.55; shL = -1.25 - .45 * sw; elL = -.55; }
  if (e.staff) { shR = -.75; elR = -.95; bladeA = .12; }
  if (e.cast > 0) { const u = easeInOut(Math.min(1, e.cast * 1.6)); shR = lerp(shR, -2.7, u); elR = lerp(elR, -.25, u); shL = lerp(shL, -2.3, u); elL = lerp(elL, -.4, u); }
  if (e.drum) { const b = Math.sin(e.beat || 0); shR = -.95 - .5 * Math.max(0, b); elR = -1.15; shL = -.95 - .5 * Math.max(0, -b); elL = -1.15; bladeA = .9; }
  let atk = e.atk, offhandAngle = 1.15;
  if (e.offhand) { shL = -.62; elL = -.82; rzL = .28; rzR = -.25; }
  if (e.bow) {
    const d = e.draw || 0; shL = -HPI + (e.pitch || 0); elL = -.05; rzL = .05; shR = -HPI + (e.pitch || 0) + .1; elR = -.2 - d * 1.9; twist = .2 + d * .25; atk = -1;
  }
  if (atk >= 0) {
    const t = atk;
    if (t < .38) { const u = easeInOut(t / .38); shR = lerp(shR, -3.35, u); elR = lerp(elR, -.95, u); bladeA = lerp(bladeA, -2.95, u); twist = lerp(twist, -.42, u); lean = lerp(lean, -.12, u); }
    else if (t < .52) { const u = easeIn((t - .38) / .14); shR = lerp(-3.35, -.85, u); elR = lerp(-.95, -.12, u); bladeA = lerp(-2.95, 1.75, u); twist = lerp(-.42, .42, u); lean = lerp(-.12, .26, u); lunge = .14 * u; dip = .05 * u; }
    else { const u = easeOut((t - .52) / .48); shR = lerp(-.85, shR, u); elR = lerp(-.12, elR, u); bladeA = lerp(1.75, bladeA, u); twist = lerp(.42, twist, u); lean = lerp(.26, lean, u); lunge = .14 * (1 - u); dip = .05 * (1 - u); }
  }
  if (e.offhand && atk >= 0) {
    if (e.swing === 1) {
      offhandAngle = bladeA; bladeA = 1.15;
      [shL, shR] = [shR, shL]; [elL, elR] = [elR, elL]; twist = -twist;
    } else if (e.swing === 2) {
      shL = shR + .1; elL = elR; offhandAngle = bladeA;
      // Start with both blades wide. Cross in front at the contact pose.
      const cross = .3 - .79 * Math.sin(Math.min(1, atk * 2) * HPI);
      rzL = cross; rzR = -cross;
    }
  }
  // Drop onto the supporting foot, then counter-roll the shoulders. Heavies
  // carry their centre of mass farther across each planted leg.
  if (pose) {
    shR += pose.shR; shL += pose.shL; elR += pose.elR; elL += pose.elL;
    rzR += pose.rzR; rzL += pose.rzL; bladeA += pose.blade; offhandAngle += pose.offhand;
    twist += pose.twist; dip += pose.dip; lean += pose.lean; lunge += pose.lunge;
  }
  const transfer = Math.sin(ph - .35) * mv, weight = e.heavy ? .075 : .032;
  const bob = -sp.uLeg * (1 - Math.cos(sw)) - dip - Math.pow(Math.abs(cw), 5) * weight * .45 * mv;
  const breath = Math.sin(SH.uTime.value * (e.heavy ? 2.0 : 2.6) + (e.lseed || 0)) * .012;
  const M0 = xf(_M[0], null, e.x, e.y + (pose ? pose.lift : 0), e.z, 0, e.yaw + (pose ? pose.turn : 0), 0, s, s, s);
  const M1 = xf(_M[1], M0, transfer * weight * .47, sp.hip + bob, lunge - fz * .06, lean * .4 - fz * .18, -twist * .32, -transfer * weight);
  kit.pelvis.put(M1, fl, tint);
  const M2 = xf(_M[2], M1, 0, sp.pelvisH, 0, lean * .6 - fz * .4 + breath, twist, transfer * weight * 1.45);
  kit.torso.put(M2, fl, tint);
  const M3 = xf(_M[3], M2, 0, sp.torsoH, 0, -lean * .6 - fz * .35 + (e.shamble ? Math.sin(ph * 2) * .05 : 0), -twist * .8, e.shamble ? Math.sin(ph) * .1 * mv : 0);
  kit.head.put(M3, fl, tint);
  const M4 = xf(_M[4], M2, sp.shX, sp.shY, 0, shL + fz * .5, 0, rzL + fz * .3), M5 = xf(_M[5], M4, 0, -sp.uArm, 0, elL, 0, 0);
  kit.uArm.put(M4, fl, tint); kit.lArm.put(M5, fl, tint);
  const M6 = xf(_M[6], M2, -sp.shX, sp.shY, 0, shR + fz * .4, 0, rzR - fz * .3), M7 = xf(_M[7], M6, 0, -sp.uArm, 0, elR, 0, 0);
  kit.uArm.put(M6, fl, tint); kit.lArm.put(M7, fl, tint);
  RIGOUT.handR.set(0, -sp.lArm, 0).applyMatrix4(M7); RIGOUT.handL.set(0, -sp.lArm, 0).applyMatrix4(M5);
  const I = KIT.item, psiR = shR + elR + fz * .4, psiL = shL + elL + fz * .5;
  if (e.weapon) { const M8 = xf(_M[8], M7, 0, -sp.lArm, 0, bladeA - psiR, 0, 0, e.wScale || 1, e.wScale || 1, e.wScale || 1); e.weapon.put(M8, fl, null); RIGOUT.tip.set(0, .6, 0).applyMatrix4(M8); }
  if (e.offhand) e.offhand.put(xf(_M[9], M5, 0, -sp.lArm, 0, offhandAngle - psiL, PI, 0), fl);
  if (e.shield) { const M9 = xf(_M[9], M5, .04, -sp.lArm * .6, .06, -psiL + .05, .25, 0); e.shield.put(M9, fl, e.shieldTint || null); }
  if (e.torch) { const M9 = xf(_M[9], M5, 0, -sp.lArm, 0, .25 - psiL, 0, 0); I.torch.put(M9, 0, null); RIGOUT.torch.set(0, .46, 0).applyMatrix4(M9); }
  if (e.bow) {
    const bow = xf(_M[9], M5, 0, -sp.lArm, 0, HPI + (pose ? pose.bowPitch : 0), 0, pose ? pose.bowRoll : 0);
    (kit.bow || I.bow).put(bow, fl, null);
  }
  if (e.helm) I.helm.put(M3, fl, null);
  if (e.plate) I.plate.put(M2, fl, null);
  if (e.hood) I.hood.put(M3, fl, null); if (e.robe) I.robe.put(M2, fl, null); if (e.drum) I.drum.put(M2, fl, null); if (e.standard) I.standard.put(M2, 0, null);
  if (e.keg) I.keg.put(M2, fl, null); if (e.wraps) { I.wraps.put(M2, fl, null); I.wrapHead.put(M3, fl, null); } if (e.crown) I.crown.put(M3, fl, null);
  if (e.type === 'ogre') I.warMantle.put(M2, fl);
  if (e.type === 'jotun') I.glacierMantle.put(M2, fl);
  if (e.type === 'colossus') I.caldera.put(M2, fl);
  if (e.type === 'king') I.funeralCollar.put(M2, fl);
  const kL = Math.max(0, cw) * 1.0 * mv, kR = Math.max(0, -cw) * 1.0 * mv;
  const M10 = xf(_M[10], M1, sp.hipX, 0, 0, -sw - kL * .25, 0, 0), M11 = xf(_M[11], M10, 0, -sp.uLeg, 0, kL, 0, 0);
  const M12 = xf(_M[12], M1, -sp.hipX, 0, 0, sw - kR * .25, 0, 0), M13 = xf(_M[13], M12, 0, -sp.uLeg, 0, kR, 0, 0);
  kit.uLeg.put(M10, fl, tint); kit.lLeg.put(M11, fl, tint); kit.uLeg.put(M12, fl, tint); kit.lLeg.put(M13, fl, tint);
  return M3;
}
function rigRat(e) {
  const K = KIT.rat, ph = e.ph, s = e.scale || 1, fl = e.flash || 0, mv = e.mv;
  const M0 = xf(_M[0], null, e.x, e.y + (.2 + Math.abs(Math.sin(ph * 2)) * .035 * mv) * s, e.z, Math.sin(ph * 2) * .07 * mv - (e.flinch || 0) * .5, e.yaw, 0, s, s, s);
  K.body.put(M0, fl, e.tint);
  for (let i = 0; i < 4; i++) {
    const fr = i < 2, sd = (i & 1) ? -1 : 1, a = Math.sin(ph * 2 + (fr === (sd > 0) ? 0 : PI)) * .9 * mv;
    K.leg.put(xf(_M[4 + i], M0, sd * .12, -.04, fr ? .16 : -.16, a, 0, sd * .15), fl, e.tint);
  }
  const T1 = xf(_M[8], M0, 0, .03, -.26, .25, Math.sin(ph + 1) * .4, 0); K.tail.put(T1, fl, e.tint);
  K.tail.put(xf(_M[9], T1, 0, 0, -.24, -.2, Math.sin(ph + 2.2) * .6, 0, .8, .8, 1), fl, e.tint);
  return M0;
}
function rigSlime(e) {
  const s = e.scale || 1, h = e.hop || 0, fl = e.flash || 0;
  let sy = 1, y = 0;
  if (h < .22) sy = 1 - .3 * easeOut(h / .22);
  else if (h < .6) { const u = (h - .22) / .38; sy = .7 + .62 * Math.sin(Math.min(1, u * 1.6) * HPI) - .12 * u; y = Math.sin(u * PI) * .34; }
  else if (h < .76) { const u = (h - .6) / .16; sy = 1.2 - .5 * Math.sin(u * PI) - .2 * u; }
  else sy = 1 + .04 * Math.sin((h - .76) / .24 * TAU);
  sy *= 1 - (e.flinch || 0) * .25; const sx = 1 / Math.sqrt(Math.max(.4, sy));
  const M0 = xf(_M[0], null, e.x, e.y + y * s, e.z, 0, e.yaw, 0, s * sx, s * sy, s * sx);
  KIT.slime.body.put(M0, fl, e.tint); return M0;
}
function rigBat(e, K = KIT.bat, wx = .06, wy = .02) {
  const s = e.scale || 1, fl = e.flash || 0, f = Math.sin(e.ph) + .18 * Math.sin(e.ph * 2 - .65), tint = e.tint || null;
  const M0 = xf(_M[0], null, e.x, e.y + (Math.cos(e.ph) * .043 + Math.sin(e.ph * .5) * .055) * s, e.z, -.25 + (e.flinch || 0) * .8, e.yaw, Math.sin(e.ph * .25) * .15, s, s, s);
  K.body.put(M0, fl, tint);
  K.wing.put(xf(_M[1], M0, wx, wy, 0, 0, Math.max(0, f) * .24, f * .86 + .16), fl, tint);
  K.wing.put(xf(_M[2], M0, -wx, wy, 0, 0, -Math.max(0, f) * .24, -(f * .86 + .16), -1, 1, 1), fl, tint);
  return M0;
}

const DEB = [];
const _dq = new THREE.Quaternion(), _dax = new THREE.Vector3(), _dp = new THREE.Vector3(), _ds = new THREE.Vector3(), _dm = new THREE.Matrix4();
function addDebris(batch, mat, tint, vx, vy, vz, spin, life, o = {}) {
  if (DEB.length > 520) return null;
  const d = { batch, p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), vx, vy, vz, w: new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize(), ws: spin, life, max: life, tint: tint ? tint.slice() : null, rad: o.rad || batch.rad, rest: false, coin: o.coin || 0, bounce: o.bounce === undefined ? .32 : o.bounce, flash: o.flash || 0, goo: o.goo || 0, hold: o.hold || 0 };
  mat.decompose(d.p, d.q, d.s); d.rad *= Math.max(d.s.x, d.s.y); DEB.push(d); return d;
}
function shatter(rigFn, e, impulse, o = {}) {
  const ix = impulse[0], iy = impulse[1], iz = impulse[2], spread = o.spread === undefined ? 1.6 : o.spread;
  RIG_CAPTURE = (batch, mat, tint) => { addDebris(batch, mat, tint, ix + rr(-spread, spread), iy + rr(.4, 2.2) * (o.up || 1), iz + rr(-spread, spread), rr(3, 11), rr(3.2, 5.5) * (o.life || 1), { hold: o.hold ? rr(0, o.hold) : 0 }); };
  try { rigFn(e); } finally { RIG_CAPTURE = null; }
}
function updateDebris(dt, groundAt, onCoin) {
  for (let i = DEB.length - 1; i >= 0; i--) {
    const d = DEB[i]; d.life -= dt;
    if (d.life <= 0) { swapRemove(DEB, i); continue; }
    if (d.hold > 0) { d.hold -= dt; }
    else if (!d.rest) {
      d.vy -= 13 * dt; d.p.x += d.vx * dt; d.p.y += d.vy * dt; d.p.z += d.vz * dt;
      _dq.setFromAxisAngle(d.w, d.ws * dt); d.q.premultiply(_dq);
      const gy = groundAt(d.p.x, d.p.z) + d.rad;
      if (d.p.y < gy) {
        d.p.y = gy;
        if (d.goo) { d.life = 0; continue; }
        if (Math.abs(d.vy) < 1.2) { d.rest = true; d.vy = 0; } else { d.vy = -d.vy * d.bounce; }
        d.vx *= .55; d.vz *= .55; d.ws *= .5;
      }
    } else if (d.life < .9 && !d.coin) { d.p.y -= dt * .22; }
    if (d.coin && d.max - d.life > d.coin) { onCoin(d); swapRemove(DEB, i); continue; }
    let sc = 1; if (!d.coin && d.life < .5) sc = Math.max(.01, d.life / .5);
    _dm.compose(d.p, d.q, _ds.copy(d.s).multiplyScalar(sc));
    d.batch.put(_dm, d.flash, d.tint);
  }
}
function clearDebris() { DEB.length = 0; }
