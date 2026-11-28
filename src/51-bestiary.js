
SPEC.golem = { hip: .5, pelvisH: .1, torsoH: .56, shX: .36, shY: .44, uArm: .26, lArm: .38, hipX: .15, uLeg: .22, lLeg: .24, stride: .42, lean: .1, stoop: .16, eyeX: .04, eyeY: .1, eyeZ: .16, top: 1.35 };

// Cleavage planes of a basalt plate. Profiles run from base to crown;
// oblique end planes and unequal bevels give each plate a chipped edge.
function basaltSlab(S, profile, stone, tilt = 0) {
  const footprint = [[1,.22],[.62,.9],[-.22,1],[-.87,.67],[-1,-.29],[-.47,-1],[.43,-.91],[.94,-.59]];
  const rings = profile.map(([x,y,z,rx,rz]) => footprint.map(([u,v]) =>
    [x + u * rx, y + tilt * u * rx + .07 * v * rz, z + v * rz]));
  for (let i = 0; i < rings.length - 1; i++) {
    const lo = rings[i], hi = rings[i + 1];
    for (let j = 0; j < lo.length; j++) {
      const k = (j + 1) % lo.length;
      S.quad(lo[j], hi[j], hi[k], lo[k], stone, L_ROCK, .85);
    }
  }
  const low = rings[0], high = rings[rings.length - 1];
  for (let j = 1; j < low.length - 1; j++) {
    S.tri(low[0], low[j], low[j+1], stone, L_ROCK, .85);
    S.tri(high[0], high[j+1], high[j], stone, L_ROCK, .85);
  }
}

