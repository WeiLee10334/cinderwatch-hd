function initHeroArt() {
  const red=C(0xef354c), blue=C(0x275f93), green=C(0x198c70), ruby=C(0xe33771), trim=C(0xffda89);
  const steel=C(0x6585aa), hair=C(0x284a41), silver=C(0xcbd8d7), leather=C(0x805339);
  const darkHair=C(0x40332d), teal=C(0x75f2d8), wine=C(0x7c244a), gold=C(0xfbc16a);
  const cloth={l:L_CLOTH,n:10,emis:.07}, metal={l:L_METAL,rough:.34,n:10,emis:.055};
  const firstPart=PartBatch.all.length;
  KIT.heroes={};
  // Sections along a free edge. Fold and lining are visible from the isometric camera.
  function ribbon(S, path, color, edge) {
    const shade=mulC(color,.65), spec={emis:.10};
    const sections=path.map(([x,y,z,w,roll])=>[-1,-.84,0,.84,1].map(u=>[
      x+u*w*Math.cos(roll), y+u*w*Math.sin(roll), z+Math.abs(u)*w*.3]));
    for (let i=1;i<sections.length;i++) for(let j=0;j<4;j++) {
      const [a,b]=sections[i-1].slice(j,j+2), [d,c]=sections[i].slice(j,j+2);
      const stripe=j===0 || j===3;
      S.quad(a,b,c,d,stripe?edge:color,L_CLOTH,.68,spec);
      S.quad(d,c,b,a,stripe?edge:shade,L_CLOTH,.78,spec);
    }
  }
  function face(S,kind) {
    const skin={mage:C(0xc6906d),ranger:C(0xd59965),duelist:C(0xb7795c),vanguard:C(0xd5a682)}[kind], knight=kind==='vanguard';
    const male=knight || kind==='mage', jaw=male?.104:.078;
    sculptForm(S,[[0,.012,.047,jaw*.5,.036],[0,.039,.039,jaw*.83,.073],
      [0,.082,.031,jaw,.082],[0,.123,.023,.111,.09],
      [0,.163,.015,.114,.094],[0,.206,-.008,.098,.083]],skin,{n:14,emis:.09});
    sculptForm(S,[[0,.078,.106,.015],[0,.095,.119,.022,.019],[0,.145,.092,.012]],skin,{n:7,emis:.05});
    sculptForm(S,[[-.037,.071,.105,.004],[0,.069,.118,.006],[.031,.073,.106,.003]],
      kind==='duelist'?C(0x8a3f51):C(0x96614f),{n:5,emis:.07});
    for(const side of [-1,1]) {
      S.sph(.016,side*.045,.133,.105,C(0xedd7bb),{sc:[1.4,.49,.37],w:6,h:4,emis:.13});
      S.sph(.011,side*.043,.133,.111,darkHair,{sc:[.93,.76,.43],w:6,h:4});
      sculptForm(S,[[side*.026,.145,.109,.006],[side*.054,.155,.101,male?.011:.007],
        [side*.077,.151,.088,.003]],darkHair,{n:5,emis:.04});
      if(kind==='ranger') {
        sculptForm(S,[[side*.079,.111,-.002,.03],[side*.14,.148,-.014,.03,.016],
          [side*.197,.203,-.062,.002]],skin,{n:6});
        S.sph(.013,side*.14,.133,-.008,gold,{sc:[.6,1.3,.65],w:6,h:4,l:L_METAL});
      }
    }
    const hairTone=kind==='ranger'?hair:kind==='duelist'?C(0x84375d):kind==='mage'?C(0x64524a):C(0x614337);
    const mage=kind==='mage';
    S.add(gDome(12,5),{s:[.123,mage?.077:.107,.122],p:[0,mage?.172:.159,mage?-.047:-.018],c:hairTone,smooth:true});
    if(knight) {
      for(let i=-1;i<=1;i++) sculptForm(S,[[i*.060,.190,.080,.030],[i*.062+.016,.256,.023,.043,.039],
        [i*.069+.045,.269,-.044,.037,.032],[i*.079+.056,.211,-.124,.011,.019]],
        mulC(hairTone,1.25+i*.26),{n:7,emis:.08});
      sculptForm(S,[[-.095,.157,.069,.013],[-.060,.194,.104,.035],
        [.000,.212,.097,.038],[.066,.240,.038,.019]],hairTone,{n:8,emis:.07});
      for (const side of [-1,1]) sculptForm(S,[[side*.091,.114,-.008,.024],
        [side*.095,.17,-.018,.026],[side*.075,.202,-.037,.026]],darkHair,{n:7});
    } else if(kind==='mage') {
      // A broad salt-and-pepper sweep, high receding temples and full goatee
      // remain identifiable when all the finer features collapse into pixels.
      sculptForm(S,[[-.085,.191,.035,.029],[-.044,.231,.048,.047],[.019,.248,.021,.048],
        [.067,.238,-.036,.037],[.091,.211,-.096,.018]],C(0x75655b),{n:9,emis:.09});
      for (const side of [-1,1]) {
        sculptForm(S,[[side*.095,.094,.032,.014],[side*.103,.146,.036,.029,.024],
          [side*.098,.187,.007,.037,.030],[side*.083,.216,-.061,.026],
          [side*.061,.217,-.101,.015]],silver,{n:8,emis:.14});
        sculptForm(S,[[side*.10,.116,.040,.019],[side*.084,.074,.081,.025],
          [side*.056,.038,.106,.021]],C(0x7a6b60),{n:7,emis:.10});
        sculptForm(S,[[side*.006,.084,.127,.012],[side*.030,.079,.122,.014],
          [side*.059,.065,.11,.007]],darkHair,{n:6});
      }
      sculptForm(S,[[0,-.029,.082,.014,.012],[0,.005,.092,.049,.031],
        [0,.035,.096,.069,.029],[0,.061,.090,.058,.025]],C(0x74665f),{n:9,emis:.10});
      sculptForm(S,[[0,-.022,.088,.006],[.007,.005,.118,.013],[.015,.034,.124,.011]],silver,{n:6,emis:.12});
    } else if(kind==='ranger') {
      for(const side of [-1,1]) sculptForm(S,[[side*.021,.216,.089,.026],[side*.063,.228,.055,.042],
        [side*.104,.197,.023,.039],[side*.119,.125,.039,.031],[side*.136,.072,.039,.011]],
        mulC(hair,1.8),{n:7,emis:.11});
      for(const side of [-1,1]) sculptForm(S,[[side*.069,.218,.064,.016],[side*.118,.203,.002,.028],
        [side*.171,.245,-.075,.029,.012],[side*.211,.308,-.134,.002]],gold,metal);
      sculptForm(S,[[.02,.238,-.065,.046],[.056,.156,-.112,.071],[.103,.065,-.144,.063],
        [.134,-.064,-.116,.056],[.161,-.146,-.044,.041],[.146,-.211,.003,.013]],hair,{n:9});
      for(let j=0;j<3;j++)S.sph(.02,.092+j*.027,.106-j*.093,-.14+j*.019,gold,{sc:[1.9,.49,1.2],w:7,h:4});
    } else {
      const locks=C(0x733957);
      sculptForm(S,[[.092,.171,.061,.026],[.061,.215,.087,.049],[.018,.242,.067,.052],
        [-.071,.228,.071,.052],[-.104,.185,.073,.039],[-.110,.107,.064,.027],[-.135,.066,.026,.009]],
        C(0x8d4264),{n:8,emis:.10});
      S.sph(.088,.014,.277,-.084,locks,{sc:[1,.85,1],w:9,h:5});
      sculptForm(S,[[0,.24,-.069,.081,.066],[.012,.261,-.08,.085,.071]],gold,metal);
      sculptForm(S,[[.068,.244,-.069,.049],[.144,.191,-.087,.058],
        [.181,.077,-.06,.049],[.169,-.017,-.01,.027],[.14,-.059,.014,.007]],locks,{n:7});
      S.add(gOct(),{s:[.036,.071,.018],p:[-.031,.229,.082],c:C(0xfa467f),rough:.25,emis:.16});
      for (const side of [-1,1]) S.sph(.016,side*.109,.097,.016,gold,{sc:[.7,1.7,.75],w:7,h:4});
    }
  }
  for(const [kind,color] of Object.entries({vanguard:red,mage:blue,ranger:green,duelist:ruby})) {
    const kit={...KIT.foot};
    kit.head=new PartBatch(S=>face(S,kind),1,{rad:.16});
    kit.mantle=new PartBatch(S=>{
      if(kind==='vanguard') {
        ribbon(S,[[.105,.025,-.04,.122,.17],[.095,-.149,-.18,.224,.08],[.045,-.37,-.261,.248,.2],
          [-.047,-.55,-.33,.238,.35],[-.146,-.70,-.43,.194,.6]],red,trim);
      } else if(kind==='mage') {
        for(const side of [-1,1]) ribbon(S,[[side*.116,.014,-.04,.071,side*.14],[side*.126,-.16,-.147,.108,-side*.16],
          [side*.14,-.40,-.211,.12,-side*.24],[side*.188,-.69,-.26,.10,-side*.42],
          [side*.256,-.80,-.294,.041,-side*.6]],side<0?C(0x21a99b):blue,trim);
      } else if(kind==='ranger') {
        ribbon(S,[[-.117,.026,-.043,.118,-.24],[-.15,-.12,-.164,.135,-.26],[-.198,-.28,-.224,.138,-.34],
          [-.272,-.411,-.296,.092,-.54],[-.357,-.50,-.377,.012,-.66]],green,gold);
      } else {
        for(const side of [-1,1]) ribbon(S,[[side*.113,-.272,-.107,.065,side*.18],
          [side*.15,-.399,-.175,.079,side*.34],[side*.22,-.461,-.253,.081,side*.48],
          [side*.312,-.45,-.312,.056,side*.8],[side*.399,-.51,-.392,.015,side*.96]],side<0?ruby:C(0xff6490),gold);
      }
    },1,{rad:.16});
    kit.torso=new PartBatch(S=>{
      const knight=kind==='vanguard', duelist=kind==='duelist';
      sculptForm(S,[[0,-.064,0,knight?.165:.136,.106],[0,.112,0,knight?.158:.119,.101],
        [0,.267,.011,knight?.204:.161,.129],[0,.37,-.002,knight?.243:.182,.13],
        [0,.431,-.012,.11,.093]],knight?steel:color,knight || duelist?metal:cloth);
      if(knight){
        // A sloped gorget, overlapping breastplate and a split surcoat read above his shield.
        sculptForm(S,[[0,.319,.018,.199,.151],[0,.381,.015,.215,.158],
          [0,.424,.003,.131,.117]],C(0x9ab1c2),metal);
        sculptForm(S,[[0,.150,.023,.158,.112],[0,.175,.018,.166,.123]],trim,metal);
        ribbon(S,[[0,.071,.109,.083,.10],[.011,-.116,.127,.101,-.03],[.020,-.287,.147,.079,-.17]],red,gold);
        for(const side of [-1,1]) {
          sculptForm(S,[[side*.231,.349,.003,.117,.131],[side*.239,.396,-.013,.124,.144],
            [side*.221,.449,-.022,.092,.103],[side*.195,.478,-.025,.044,.075]],steel,metal);
          sculptForm(S,[[side*.233,.355,.005,.118,.136],[side*.237,.373,-.004,.127,.141]],trim,metal);
        }
        sculptForm(S,[[0,.181,.124,.009],[0,.302,.151,.041],[0,.4,.117,.014]],trim,metal);
      } else if(kind==='mage'){
        sculptForm(S,[[0,-.386,0,.212,.165],[0,-.24,0,.188,.144],[0,.038,0,.143,.112]],blue,cloth);
        for(const side of [-1,1]) ribbon(S,[[side*.088,.334,.109,.047,-side*.55],
          [side*.041,.168,.137,.038,-side*.54],[side*.082,.005,.116,.035,-side*.2],
          [side*.110,-.235,.128,.051,-side*.12],[side*.143,-.408,.132,.039,-side*.28]],
          side<0?C(0x398982):C(0x1f4968),gold);
        sculptForm(S,[[0,.334,-.012,.169,.129],[0,.403,-.031,.188,.13],
          [0,.492,-.06,.139,.106]],blue,cloth);
        sculptForm(S,[[0,.008,.012,.148,.111],[0,.055,.009,.147,.115]],teal,cloth);
        for (const side of [-1,1]) sculptForm(S,[[side*.031,.144,.114,.009],
          [side*.062,.28,.143,.014],[side*.127,.399,.075,.017]],teal,{n:5,emis:.14});
      } else if(kind==='ranger') {
        sculptForm(S,[[0,-.073,.007,.13,.094],[0,-.009,.014,.149,.11],[0,.054,.009,.131,.101]],leather,cloth);
        for(const side of [-1,1]) ribbon(S,[[side*.10,.08,.069,.052,side*.34],[side*.122,-.068,.103,.066,side*.43],
          [side*.159,-.206,.09,.038,side*.51],[side*.176,-.269,.087,.009,side*.56]],green,gold);
        sculptForm(S,[[.099,.016,.073,.03],[-.018,.21,.139,.035],[-.155,.373,.069,.034]],leather,{n:7});
        sculptForm(S,[[.04,.13,.117,.016,.013],[-.061,.236,.15,.031,.024],
          [-.131,.322,.102,.06,.021],[-.191,.389,.054,.022,.014]],trim,metal);
        for (const side of [-1,1]) sculptForm(S,[[side*.177,.357,0,.072,.097],
          [side*.184,.38,-.009,.081,.104],[side*.158,.427,-.015,.055,.077]],gold,metal);
        sculptForm(S,[[-.09,-.09,-.14,.049],[.088,.368,-.18,.06]],leather,{n:7});
        for(let i=0;i<3;i++) S.seg([.07+i*.028,.32,-.18],[.1+i*.038,.52+(i%2)*.06,-.199],.009,.014,trim,{n:4});
      } else {
        // Two offset skirt panels and a gold shoulder fan give the duelist a
        // narrow waist and a flourished silhouette even from the back.
        for (const side of [-1,1]) {
          const length=side<0?.43:.31;
          sculptForm(S,[[side*.181,-length,-.061,.036,.04],[side*.157,-.249,-.043,.072,.07],
            [side*.133,-.117,-.008,.085,.095],[side*.127,.012,-.004,.05,.084]],side<0?ruby:wine,cloth);
          sculptForm(S,[[side*.115,.091,.07,.015],[side*.111,.228,.112,.021],
            [side*.151,.323,.066,.027]],gold,metal);
        }
        sculptForm(S,[[0,.004,.004,.15,.117],[0,.056,.005,.139,.115]],gold,metal);
        S.add(gOct(),{s:[.05,.07,.027],p:[0,.051,.109],c:C(0xfe3766),rough:.21,emis:.19});
        for (let j=0;j<3;j++) {
          const x=-.183-j*.032;
          sculptForm(S,[[x+.027,.367,-.02+j*.036,.036],[x,.433,-.024+j*.032,.047],
            [x-.051,.487+j*.02,-.068+j*.04,.003]],j===1?ruby:gold,metal);
        }
      }
    },1,{rad:.22});
    kit.lArm=new PartBatch(S=>{
      const cuff=kind==='vanguard'?steel:kind==='mage'?blue:kind==='ranger'?C(0x338875):ruby;
      sculptForm(S,[[0,.018,0,.047],[0,-.044,-.006,.076,.063],[0,-.132,.002,.062,.052],
        [0,-.219,.013,.039]],cuff,kind==='mage'?cloth:metal);
      sculptForm(S,[[0,-.049,-.005,.077,.066],[0,-.070,-.003,.077,.064]],trim,metal);
      S.sph(.052,0,-.25,.012,kind==='vanguard'?steel:leather,{sc:[.88,1.25,.88],w:7,h:4,emis:.05});
    },2,{rad:.08,shadow:false});
    kit.lLeg=new PartBatch(S=>{
      const outer=kind==='vanguard'?steel:kind==='duelist'?wine:leather;
      const finish=kind==='vanguard'?metal:cloth;
      sculptForm(S,[[0,.018,.004,.057],[0,-.026,.013,.072,.068],[0,-.098,-.005,.071,.059],
        [0,-.199,-.008,.044,.045],[0,-.252,.017,.049,.059],[0,-.284,.052,.064,.105],
        [0,-.274,.145,.036,.031]],outer,finish);
      sculptForm(S,[[0,-.026,.061,.043,.021],[0,-.060,.065,.045,.022],
        [0,-.169,.039,.020,.014],[0,-.206,.036,.006]],kind==='mage'?blue:trim,metal);
    },2,{rad:.10,shadow:false});
    KIT.heroes[kind]=kit;
  }
  KIT.heroSword=new PartBatch(S=>{
    sculptForm(S,[[0,-.144,0,.026],[0,.1,0,.031]],leather,{n:8});
    sculptForm(S,[[-.184,.18,0,.01],[-.116,.142,0,.035],[0,.129,0,.056],
      [.116,.142,0,.035],[.184,.18,0,.01]],gold,metal);
    const edge=C(0xecf9ff), flat=C(0x85accb);
    const rows=[[.15,.062,.033],[.22,.091,.04],[.32,.065,.03],[.75,.059,.021],[.91,.028,.012],[1.01,0,0]];
    for(let i=1;i<rows.length;i++){
      const [y,w,d]=rows[i-1], [Y,W,D]=rows[i];
      for(const side of [-1,1]) for(const front of [-1,1]) {
        const a=[side*w,y,0], b=[0,y,front*d], c=[0,Y,front*D], e=[side*W,Y,0];
        if(side*front>0) S.quad(b,a,e,c,edge,L_METAL,.26,{emis:.14});
        else S.quad(a,b,c,e,flat,L_METAL,.28,{emis:.1});
      }
    }
    S.add(gOct(),{s:[.04,.073,.031],p:[0,.16,.019],c:C(0xfc6855),emis:.2});
  },1,{rad:.11});
  KIT.heroShield=new PartBatch(S=>{
    const rim=[[0,.374,.018],[-.178,.287,.019],[-.245,.177,.005],[-.191,-.095,.022],
      [-.105,-.241,.05],[0,-.364,.071],[.105,-.241,.05],[.191,-.095,.022],[.245,.177,.005],[.178,.287,.019]];
    for(let i=0;i<rim.length;i++){
      const a=rim[i],b=rim[(i+1)%rim.length],inner=v=>[v[0]*.82,v[1]*.84,v[2]+.025];
      S.quad(a,b,inner(b),inner(a),gold,L_METAL,.31,{emis:.12});
      S.tri(inner(a),inner(b),[0,.085,.139],i<5?blue:steel,L_METAL,.42,{emis:.09});
      S.tri(b,a,[0,.04,-.027],leather,L_CLOTH,.7);
    }
    for(const side of [-1,1]) sculptForm(S,[[side*.012,.044,.14,.027],[side*.073,.097,.116,.044,.014],
      [side*.147,.17,.085,.022,.012],[side*.189,.243,.063,.002]],trim,metal);
    S.add(gOct(),{s:[.062,.105,.028],p:[0,.082,.14],c:trim,rough:.3,emis:.23});
  },1,{rad:.15});
  KIT.heroes.ranger.bow=new PartBatch(S=>{
    for(const side of [-1,1]){
      sculptForm(S,[[0,0,.016,.034],[0,side*.16,.032,.045,.033],[.021,side*.36,.092,.052,.034],
        [.036,side*.50,.081,.039,.025],[.025,side*.62,-.035,.026],[.004,side*.74,-.10,.014],
        [-.023,side*.78,-.069,.003]],gold,metal);
      sculptForm(S,[[0,side*.11,.05,.019],[.016,side*.315,.115,.023],[.036,side*.461,.099,.012]],
        green,{n:6,emis:.25});
      S.seg([.004,side*.74,-.10],[0,0,-.205],.008,.009,trim,{n:4,emis:.26});
    }
    sculptForm(S,[[0,-.095,.012,.033],[0,.095,.013,.033]],leather,{n:6});
  },1,{rad:.09,shadow:false});
  KIT.duelBlade=new PartBatch(S=>{
    sculptForm(S,[[0,-.108,0,.022],[0,.091,0,.025]],wine,{n:7});
    sculptForm(S,[[-.105,.081,-.001,.009],[-.06,.117,0,.025],[.032,.106,0,.023],
      [.079,.138,0,.007]],gold,metal);
    sculptForm(S,[[0,.112,0,.047,.017],[-.025,.255,0,.069,.018],
      [-.069,.428,-.002,.061,.013],[-.146,.612,-.006,.044,.009],[-.228,.697,-.008,.002,.002]],
      C(0xffd3dc),{n:4,l:L_METAL,rough:.27,emis:.12});
    S.add(gOct(),{s:[.033,.053,.021],p:[0,.108,.017],c:C(0xe93467),rough:.28,emis:.18});
  },2,{rad:.08});
  KIT.heroStaff=new PartBatch(S=>{
    sculptForm(S,[[0,-.49,0,.023],[0,.24,0,.027],[-.013,.72,.006,.035],[0,.864,0,.048]],leather,{n:8,l:L_WOOD});
    for(let ring=0;ring<2;ring++){
      const turn=ring*.89, points=[];
      for(let i=0;i<=12;i++){
        const angle=TAU*i/12, x=.176*Math.sin(angle);
        points.push([x*Math.cos(turn),.992+.201*Math.cos(angle),x*Math.sin(turn),ring?.012:.018]);
      }
      sculptForm(S,points,ring?teal:gold,{...metal,n:6,emis:ring?.35:.14});
    }
    S.add(gOct(),{s:[.092,.147,.074],p:[0,.994,0],r:[0,.35,0],c:teal,rough:.22,emis:.72});
  },1,{rad:.11});
  // Paint a broad highlight and a cool turning plane into the actual vertex
  // colors. At battlefield scale a face or breastplate is only a few pixels.
  for (const part of PartBatch.all.slice(firstPart)) {
    const geometry=part.mesh.geometry, colors=geometry.getAttribute('color'), normals=geometry.getAttribute('normal');
    for(let i=0;i<colors.count;i++) {
      const key=normals.getY(i)*.59-normals.getX(i)*.33+normals.getZ(i)*.19;
      const light=.82+.39*key;
      colors.setXYZ(i,colors.getX(i)*light*(1+.10*key),colors.getY(i)*light,
        colors.getZ(i)*light*(1-.12*key));
    }
  }
}

// One hero is present at a time. Poses and flight paths use shared geometry and
// the existing sprite/segment batches; casting creates no Three.js objects.
const heroPose = {};
function heroBattlePose(h) {
  const p=heroPose, a=h.ultAnim||0, phase=1-a;
  const arc=a>0?Math.sin(PI*phase):0, early=arc*a, late=arc*phase;
  const step=Math.sin(h.ph)*h.mv;
  p.shR=0; p.shL=0; p.elR=0; p.elL=0; p.rzR=0; p.rzL=0; p.blade=0;
  p.offhand=0; p.bowPitch=0; p.bowRoll=0; p.twist=0; p.lift=0; p.turn=0; p.dip=0; p.lean=.08*h.mv;
  p.lunge=0; p.scale=h.kind==='vanguard'?1.35:1.28;
  if(h.kind==='vanguard') {
    p.shR=-.31-.23*step; p.elR=-.16; p.rzR=-.25; p.blade=-.58;
    // Plant the shield, swing the sword and settle back into the guarded stance.
    p.shL=-.70*arc; p.rzL=.5*arc; p.shR-=2.25*early;
    p.blade+=2.45*late; p.twist=-1.16*early+1.3*late; p.dip=.12*arc; p.lunge=.14*late;
  } else if(h.kind==='mage') {
    p.rzR=-.31; p.rzL=.2+arc*.38; p.shL=-.37-1.4*arc;
    p.shR-=.25+1.8*early; p.elR=.17*arc; p.lift=.46*arc;
    p.twist=.20+.5*arc; p.blade=.16-.42*arc;
  } else if(h.kind==='ranger') {
    // Rest the bow across the hip between targets. Only draw to the cheek when engaged.
    const rest=h.target || a>0?0:1;
    p.shL=.86*rest+.16*step; p.shR=.62*rest-.24*step; p.elR=-.42*rest;
    p.bowPitch=-.84*rest; p.bowRoll=-.46*rest;
    p.rzL=.17+.33*arc; p.rzR=-.24; p.shL-=.65*arc; p.shR-=.35*arc;
    p.elR-=1.30*early; p.twist=.25+.48*arc; p.lean-=.17*arc;
  } else {
    p.elR=-.27; p.rzR=-.28-.58*arc; p.rzL=.22+.65*arc;
    p.shR=-.36-.24*step-.71*early; p.shL-=.19-.24*step+.65*late;
    p.blade=.46+1.15*arc; p.offhand=-.47-1.38*arc; p.dip=.12*arc;
    p.turn=a>0?TAU*easeInOut(phase):0; p.lift=.13*arc; p.lunge=.19*late;
  }
  return p;
}