function golemKit(cap) {
  const k = {}, limb = cap * 2;
  const core = C(0x45444c), basalt = C(0x75747e), lip = C(0x93909a), dark = C(0x57565e);
  k.pelvis = new PartBatch(S => {
    basaltSlab(S, [[0,-.094,-.019,.145,.105],[0,-.04,-.008,.2,.134],
      [-.016,.058,.005,.2,.131],[-.024,.095,0,.149,.106]], dark, -.12);
  }, cap, { rad:.2, shadow:false });
  k.torso = new PartBatch(S => {
    // The dark body is continuous behind the overlapping, sheared chest plates.
    basaltSlab(S, [[0,-.055,0,.155,.119],[0,.103,-.01,.201,.151],
      [0,.29,-.034,.283,.175],[-.007,.424,-.048,.336,.184],[0,.509,-.055,.142,.124]], core);
    for (const sd of [-1,1]) {
      basaltSlab(S, [[sd*.098,.17,.092,.071,.061],[sd*.136,.231,.113,.129,.073],
        [sd*.158,.364,.111,.164,.095],[sd*.164,.408,.077,.143,.087],
        [sd*.166,.428,.06,.08,.053]], basalt, sd*.37);
      basaltSlab(S, [[sd*.274,.33,-.034,.119,.094],[sd*.344,.389,-.034,.176,.153],
        [sd*.349,.482,-.068,.188,.16],[sd*.297,.549,-.081,.129,.118]], sd < 0 ? lip : basalt, -sd*.33);
      basaltSlab(S, [[sd*.108,.022,.041,.091,.079],[sd*.093,.066,.08,.128,.095],
        [sd*.085,.131,.078,.114,.093],[sd*.091,.159,.063,.079,.067]], dark, sd*.22);
    }
    basaltSlab(S, [[-.028,.182,-.154,.132,.077],[-.012,.34,-.193,.169,.092],
      [-.055,.48,-.2,.113,.076],[-.087,.542,-.19,.063,.064]], dark, -.25);
  }, cap, { rad:.35 });
  k.head = new PartBatch(S => {
    basaltSlab(S, [[0,-.041,0,.09,.088],[0,.028,.041,.119,.119],
      [-.009,.107,-.006,.129,.137],[-.007,.142,-.028,.103,.107]], core);
    basaltSlab(S, [[.014,.132,.023,.151,.144],[-.006,.169,.032,.155,.151],
      [-.017,.219,-.003,.136,.124],[-.048,.259,-.048,.079,.083]], basalt, -.11);
    basaltSlab(S, [[0,-.008,.083,.061,.065],[.006,.023,.105,.094,.068],
      [0,.06,.109,.105,.068],[0,.075,.098,.082,.049]], dark, .11);
  }, cap, { rad:.16,shadow:false });
  k.uArm = new PartBatch(S => {
    basaltSlab(S, [[0,-.281,-.007,.076,.076],[-.009,-.19,0,.099,.101],
      [.013,-.04,.004,.128,.127],[.016,.039,-.011,.098,.094]], core, -.08);
    basaltSlab(S, [[.005,-.192,.037,.079,.077],[.01,-.163,.045,.116,.09],
      [.014,-.031,.033,.131,.102],[.026,.004,.018,.098,.083]], basalt, .29);
  }, limb, { rad:.12,shadow:false });
  k.lArm = new PartBatch(S => {
    // The long outer splint runs from the elbow to the low knuckle line.
    basaltSlab(S, [[.004,-.345,.021,.125,.104],[.004,-.25,.017,.097,.094],
      [-.006,-.082,-.007,.13,.123],[0,.03,-.014,.105,.097]], core, -.1);
    basaltSlab(S, [[.015,-.259,.043,.103,.097],[.02,-.207,.051,.139,.11],
      [.017,-.063,.043,.152,.124],[.023,-.029,.023,.112,.103]], basalt, -.32);
    for (const [x,bottom] of [[-.061,-.426],[.033,-.449],[.106,-.402]]) {
      basaltSlab(S, [[x,bottom,.056,.039,.054],[x,bottom+.037,.061,.052,.072],
        [x-.004,-.294,.031,.058,.074]], dark, .13);
    }
    basaltSlab(S, [[-.122,-.359,.08,.037,.047],[-.119,-.313,.073,.052,.068],
      [-.082,-.271,.042,.049,.052]], lip, .22);
  }, limb, { rad:.16,shadow:false });
  k.uLeg = new PartBatch(S => {
    basaltSlab(S, [[0,-.235,0,.088,.083],[0,-.154,.003,.111,.108],
      [.01,-.024,-.004,.126,.119],[0,.022,-.027,.087,.08]], dark, -.13);
    basaltSlab(S, [[0,-.199,.079,.074,.047],[-.01,-.134,.078,.103,.066],
      [.002,-.033,.066,.106,.069],[.007,-.011,.042,.072,.055]], basalt, .28);
  }, limb, { rad:.13,shadow:false });
  k.lLeg = new PartBatch(S => {
    basaltSlab(S, [[0,-.236,-.015,.098,.097],[0,-.19,-.024,.078,.099],
      [0,-.054,-.016,.108,.111],[0,.027,-.025,.094,.088]], core, .1);
    basaltSlab(S, [[0,-.195,.044,.067,.051],[-.005,-.15,.047,.094,.071],
      [.006,-.035,.058,.124,.091],[.016,.005,.043,.087,.069]], basalt, -.34);
    for (const [x,z] of [[-.058,.108],[.052,.127]]) {
      basaltSlab(S, [[x,-.251,z,.06,.104],[x,-.222,z,.072,.119],
        [x,-.178,z-.039,.058,.087],[x,-.161,z-.066,.039,.049]], dark, -.08);
    }
  }, limb, { rad:.13,shadow:false });
  return k;
}