function heroUltimateFX(h, targets) {
  if(h.kind==='vanguard') {
    fxTimed(4,h.x,h.y+.09,h.z,6.6,6.6,3.5,1.34,.29,1,.72,{ground:true});
    fxTimed(5,h.x,h.y+.6,h.z,3.0,2.0,2.8,1.54,.42,.8,.46);
  } else if(h.kind==='mage') {
    const centre=targets[0] || h.ultTarget;
    if(!centre) return;
    fxTimed(4,centre.x,centre.y+.1,centre.z,5.4,5.4,.27,2.1,2.6,.94,.72,{ground:true});
    fxTimed(5,centre.x,centre.y+.61,centre.z,2.4,3.6,.54,2.8,3.2,.9,.52);
  } else if(h.kind==='ranger') {
    // Freeze the volley endpoints at release even if a victim immediately dies.
    h.volleyMarks=targets.slice(0,5).map(m=>({x:m.x,y:m.y+(m.hitH||0),z:m.z}));
    for(const mark of h.volleyMarks) fxTimed(5,mark.x,mark.y+.15,mark.z,1.8,1.8,1.1,2.5,.5,.84,.46);
  } else {
    fxTimed(4,h.x,h.y+.06,h.z,3.25,3.25,2.8,.38,1.08,.84,.61,{ground:true});
  }
}
function heroDuelCutFX(h,m,index) {
  const size=index===2?2.85:2.13, rot=index%2?-.96:.7;
  fxTimed(7,m.x,m.y+(m.hitH||.55),m.z,size,size,3.6,.55,1.49,.96,.30,{rot});
  if(index===2)fxTimed(7,m.x,m.y+(m.hitH||.55),m.z,size,size,3.2,1.84,.83,.97,.34,{rot:-rot});
}

function drawHeroSpell(h) {
  const a=h.ultAnim||0, p=1-a;
  if(h.kind==='vanguard' && h.guardTime>0) {
    const opacity=Math.min(1,h.guardTime*3)*.7;
    // Three lit facets revolve slowly around the shield bearer.
    for(let i=0;i<3;i++){
      const theta=G.t*1.25+i*TAU/3, x=h.x+.65*Math.cos(theta), z=h.z+.65*Math.sin(theta);
      FX.segs.push(x,h.y+.22,z,.022,x,h.y+1.33,z,.045,2.65,1.5,.35,opacity);
    }
  }
  if(a<=0) {h.volleyMarks=null;return;}
  if(h.kind==='mage' && h.ultTarget) {
    const m=h.ultTarget, height=4.4*a, spread=.31*a;
    for(let i=0;i<3;i++){
      const ang=i*TAU/3+p*5, x=m.x+Math.cos(ang)*spread, z=m.z+Math.sin(ang)*spread;
      FX.segs.push(x,m.y+.25,z,.033+height*.018,x+.12*a,m.y+height+.45,z+.12*a,.017,.4,2.6,3.0,a);
    }
  } else if(h.kind==='ranger' && h.volleyMarks) {
    const flight=Math.min(1,p*2.4);
    if(flight>=1)return;
    for(let i=0;i<h.volleyMarks.length;i++) {
      const m=h.volleyMarks[i], u=Math.min(1,flight*1.3), tail=Math.max(0,u-.22);
      const loft=4*(1.45+i*.2);
      FX.segs.push(lerp(h.x,m.x,tail),lerp(h.y+1.65,m.y,tail)+loft*tail*(1-tail),lerp(h.z,m.z,tail),.025,
        lerp(h.x,m.x,u),lerp(h.y+1.65,m.y,u)+loft*u*(1-u),lerp(h.z,m.z,u),.065,1.75,3.24,.68,.92);
    }
  }
}