function initBestiary() {
  const I = KIT.item, cloth = C(0x3b3048), clothL = C(0x6a4a78), wrap = C(0xcdbf9a), N = { rad: .2, shadow: false };
  KIT.golem = golemKit(8);
  I.hood = new PartBatch(S => {
    S.add(gDome(8, 4), { s: [.2, .17, .21], p: [0, .19, -.03], c: cloth, l: L_CLOTH });
    S.box(.34, .24, .1, 0, .1, -.15, cloth, { l: L_CLOTH }); S.box(.3, .05, .05, 0, .2, .15, clothL, { l: L_CLOTH });
    for (const s of [-1, 1]) S.box(.06, .26, .2, s * .18, .1, -.04, mulC(cloth, .8), { l: L_CLOTH });
  }, 12, N);
  I.robe = new PartBatch(S => {
    S.add(gCyl(8, .5, true), { s: [.3, 1.12, .27], p: [0, -.12, 0], c: cloth, l: L_CLOTH, dbl: true, deform: v => { if (v.y < 0) { const j = .85 + .3 * vnoise(Math.atan2(v.z, v.x) * 2 + 3, 1, 7); v.x *= j; v.z *= j; v.y += (j - 1) * .25; } }, cf: v => .7 + .3 * sat(v.y / .56 + .5) });
    S.box(.46, .1, .28, 0, .4, 0, clothL, { l: L_CLOTH }); S.cyl(.2, .05, 0, .02, 0, COL.rope, { n: 8 });
  }, 12, N);
  I.staff = new PartBatch(S => {
    S.seg([0, -.55, 0], [0, .95, 0], .028, .024, COL.woodD, { l: L_WOOD, n: 5 });
    for (let a = 0; a < 3; a++) S.seg([0, .9, 0], [Math.cos(a * 2.1) * .09, 1.08, Math.sin(a * 2.1) * .09], .02, .008, COL.bone, { l: L_BONE, n: 4 });
    S.ico(.075, 0, 1.06, 0, [.35, 1, .5], { d: 1, emis: .2, jit: 0 });
  }, 12, N);
  I.drum = new PartBatch(S => {
    const T = new Soup(); T.cyl(.2, .2, 0, 0, 0, C(0x7a2c24), { n: 10, l: L_WOOD }); T.cyl(.205, .03, 0, .1, 0, C(0xc9b28a), { n: 10 }); T.cyl(.212, .025, 0, -.09, 0, COL.brass, { n: 10, l: L_METAL }); T.cyl(.212, .025, 0, .08, 0, COL.brass, { n: 10, l: L_METAL });
    S.merge(T, { p: [0, .1, .28], r: [.5, 0, 0], ao: null }); S.box(.05, .5, .03, .05, .26, .13, COL.leather, { r: [0, 0, .55] });
  }, 8, N);
  I.standard = new PartBatch(S => {
    S.seg([0, .1, -.14], [0, 1.55, -.2], .022, .018, COL.woodD, { l: L_WOOD, n: 4 }); S.seg([-.2, 1.42, -.2], [.2, 1.42, -.2], .016, .016, COL.woodD, { l: L_WOOD, n: 4 });
    clothPanel(S, { x0: -.18, x1: .18, yTop: 1.41, len: .56, z: -.2, col: COL.clothR, col2: mulC(COL.gold, .6), rng: makeRng(21), sway: 0, nx: 3, ny: 5 });
    PROP.skull(S, 0, 1.62, -.2, .07, 0);
  }, 8, { rad: .3, shadow: false });
  I.stick = new PartBatch(S => { S.seg([0, -.05, 0], [0, .3, 0], .02, .018, COL.bone, { l: L_BONE, n: 4 }); S.ico(.04, 0, .32, 0, COL.boneD, { d: 0, l: L_BONE }); }, 8, N);
  I.keg = new PartBatch(S => {
    const T = new Soup(); PROP.barrel(T, 0, 0, 0, .8, makeRng(3)); S.merge(T, { p: [.215, .26, -.24], r: [0, 0, HPI], ao: null });
    S.seg([0, .4, -.24], [.05, .52, -.22], .012, .01, COL.rope, { n: 3 }); S.ico(.035, .05, .53, -.22, COL.ember, { d: 0, emis: .6, jit: 0 });
    S.box(.05, .5, .03, 0, .22, .12, COL.leather, { r: [0, 0, .5] });
  }, 12, N);
  I.wraps = new PartBatch(S => {
    let k = 0; for (const [y, w, rz] of [[.12, .3, .1], [.2, .33, -.12], [.29, .35, .08], [.37, .37, -.06]]) S.box(w, .05, .25, 0, y, 0, mulC(wrap, .8 + .1 * (k++ & 1) * 3), { l: L_CLOTH, r: [0, 0, rz] });
    S.box(.05, .3, .02, .1, -.08, .12, wrap, { l: L_CLOTH, r: [0, 0, .15] });
  }, 12, N);
  I.wrapHead = new PartBatch(S => { S.cyl(.16, .07, 0, .26, 0, wrap, { n: 8, l: L_CLOTH }); S.cyl(.158, .05, 0, .09, .01, mulC(wrap, .85), { n: 8, l: L_CLOTH }); S.box(.04, .22, .02, .1, .06, -.15, wrap, { l: L_CLOTH, r: [.3, 0, .2] }); }, 12, N);
  I.crown = new PartBatch(S => {
    const gold = COL.gold, lapis = C(0x294462);
    sculptForm(S, [[0, .221, -.005, .151, .143], [0, .281, -.021, .165, .144],
      [0, .34, -.024, .153, .127], [0, .377, -.029, .085, .089]], lapis, { l: L_CLOTH, n: 12 });
    sculptForm(S, [[0, .251, -.005, .167, .143], [0, .274, -.007, .166, .148]], gold, { l: L_METAL, rough: .3, n: 12 });
    for (const sg of [-1, 1]) {
      sculptForm(S, [[sg * .119, .285, -.029, .056], [sg * .175, .21, -.034, .061, .097],
        [sg * .186, .084, .003, .056, .088], [sg * .208, -.015, .068, .044, .064]], lapis, { l: L_CLOTH, n: 8 });
      for (const h of [.17, .063]) sculptForm(S, [[sg * .181, h, .002, .056, .089],
        [sg * .182, h - .016, .008, .056, .09]], gold, { l: L_METAL, rough: .4, n: 8 });
    }
    sculptForm(S, [[0, .255, .129, .028], [0, .325, .14, .027], [0, .361, .123, .011]], gold, { l: L_METAL, rough: .31 });
  }, 2, N);
  I.funeralCollar = new PartBatch(S => {
    const lapis = C(0x214863);
    sculptForm(S, [[0, .275, .003, .206, .141], [0, .36, .003, .222, .16],
      [0, .437, -.009, .217, .135], [0, .465, -.012, .119, .105]], COL.gold, { l: L_METAL, rough: .37, n: 12 });
    sculptForm(S, [[0, .298, .004, .218, .154], [0, .335, .006, .227, .162]], lapis, { l: L_METAL, rough: .4, n: 12 });
  }, 2, N);
  I.warMantle = new PartBatch(S => {
    const leather = C(0x713d2e), tusk = C(0xeac797);
    sculptForm(S, [[.16, .29, -.039, .099, .123], [.206, .405, -.064, .165, .177],
      [.18, .502, -.074, .135, .153], [.118, .528, -.089, .083]], leather, { l: L_CLOTH });
    for (const [x, z, h] of [[.18, -.16, .82], [.294, -.08, .715], [.32, .034, .625]]) {
      sculptForm(S, [[x, .43, z, .071], [x + .052, .54, z - .025, .058],
        [x + .075, h - .065, z - .063, .028], [x + .047, h, z - .115, .003]], tusk, { l: L_BONE, rough: .56 });
    }
  }, 2, N);
  I.glacierMantle = new PartBatch(S => {
    const ice = C(0xabecff), blue = C(0x3faad8);
    for (const [x, y, z, h, tilt] of [[-.21,.43,-.07,.39,-.42],[-.085,.47,-.14,.47,-.18],
      [.06,.46,-.16,.5,.12],[.225,.42,-.08,.4,.36],[.3,.4,.047,.24,.7]]) {
      S.add(gOct(), { s: [.074,h*.69,.089], p: [x,y+h*.35,z], r: [-.36, x*2, -tilt], c: blue, rough: .18, emis: .14 });
      S.add(gOct(), { s: [.044,h*.51,.05], p: [x+tilt*.045,y+h*.55,z-.038], r: [-.36,x*2,-tilt], c: ice, rough: .18, emis: .19 });
    }
  }, 2, N);
  I.caldera = new PartBatch(S => {
    const basalt = C(0x493a3d), lava = C(0xff7928);
    for (const [x, z, h] of [[-.335,-.035,.28],[-.225,-.15,.41],[-.07,-.21,.54],[.13,-.19,.44],[.292,-.085,.33]]) {
      const side = Math.sign(x);
      sculptForm(S, [[x,.38,z,.112,.11],[x+side*.03,.48,z-.018,.096,.094],
        [x+side*.063,.46+h*.74,z-.07,.085,.07],[x+side*.084,.46+h,z-.1,.036,.045]],basalt,{ l: L_ROCK, n: 5 });
      sculptForm(S, [[x+side*.065,.45+h*.80,z-.069,.047,.037],
        [x+side*.083,.47+h,z-.094,.027,.031]],lava,{ n: 5, emis: .6 });
    }
    // The fissure sits inside the V cut by the chest plates.
    sculptForm(S, [[.012,.105,.178,.009],[-.028,.169,.184,.018],[.012,.226,.189,.025],
      [-.012,.277,.192,.013],[.055,.329,.194,.005]], lava, { n:5, emis:.78 });
    for (const sd of [-1,1]) sculptForm(S, [[sd*.035,.209,.181,.009],[sd*.104,.201,.187,.014],
      [sd*.178,.237,.182,.006]], lava, { n:5, emis:.62 });
  }, 2, N);
  I.khopesh = new PartBatch(S => {
    const g = mulC(COL.gold, .85); S.box(.04, .2, .04, 0, 0, 0, COL.leather, {}); S.box(.14, .03, .05, 0, .11, 0, g, { l: L_METAL });
    let p = [.24, 0]; for (const [y, z] of [[.4, .03], [.52, .1], [.62, .2], [.66, .32]]) { const dy = y - p[0], dz = z - p[1], l = Math.hypot(dy, dz); S.box(.02, l + .02, .075, 0, (y + p[0]) / 2, (z + p[1]) / 2, g, { l: L_METAL, rough: .35, r: [Math.atan2(dz, dy), 0, 0] }); p = [y, z]; }
    S.box(.02, .14, .07, 0, .18, 0, g, { l: L_METAL, rough: .35 });
  }, 2, N);
  I.iceclub = new PartBatch(S => {
    S.seg([0, -.12, 0], [0, .5, 0], .045, .06, COL.wood, { l: L_WOOD, n: 6 });
    for (let a = 0; a < 5; a++) S.add(gOct(), { s: [.09, .25, .09], p: [Math.cos(a * 1.26) * .07, .6 + (a & 1) * .06, Math.sin(a * 1.26) * .07], r: [Math.sin(a * 1.26) * .5, a, -Math.cos(a * 1.26) * .5], c: COL.ice, rough: .15, emis: .05 });
  }, 2, { rad: .1, shadow: false });

  KIT.spider = {
    body: new PartBatch(S => {
      const shell = C(0x7d686a), ridge = C(0xae6260), joint = C(0x443e45);
      sculptForm(S, [[0,.044,-.419,.027],[0,.052,-.355,.132,.105],[0,.057,-.225,.183,.144],
        [0,.041,-.108,.162,.125],[0,.014,-.028,.078,.071]],shell,{ n: 10, rough: .36 });
      sculptForm(S, [[0,.025,-.065,.063],[0,.018,.031,.124,.091],[0,.004,.115,.114,.083],
        [0,-.004,.19,.058,.06]],joint,{ n: 9, rough: .43 });
      for (const sg of [-1,1]) {
        sculptForm(S, [[sg*.098,.14,-.27,.014],[sg*.072,.174,-.223,.018],
          [sg*.023,.181,-.19,.008]],ridge,{ n: 5, emis: .1 });
        sculptForm(S, [[sg*.047,.006,.15,.035],[sg*.067,-.033,.192,.026],
          [sg*.057,-.075,.215,.011],[sg*.042,-.09,.195,.002]],COL.boneD,{ n: 5,l:L_BONE });
      }
    }, 70, { rad: .2 }),
    leg: new PartBatch(S => {
      const chitin = C(0x66545a);
      sculptForm(S, [[0,0,0,.033],[.087,.084,0,.028],[.211,.166,-.017,.03],
        [.247,.129,-.019,.021],[.352,-.025,-.005,.015],[.42,-.178,.007,.008],
        [.439,-.187,.012,.002]],chitin,{ n:5,rough:.42 });
    }, 560, { rad: .05, shadow: false }),
    broodCrest: new PartBatch(S => {
      const carapace = C(0x8d4d76), rim = C(0xddac87);
      sculptForm(S, [[0,.052,-.51,.028],[0,.112,-.407,.138,.131],[0,.126,-.292,.197,.176],
        [0,.073,-.149,.178,.14],[0,.053,-.076,.09,.097]],carapace,{ n:12,rough:.33 });
      for (const sg of [-1,1]) {
        for (const [z,y,w] of [[-.35,.18,.104],[-.23,.196,.154],[-.113,.14,.125]]) {
          sculptForm(S, [[sg*w*.62,y,z,.037],[sg*w,y+.049,z-.028,.026],
            [sg*(w+.034),y+.09,z-.105,.004]],rim,{ n:6,l:L_BONE });
        }
        sculptForm(S, [[sg*.063,.067,.086,.034],[sg*.106,.113,.151,.028],
          [sg*.117,.177,.126,.015],[sg*.108,.219,.087,.002]],rim,{ n:6,l:L_BONE });
      }
    }, 2, { rad:.22 })
  };
  KIT.wolf = {
    body: new PartBatch(S => {
      const coat = C(0x85818a), mane = C(0x554f5b), cheek = C(0xb3a89c);
      sculptForm(S, [[0,.018,-.398,.04],[0,.032,-.29,.134,.142],[0,.035,-.157,.134,.121],
        [0,.046,.018,.116,.139],[0,.065,.143,.156,.188],[0,.086,.235,.134,.168],
        [0,.166,.336,.103,.132],[0,.218,.43,.076,.105]],coat,{ n:10 });
      sculptForm(S, [[0,.231,.387,.064],[0,.246,.458,.116,.099],[0,.225,.54,.109,.092],
        [0,.202,.608,.063,.051],[0,.189,.697,.041,.035]],coat,{ n:9 });
      S.sph(.035,0,.196,.697,COL.black,{sc:[1.23,.69,.75],w:7,h:4});
      for (const sg of [-1,1]) {
        sculptForm(S,[[sg*.073,.26,.453,.051],[sg*.083,.331,.438,.039],[sg*.091,.399,.413,.004]],mane,{n:6});
        sculptForm(S,[[sg*.061,.18,.521,.043],[sg*.105,.163,.46,.052],[sg*.123,.11,.394,.008]],cheek,{n:6});
        sculptForm(S,[[sg*.066,.176,.333,.064],[sg*.12,.193,.234,.078],[sg*.164,.134,.134,.012]],mane,{n:7});
      }
    }, 28, { rad: .22 }),
    leg: new PartBatch(S => {
      const fur = C(0x635d62);
      sculptForm(S, [[0,.025,0,.054],[0,-.065,.006,.06],[0,-.165,-.025,.043],
        [0,-.265,-.054,.027],[0,-.361,.008,.023],[0,-.387,.039,.042,.032],[0,-.389,.087,.019]],fur,{n:7});
    }, 112, { rad: .05, shadow: false }),
    tail: new PartBatch(S => { sculptForm(S,[[0,.014,0,.041],[0,-.012,-.098,.068,.071],
      [.009,-.056,-.212,.077,.081],[.022,-.105,-.306,.054,.056],[.024,-.163,-.367,.009]],C(0x6f636b),{n:8}); }, 28, { rad:.06,shadow:false })
  };
  KIT.wraith = {
    body: new PartBatch(S => {
      const c = [.2, .25, .32], cd = [.12, .15, .2];
      S.add(gCyl(8, .32, true), { s: [.36, .96, .36], p: [0, .5, 0], c, l: L_CLOTH, dbl: true, emis: .012, deform: v => { if (v.y < 0) { const j = .75 + .55 * vnoise(Math.atan2(v.z, v.x) * 2.3 + 1, 2, 9); v.x *= j; v.z = v.z * j - .12; v.y += (j - 1) * .3; } }, cf: v => .55 + .45 * sat(v.y / .48 + .5) });
      S.ico(.22, 0, .9, -.02, cd, { sc: [1.3, .45, .95], d: 1, l: L_CLOTH });
      S.add(gDome(8, 4), { s: [.19, .2, .2], p: [0, 1.06, -.03], c: cd, l: L_CLOTH }); S.box(.3, .22, .1, 0, .98, -.14, cd, { l: L_CLOTH });
      S.sph(.115, 0, 1.03, .05, COL.bone, { sc: [1, 1.05, 1], l: L_BONE, w: 7, h: 5, smooth: false, emis: .03 }); S.box(.11, .06, .08, 0, .93, .1, COL.boneD, { l: L_BONE });
      for (const s of [-1, 1]) S.box(.045, .045, .03, s * .045, 1.04, .15, COL.black, { jit: 0 });
    }, 30, { rad: .3 }),
    arm: new PartBatch(S => { const c = [.16, .2, .27]; S.seg([0, 0, 0], [0, -.1, .3], .075, .05, c, { l: L_CLOTH, n: 5 }); for (let k = -1; k <= 1; k++) S.seg([k * .025, -.1, .3], [k * .05, -.16, .42], .012, .006, COL.bone, { n: 3, l: L_BONE }); }, 60, { rad: .08, shadow: false }),
  };
  KIT.garg = {
    body: new PartBatch(S => {
      const st = [.3, .31, .35], sd = [.2, .21, .24];
      S.ico(.17, 0, 0, 0, st, { sc: [.9, 1.0, 1.05], d: 1, l: L_ROCK }); S.ico(.11, 0, .13, .17, st, { sc: [.95, .9, 1.05], d: 1, l: L_ROCK }); S.box(.1, .06, .1, 0, .08, .27, sd, { l: L_ROCK });
      for (const s of [-1, 1]) {
        S.seg([s * .06, .2, .14], [s * .13, .3, .04], .03, .02, sd, { n: 4 }); S.seg([s * .13, .3, .04], [s * .12, .36, -.08], .02, .006, sd, { n: 4 }); S.box(.03, .03, .02, s * .045, .15, .265, COL.black, { jit: 0 });
        S.seg([s * .12, -.02, .08], [s * .15, -.16, .2], .04, .028, sd, { n: 4 }); S.seg([s * .09, -.1, -.08], [s * .12, -.24, 0], .045, .03, sd, { n: 4 });
      }
      S.seg([0, -.05, -.15], [0, -.14, -.42], .04, .012, sd, { n: 4 }); S.cone(.04, .08, 0, -.15, -.46, sd, { n: 4, r: [-HPI, 0, 0] });
    }, 24, { rad: .2 }),
    wing: new PartBatch(S => creatureWing(S, .83, C(0x767786), C(0x635d73)), 48, { rad: .15, shadow: false }),
  };
  KIT.wisp = { core: new PartBatch(S => { S.ico(.07, 0, 0, 0, [.5, .5, .5], { d: 1, emis: .45, jit: 0 }); }, 60, { rad: .07, shadow: false }) };
  const tc = [.2, .29, .15], tcd = [.13, .2, .1], pale = [.46, .46, .28];
  const toadLeg = sg => new PartBatch(S => { S.seg([0, 0, 0], [sg * .17, .05, -.1], .075, .06, tc, { n: 5 }); S.seg([sg * .17, .05, -.1], [sg * .2, -.12, .08], .055, .04, tcd, { n: 5 }); S.box(.1, .03, .18, sg * .21, -.14, .14, tcd, {}); }, 40, { rad: .1, shadow: false });
  KIT.toad = {
    body: new PartBatch(S => {
      S.ico(.27, 0, .17, -.02, tc, { sc: [1.1, .72, 1.2], d: 1, c2: [pale[0], pale[1], pale[2], v => smooth(0, -.14, v.y)] }); S.ico(.19, 0, .2, .2, tc, { sc: [1.15, .68, 1.0], d: 1 });
      S.box(.34, .02, .2, 0, .15, .27, [.05, .06, .04], { jit: 0 }); S.ico(.12, 0, .08, .26, pale, { sc: [1.1, .7, .8], d: 1 });
      for (const s of [-1, 1]) { S.sph(.075, s * .12, .33, .2, tcd, { w: 6, h: 4 }); S.box(.05, .05, .03, s * .125, .345, .265, COL.black, { jit: 0 }); S.seg([s * .2, .1, .16], [s * .26, -.02, .26], .045, .035, tcd, { n: 4 }); S.box(.08, .025, .1, s * .27, -.03, .3, tcd, {}); }
      for (const [x, y, z] of [[.1, .34, -.1], [-.14, .31, -.02], [.02, .36, -.2], [-.05, .33, .05]]) S.ico(.035, x, y, z, tcd, { d: 0 });
    }, 40, { rad: .3 }),
    legR: toadLeg(1), legL: toadLeg(-1),
  };
}