function drawHero() {
  const h=G.hero;
  if (!h || h.dead) return;
  const ink=HERO_CLASSES[h.kind].color, vanguard=h.kind==='vanguard';
  const duelist=h.kind==='duelist';
  h.weapon=vanguard?KIT.heroSword:duelist?KIT.duelBlade:h.kind==='mage'?KIT.heroStaff:null;
  h.offhand=duelist?KIT.duelBlade:null;
  h.shield=vanguard?KIT.heroShield:null;
  h.staff=h.kind==='mage'; h.bow=h.kind==='ranger';
  h.cast=h.staff && h.atk>=0?Math.sin(h.atk*PI):0;
  h.draw=h.bow && h.atk>=0?Math.max(0,1-Math.abs(.46-h.atk)*2.2):0;
  const kit=KIT.heroes[h.kind], pose=heroBattlePose(h);
  rigHuman(kit,SPEC.foot,h,pose);
  const flare=Math.sin((1-(h.ultAnim||0))*PI), sway=Math.sin(G.t*3.4+h.ph*.4);
  kit.mantle.put(xf(_M[18],_M[2],0,.386,-.035,.035+.48*h.mv+flare*.39, .04*sway, .046*sway),h.flash);
  drawHeroSpell(h);
  const ring=2.05+.06*Math.sin(G.t*3);
  FX.add.push(h.x,h.y+.032,h.z,ring,ring,0,0,ink[0],ink[1],ink[2],.52,4,0,.27,1);
  if(h.walking && h.intent!=='pursue') {
    const y=heroWalkHeight(G.B,h.goal.x,h.goal.z);
    FX.add.push(h.goal.x,y+.055,h.goal.z,1.18,1.18,0,0,ink[0],ink[1],ink[2],.76,4,0,.14,1);
  }
  G.hbars.push({x:h.x,y:h.y+1.48*h.scale*pose.scale+pose.lift+.18,z:h.z,f:h.hp/h.maxHp,boss:false,man:true,hero:true});
}