function rigSpider(e) {
  const K = KIT.spider, s = e.scale || 1, fl = e.flash || 0, ph = e.ph, mv = e.mv, Z = [.15, .08, 0, -.08], A = [1.0, .4, -.3, -.9];
  const M0 = xf(_M[0], null, e.x, e.y + (.19 + Math.abs(Math.sin(ph * 2)) * .015 * mv) * s, e.z, -(e.flinch || 0) * .3, e.yaw, Math.sin(ph) * .04 * mv, s, s, s);
  K.body.put(M0, fl, e.tint);
  if (e.type === 'queen') {
    const lift = (e.cast || 0) * .13;
    K.broodCrest.put(xf(_M[10], M0, 0, lift * .17, -.02, lift, 0, 0), fl);
  }
  for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) {
    const g = (((i + (sd > 0 ? 0 : 1)) & 1) ? PI : 0) + i * .23, a = A[i] + Math.sin(ph * 2 + g) * .32 * mv, lift = Math.max(0, Math.cos(ph * 2 + g)) * .3 * mv;
    K.leg.put(xf(_M[1 + i * 2 + (sd > 0 ? 0 : 1)], M0, sd * .09, 0, Z[i], 0, sd > 0 ? -a : PI + a, lift), fl, e.tint);
  }
  return M0;
}
function rigWolf(e) {
  const K = KIT.wolf, ph = e.ph, s = e.scale || 1, fl = e.flash || 0, mv = e.mv, g = Math.sin(ph * 2);
  const M0 = xf(_M[0], null, e.x, e.y + (.414 + Math.max(0, -g) * .093 * mv) * s, e.z, g * .135 * mv - (e.flinch || 0) * .4, e.yaw, 0, s, s, s);
  K.body.put(M0, fl, e.tint);
  for (let i = 0; i < 4; i++) { const fr = i < 2, sd = (i & 1) ? -1 : 1, a = Math.sin(ph * 2 + (fr ? 0 : 2.6) + (sd > 0 ? 0 : .5)) * .85 * mv; K.leg.put(xf(_M[4 + i], M0, sd * .1, -.04, fr ? .2 : -.26, a, 0, 0), fl, e.tint); }
  K.tail.put(xf(_M[8], M0, 0, .06, -.4, -.3 + g * .2 * mv, Math.sin(ph + 1) * .3, 0), fl, e.tint);
  return M0;
}
function rigWraith(e) {
  const K = KIT.wraith, s = e.scale || 1, fl = e.flash || 0, t = SH.uTime.value + (e.lseed || 0);
  const M0 = xf(_M[0], null, e.x, e.y + (.22 + Math.sin(t * 2.1) * .07) * s, e.z, .16 * e.mv - (e.flinch || 0) * .4, e.yaw, Math.sin(t * 1.3) * .06, s, s, s);
  K.body.put(M0, fl, e.tint);
  for (const sd of [-1, 1]) K.arm.put(xf(_M[sd > 0 ? 1 : 2], M0, sd * .22, .84, .04, -.25 + Math.sin(t * 1.7 + sd) * .22, sd * -.25, 0), fl, e.tint);
  return M0;
}
function rigWisp(e) {
  const s = (e.scale || 1) * (1 + .15 * Math.sin(SH.uTime.value * 9 + (e.lseed || 0) * 5));
  const M0 = xf(_M[0], null, e.x, e.y, e.z, 0, e.yaw, 0, s, s, s); KIT.wisp.core.put(M0, e.flash || 0, e.tint); return M0;
}
function rigToad(e) {
  const K = KIT.toad, s = e.scale || 1, h = e.hop || 0, fl = e.flash || 0;
  let y = 0, pitch = 0, ext = 0, sq = 1;
  if (h < .22) sq = 1 - .22 * easeOut(h / .22);
  else if (h < .62) { const u = (h - .22) / .4; y = Math.sin(u * PI) * .5; pitch = -.45 * Math.cos(u * PI); ext = Math.sin(Math.min(1, u * 1.5) * PI); sq = 1.08; }
  else if (h < .78) sq = 1 - .25 * Math.sin((h - .62) / .16 * PI);
  sq *= 1 - (e.flinch || 0) * .2;
  const M0 = xf(_M[0], null, e.x, e.y + (.1 + y) * s, e.z, pitch, e.yaw, 0, s, s * sq, s);
  K.body.put(M0, fl, e.tint);
  K.legR.put(xf(_M[1], M0, .17, .06, -.14, -ext * .9, 0, 0), fl, e.tint); K.legL.put(xf(_M[2], M0, -.17, .06, -.14, -ext * .9, 0, 0), fl, e.tint);
  return M0;
}
