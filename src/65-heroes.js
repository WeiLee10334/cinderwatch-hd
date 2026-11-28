// Heroes share the combat clock and the monster damage pipeline. Keeping them
// outside G.men lets barracks replace their own footmen independently.
const HERO_CLASSES = {
  vanguard: { hp: 260, damage: 30, range: 1.45, period: 1.08, speed: 4.3, melee: true, color: [2.4,.57,.22] },
  mage: { hp: 104, damage: 36, range: 6.1, period: 1.82, speed: 4.15, color: [.28,1.85,2.6] },
  ranger: { hp: 136, damage: 22, range: 7.4, period: .94, speed: 4.9, color: [.52,2.04,.79] },
  duelist: { hp: 158, damage: 16, finisher: 36, range: 1.32, period: .64, speed: 5.25, melee: true, color: [2.9,.32,1.14] }
};

function heroWalkHeight(B, x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || Math.max(Math.abs(x), Math.abs(z)) > BH - .65) return NaN;
  for (const p of B.pads) if (dist2(x,z,p.x,p.z) < 1.64**2) return NaN;
  if (B.dRoadAt(x,z) < ROAD_HALF - .2) {
    const road = pathNear(B,x,z,B.L / 2,B.n);
    if (road.s < B.cave.s + 2.15 || road.s > B.L - .8) return NaN;
    return pathAt(B,road.s,{}).y + .045;
  }
  const ground = B.heightAt(x,z);
  // dStrAt is generated in the board's original coordinates. heightAt,
  // topAt, dRoadAt and the pond positions already account for mirroring.
  const stream = B.mirrored ? B.dStrAt(z,x) : B.dStrAt(x,z);
  if (stream < 1.48 || B.topAt(x,z) > ground + .93) return NaN;
  if (B.SP && Math.hypot(x-B.SP[0][0],z-B.SP[0][1])<2.0) return NaN;
  if (Math.hypot(x-B.cross.x,z-B.cross.z) < 3.3 && B.dRoadAt(x,z) < 1.92) return NaN;
  for (const pond of B.ponds) if (Math.hypot(x-pond.x,z-pond.z) < pond.r * 1.2 + .28) return NaN;
  const gx = B.mirrored ? z : x, gz = B.mirrored ? x : z;
  if ((gz < -10.85 && Math.abs(gx-B.kx) < 5.55) || Math.hypot(x-B.cave.x,z-B.cave.z)<2.1) return NaN;
  const rise = Math.max(Math.abs(B.heightAt(x+.3,z)-B.heightAt(x-.3,z)),
    Math.abs(B.heightAt(x,z+.3)-B.heightAt(x,z-.3)));
  return rise <= .45 ? ground + .045 : NaN;
}

function heroClearSegment(B, ax, az, bx, bz) {
  const distance = Math.hypot(bx-ax,bz-az), count = Math.max(1, Math.ceil(distance/.055));
  let previous = heroWalkHeight(B,ax,az);
  if (!Number.isFinite(previous)) return false;
  for (let i=1;i<=count;i++) {
    const t=i/count, h=heroWalkHeight(B,lerp(ax,bx,t),lerp(az,bz,t));
    if (!Number.isFinite(h) || Math.abs(h-previous) > .09 + distance/count*.85) return false;
    previous=h;
  }
  return true;
}

const HERO_STEP = .6;
function heroGrid(B) {
  if (B.heroGrid) return B.heroGrid;
  const extent = Math.floor((BH - .65)/HERO_STEP), width = extent*2+1;
  const xOf = id => (id%width - extent)*HERO_STEP;
  const zOf = id => (Math.floor(id/width) - extent)*HERO_STEP;
  const heights = new Float32Array(width*width), edges = new Uint8Array(heights.length);
  for (let i=0;i<heights.length;i++) heights[i]=heroWalkHeight(B,xOf(i),zOf(i));
  for (let i=0;i<heights.length;i++) {
    if (!Number.isFinite(heights[i])) continue;
    for (const [delta, flag, reverse] of [[1,1,2],[width,4,8]]) {
      const other=i+delta;
      if (delta===1 && other%width===0 || !Number.isFinite(heights[other])) continue;
      if (heroClearSegment(B,xOf(i),zOf(i),xOf(other),zOf(other))) {
        edges[i]|=flag; edges[other]|=reverse;
      }
    }
  }
  function endpoint(x,z) {
    let nearest=-1, best=Infinity;
    const j=Math.round(z/HERO_STEP)+extent, k=Math.round(x/HERO_STEP)+extent;
    for (let iz=Math.max(0,j-1);iz<=Math.min(width-1,j+1);iz++)
      for (let ix=Math.max(0,k-1);ix<=Math.min(width-1,k+1);ix++) {
        const id=iz*width+ix, d=dist2(x,z,xOf(id),zOf(id));
        if (edges[id] && d<best && heroClearSegment(B,x,z,xOf(id),zOf(id))) {nearest=id;best=d;}
      }
    return nearest;
  }
  return B.heroGrid={width,edges,xOf,zOf,endpoint};
}

function heroRoute(B,hero,x,z) {
  if (!Number.isFinite(heroWalkHeight(B,x,z))) return null;
  if (heroClearSegment(B,hero.x,hero.z,x,z)) return [{x,z}];
  // Road-to-road orders follow the paved route, including the centre of
  // the actual bridge. This also avoids false shortcuts along its parapet.
  if (B.dRoadAt(hero.x,hero.z)<ROAD_HALF-.2 && B.dRoadAt(x,z)<ROAD_HALF-.2) {
    const first=pathNear(B,hero.x,hero.z,B.L/2,B.n);
    const last=pathNear(B,x,z,B.L/2,B.n);
    const points=[], direction=Math.sign(last.i-first.i) || 1;
    for(let i=first.i;;i+=direction) {
      points.push({x:B.px[i],z:B.pz[i]});
      if(i===last.i) break;
    }
    points.push({x,z});
    if(points.every((p,i)=>{const previous=i?points[i-1]:hero;
      return heroClearSegment(B,previous.x,previous.z,p.x,p.z);})) return points;
  }
  const grid=heroGrid(B), start=grid.endpoint(hero.x,hero.z), end=grid.endpoint(x,z);
  if (start<0 || end<0) return null;
  const previous=new Int32Array(grid.edges.length).fill(-1), queue=new Int32Array(grid.edges.length);
  let read=0, write=1; previous[start]=start; queue[0]=start;
  const deltas=[1,-1,grid.width,-grid.width];
  while (read<write && previous[end]<0) {
    const here=queue[read++];
    for (let k=0;k<4;k++) {
      if (!(grid.edges[here] & (1<<k))) continue;
      const neighbor=here+deltas[k];
      if (previous[neighbor]>=0) continue;
      previous[neighbor]=here; queue[write++]=neighbor;
    }
  }
  if (previous[end]<0) return null;
  const route=[{x,z}];
  for (let id=end;;id=previous[id]) {
    route.push({x:grid.xOf(id),z:grid.zOf(id)});
    if (id===start) break;
  }
  // Only collapse waypoints after checking the full swept line, including
  // the final sub-grid click, so smoothing cannot cut a bridge corner.
  route.reverse();
  const smooth=[]; let anchor=hero, i=0;
  while(i<route.length) {
    let j=i;
    while(j+1<route.length && heroClearSegment(B,anchor.x,anchor.z,route[j+1].x,route[j+1].z)) j++;
    anchor=route[j]; smooth.push(anchor); i=j+1;
  }
  return smooth;
}

function heroHome(h) {
  const p=pathAt(G.B,G.B.L-2.25,{});
  Object.assign(h,{x:p.x,y:p.y+.045,z:p.z,yaw:Math.atan2(-p.tx,-p.tz),hp:h.maxHp,dead:false,
    respawn:0,respawnAt:0,route:[],goal:{x:p.x,z:p.z},walking:false,ph:0,mv:0,flash:0,
    flinch:0,atk:-1,cd:.25,target:null,landed:false,foes:0,combo:0,comboTime:0,swing:0});
}
function selectHero(kind) {
  if (kind!=='none' && !Object.hasOwn(HERO_CLASSES,kind)) return false;
  if (G.hero) for (const m of G.mons) if (m.foe===G.hero) m.foe=null;
  G.hero=null;
  if (kind!=='none') {
    const hero=G.hero={kind, maxHp:HERO_CLASSES[kind].hp, rad:.35, scale:1.37, deaths:0};
    heroHome(hero);
  }
  return true;
}
function commandHero(x,z) {
  const h=G.hero;
  if (!h || h.dead || G.phase!=='play' || UI.guide || UI.intro || G.paused) return false;
  const route=heroRoute(G.B,h,x,z);
  if (!route) return false;
  h.route=route; h.goal={x,z}; h.walking=true; h.target=null; h.atk=-1;
  h.combo=0; h.comboTime=0;
  for (const m of G.mons) if (m.foe===h) m.foe=null;
  return true;
}
function commandHeroScreen(px,py) {
  if (!G.hero || px<0 || py<0 || px>R.dw || py>R.dh) return false;
  const B=G.B, ray=new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(px/R.dw*2-1,1-py/R.dh*2),R.cam);
  if (!B.heroPickMeshes) B.heroPickMeshes=B.pieces.map(p=>p.mesh);
  // Test the geometry that the player can actually see. A rooftop, canopy
  // or water surface must consume its own click instead of exposing land behind it.
  const towers=G.towers.filter(t=>t.alive).map(t=>t.group);
  const hits=ray.intersectObjects(B.heroPickMeshes.concat(towers),true);
  const hit=hits.find(h=>h.object.visible && h.object.material.visible);
  if (!hit || hit.object.material===MAT.water) return false;
  for (let o=hit.object;o;o=o.parent) if (towers.includes(o)) return false;
  const p=hit.point, walk=heroWalkHeight(B,p.x,p.z);
  if (!Number.isFinite(walk) || Math.abs(p.y-walk)>.38) return false;
  return commandHero(p.x,p.z);
}

function damageHero(amount) {
  const h=G.hero;
  if (!h || h.dead || G.phase!=='play' || G.match.state!=='combat' || amount<=0) return;
  h.hp=Math.max(0,h.hp-amount); h.flash=1; h.flinch=.7;
  if (h.hp>0) return;
  h.dead=true; h.deaths++; h.respawn=10; h.respawnAt=G.match.elapsed+10;
  h.route=[]; h.walking=false; h.target=null; h.atk=-1; h.combo=0; h.comboTime=0;
  for (const m of G.mons) if (m.foe===h) m.foe=null;
  fxDust(h.x,h.y+.2,h.z,6,.8); sfx('footmanDie',h.x,h.z,.8);
}
function heroCanHit(h,m) {
  if (!m || m.dead || m.hp<=0 || (!m.vis && !m.fly) || m.dying) return false;
  if (m.fly && h.kind!=='ranger' || m.eth && h.kind!=='mage') return false;
  const range=HERO_CLASSES[h.kind].range+m.rad;
  return dist2(h.x,h.z,m.x,m.z)<=range*range &&
    (h.kind==='ranger' || Math.abs(h.y-m.y)<(HERO_CLASSES[h.kind].melee?1.25:4.5));
}
function engageHero(h) {
  let blocked=0; h.foes=0;
  for (const m of G.mons) {
    const reach=m.rad+h.rad+(h.kind==='vanguard'?.46:.18);
    const can=!h.walking && !m.dead && m.vis && !m.fly && !m.dying && !m.def.slip && !m.def.ghost &&
      m.hp>0 && Math.abs(m.y-h.y)<.93 && dist2(h.x,h.z,m.x,m.z)<reach*reach;
    if (m.foe===h && !can) m.foe=null;
    if (!can || m.foe && m.foe!==h) continue;
    if (blocked++<(h.kind==='vanguard'?3:1)) m.foe=h;
    else if (m.foe===h) m.foe=null;
  }
}
function heroStrike(h,m) {
  const def=HERO_CLASSES[h.kind], dx=m.x-h.x, dz=m.z-h.z, len=Math.hypot(dx,dz)||1;
  if (h.kind==='ranger') {
    shootArrow(h.x,h.y+1.35,h.z,m,def.damage,null); sfx('bow',h.x,h.z,.7);
  } else if (h.kind==='vanguard') {
    fxTimed(7,(m.x+h.x)/2,h.y+.95,(m.z+h.z)/2,2.25,2.25,2,.99,.53,.95,.24,{ rot:.5 });
    sfx('slash',h.x,h.z,.8); hitMonster(m,def.damage,'sword',dx/len,dz/len,null);
  } else if (h.kind==='duelist') {
    const heavy=h.swing===2, size=heavy?2.55:1.66;
    const mx=(m.x+h.x)/2, mz=(m.z+h.z)/2, angle=h.swing===1?-.8:.8;
    fxTimed(7,mx,h.y+1.02,mz,size,size,2.9,.65,1.23,.97,.21,{rot:angle});
    if (heavy) fxTimed(7,mx,h.y+.97,mz,size,size,2.7,1.62,.76,.95,.27,{rot:-angle});
    h.combo=(h.swing+1)%3; h.comboTime=2;
    sfx(heavy?'clash':'slash',mx,mz,heavy?.92:.67);
    hitMonster(m,heavy?def.finisher:def.damage,'sword',dx/len,dz/len,null);
  } else {
    fxBolt([h.x,h.y+1.75,h.z],[m.x,m.y+m.hitH,m.z],.21,[.3,1.7,2.6],.11);
    fxTimed(4,m.x,m.y+.1,m.z,3.25,3.25,.4,1.8,2.7,.86,.35,{ground:true});
    sfx('zap',h.x,h.z,.75);
    for (const foe of G.mons.slice()) {
      if (G.match.state!=='combat') break;
      if (foe.dead || foe.hp<=0 || !foe.vis || foe.fly || Math.abs(foe.y-m.y)>1.5 || dist2(foe.x,foe.z,m.x,m.z)>1.65**2) continue;
      hitMonster(foe,foe===m?def.damage:def.damage*.7,'magic',0,0,null);
    }
  }
}
function updateHero(dt) {
  const h=G.hero;
  if (!h || G.phase!=='play' || UI.guide || UI.intro || G.paused) return;
  if (h.dead) {
    h.respawn=Math.max(0,h.respawnAt-G.match.elapsed);
    if (h.respawn<=1e-8) { heroHome(h); fxTimed(4,h.x,h.y+.07,h.z,2.8,2.8,.6,1.7,2.5,.9,.55,{ground:true}); }
    return;
  }
  const def=HERO_CLASSES[h.kind];
  h.flash=Math.max(0,h.flash-dt*6); h.flinch=Math.max(0,h.flinch-dt*5);
  h.cd=Math.max(0,h.cd-dt);
  h.comboTime=Math.max(0,h.comboTime-dt);
  if (h.comboTime<1e-8) h.combo=0;
  let budget=def.speed*dt, moved=0;
  while (h.route.length && budget>0) {
    const p=h.route[0], dx=p.x-h.x, dz=p.z-h.z, distance=Math.hypot(dx,dz);
    if (distance<.001) {h.route.shift(); continue;}
    const step=Math.min(budget,distance);
    const nextX=h.x+dx*step/distance, nextZ=h.z+dz*step/distance;
    const height=heroWalkHeight(G.B,nextX,nextZ);
    if (!Number.isFinite(height) || Math.abs(height-h.y)>.09+step*.85) {
      h.route=[]; h.goal={x:h.x,z:h.z}; break;
    }
    h.yaw=angDamp(h.yaw,Math.atan2(dx,dz),15,dt);
    h.x=nextX; h.z=nextZ; h.y=height; moved+=step; budget-=step;
    if (step>=distance) h.route.shift();
  }
  h.walking=h.route.length>0; h.ph+=moved*5; h.mv=damp(h.mv,moved>0?1:0,14,dt);
  if (G.match.state!=='combat') { h.target=null;h.atk=-1;h.combo=0;h.comboTime=0;return; }
  engageHero(h);
  if (h.walking) return;
  if (!heroCanHit(h,h.target)) {
    h.target=null; h.atk=-1;
    let best=Infinity;
    for (const m of G.mons) if (heroCanHit(h,m)) {
      const d=dist2(h.x,h.z,m.x,m.z); if (d<best) {best=d;h.target=m;}
    }
  }
  if (!h.target) return;
  h.yaw=angDamp(h.yaw,Math.atan2(h.target.x-h.x,h.target.z-h.z),14,dt);
  if (h.atk<0 && h.cd<=0) {h.atk=0;h.cd=def.period;h.landed=false;h.swing=h.combo;}
  if (h.atk>=0) {
    h.atk+=dt/(h.kind==='mage'?.75:.56);
    if (!h.landed && h.atk>=.48) {h.landed=true;heroStrike(h,h.target);}
    if (h.atk>=1) h.atk=-1;
  }
}

function initHeroArt() {
  const red=C(0xb3333d), blue=C(0x253e79), green=C(0x245f48), ruby=C(0xa82560), trim=C(0xe2bc75);
  const steel=C(0x445c78), hair=C(0x904c32), silver=C(0xb1b2b6), leather=COL.leather;
  const darkHair=C(0x39343b), teal=C(0x64dacb), wine=C(0x531935), gold=C(0xe3ad60);
  const cloth={l:L_CLOTH,n:10}, metal={l:L_METAL,rough:.38,n:10};
  KIT.heroes={};
  function cape(S,color,long) {
    // Open at the front: the coloured lining shows alongside the breastplate.
    const rings=[[.425,.226,.111,-.006],[.23,.211,.128,-.027],[-.08,.204,.15,-.072],
      [long?-.48:-.33,.242,.179,-.109]];
    const verts=rings.map(([y,w,d,z],row) => Array.from({length:11},(_,i)=>{
      const a=PI*i/10, wave=Math.sin(i*2.45)*row*.008;
      return [Math.cos(a)*(w+wave),y+(row===3?Math.cos(i*1.4)*.043:0),z-Math.sin(a)*(d+wave)];
    }));
    for(let i=0;i<3;i++) for(let j=0;j<10;j++){
      const a=verts[i][j], b=verts[i][j+1], c=verts[i+1][j+1], d=verts[i+1][j];
      S.quad(a,b,c,d,color,L_CLOTH,.8); S.quad(d,c,b,a,mulC(color,.72),L_CLOTH,.86);
    }
  }
  function face(S,kind,color) {
    const skin=kind==='mage'?C(0xb78469):COL.skin, knight=kind==='vanguard';
    const male=knight || kind==='mage', jaw=male?.104:.078;
    sculptForm(S,[[0,.008,.026,jaw*.7,.061],[0,.064,.029,jaw,.086],
      [0,.143,.012,.111,.097],[0,.21,-.012,.093,.087]],skin,{n:10});
    for(const side of [-1,1]) {
      S.sph(.014,side*.046,.135,.101,COL.black,{sc:[1.35,.47,.37],w:6,h:4});
      if(male) sculptForm(S,[[side*.029,.147,.104,.007],[side*.075,.153,.088,.009]],darkHair,{n:5});
      if(kind==='ranger') {
        sculptForm(S,[[side*.079,.111,-.002,.03],[side*.14,.148,-.014,.03,.016],
          [side*.197,.203,-.062,.002]],skin,{n:6});
        S.sph(.013,side*.14,.133,-.008,gold,{sc:[.6,1.3,.65],w:6,h:4,l:L_METAL});
      }
    }
    S.add(gDome(10,4),{s:[.119,.101,.12],p:[0,.159,-.018],
      c:kind==='ranger'?hair:kind==='duelist'?C(0x41263d):darkHair,smooth:true});
    if(knight) {
      sculptForm(S,[[0,.179,-.023,.124,.11],[0,.203,-.029,.119,.107]],trim,metal);
      for (const side of [-1,1]) sculptForm(S,[[side*.091,.114,-.008,.024],
        [side*.095,.17,-.018,.026],[side*.075,.202,-.037,.026]],darkHair,{n:7});
    } else if(kind==='mage') {
      // Exposed temples, moustache and close-cut beard keep his face clear of the high collar.
      for (const side of [-1,1]) {
        sculptForm(S,[[side*.102,.118,-.006,.016],[side*.106,.161,-.015,.023],
          [side*.09,.194,-.054,.024]],silver,{n:7});
        sculptForm(S,[[side*.009,.076,.11,.008],[side*.031,.074,.114,.01],
          [side*.054,.067,.1,.005]],darkHair,{n:6});
      }
      sculptForm(S,[[0,.012,.06,.046,.035],[0,.026,.069,.063,.034],
        [0,.045,.078,.052,.027]],darkHair,{n:8});
    } else if(kind==='ranger') {
      S.add(gDome(12,5),{s:[.145,.145,.149],p:[0,.159,-.054],c:green,l:L_CLOTH,smooth:true});
      for(const side of [-1,1]) sculptForm(S,[[side*.095,.238,-.054,.039],[side*.12,.163,-.037,.036],
        [side*.095,.052,-.055,.039]],green,cloth);
      sculptForm(S,[[.081,.172,.043,.028],[.102,.079,.047,.039],[.096,-.014,.052,.03],
        [.075,-.092,.055,.012]],hair,{n:7});
    } else {
      const locks=C(0x493044);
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
    kit.head=new PartBatch(S=>face(S,kind,color),1,{rad:.16});
    kit.torso=new PartBatch(S=>{
      const knight=kind==='vanguard', duelist=kind==='duelist';
      sculptForm(S,[[0,-.064,0,knight?.165:.136,.106],[0,.112,0,knight?.158:.119,.101],
        [0,.267,.011,knight?.204:.161,.129],[0,.37,-.002,knight?.243:.182,.13],
        [0,.431,-.012,.11,.093]],knight?steel:color,knight || duelist?metal:cloth);
      if (!duelist) cape(S,color,kind!=='ranger');
      if(knight){
        for(const side of [-1,1]) {
          sculptForm(S,[[side*.231,.349,.003,.117,.131],[side*.239,.396,-.013,.124,.144],
            [side*.221,.449,-.022,.092,.103],[side*.195,.478,-.025,.044,.075]],steel,metal);
          sculptForm(S,[[side*.233,.355,.005,.118,.136],[side*.237,.373,-.004,.127,.141]],trim,metal);
        }
        sculptForm(S,[[0,.181,.124,.009],[0,.302,.151,.041],[0,.4,.117,.014]],trim,metal);
      } else if(kind==='mage'){
        sculptForm(S,[[0,-.386,0,.212,.165],[0,-.24,0,.188,.144],[0,.038,0,.143,.112]],blue,cloth);
        sculptForm(S,[[0,.334,-.012,.169,.129],[0,.403,-.031,.188,.13],
          [0,.492,-.06,.139,.106]],blue,cloth);
        sculptForm(S,[[0,.008,.012,.148,.111],[0,.055,.009,.147,.115]],teal,cloth);
        for (const side of [-1,1]) sculptForm(S,[[side*.031,.144,.114,.009],
          [side*.062,.28,.143,.014],[side*.127,.399,.075,.017]],teal,{n:5,emis:.14});
      } else if(kind==='ranger') {
        sculptForm(S,[[.099,.016,.073,.03],[-.018,.21,.139,.035],[-.155,.373,.069,.034]],leather,{n:7});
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
    KIT.heroes[kind]=kit;
  }
  KIT.duelBlade=new PartBatch(S=>{
    sculptForm(S,[[0,-.108,0,.022],[0,.091,0,.025]],wine,{n:7});
    sculptForm(S,[[-.105,.081,-.001,.009],[-.06,.117,0,.025],[.032,.106,0,.023],
      [.079,.138,0,.007]],gold,metal);
    sculptForm(S,[[0,.112,0,.037,.012],[-.019,.22,0,.055,.013],
      [-.052,.38,-.002,.048,.011],[-.1,.517,-.006,.028,.008],[-.151,.589,-.008,.002,.002]],
      C(0xc6b9ca),{n:4,l:L_METAL,rough:.28});
    S.add(gOct(),{s:[.033,.053,.021],p:[0,.108,.017],c:C(0xe93467),rough:.28,emis:.18});
  },2,{rad:.08});
  KIT.heroStaff=new PartBatch(S=>{
    sculptForm(S,[[0,-.49,0,.023],[0,.24,0,.027],[-.013,.72,.006,.035],[0,.864,0,.048]],leather,{n:8,l:L_WOOD});
    for(const sd of [-1,1]) sculptForm(S,[[sd*.018,.77,0,.029],[sd*.106,.885,0,.032],
      [sd*.092,1.009,.003,.019],[sd*.057,1.063,0,.003]],trim,metal);
    S.add(gOct(),{s:[.083,.163,.07],p:[0,.996,0],r:[0,.35,0],c:teal,rough:.22,emis:.7});
  },1,{rad:.11});
}

function drawHero() {
  const h=G.hero;
  if (!h || h.dead) return;
  const ink=HERO_CLASSES[h.kind].color, vanguard=h.kind==='vanguard';
  const duelist=h.kind==='duelist';
  h.weapon=vanguard?KIT.item.blade:duelist?KIT.duelBlade:h.kind==='mage'?KIT.heroStaff:null;
  h.offhand=duelist?KIT.duelBlade:null;
  h.shield=vanguard?KIT.item.shieldH:null; h.shieldTint=vanguard?[1.32,.82,.68]:null;
  h.staff=h.kind==='mage'; h.bow=h.kind==='ranger';
  h.cast=h.staff && h.atk>=0?Math.sin(h.atk*PI):0;
  h.draw=h.bow && h.atk>=0?Math.max(0,1-Math.abs(.46-h.atk)*2.2):0;
  h.wScale=vanguard?1.25:1;
  rigHuman(KIT.heroes[h.kind],SPEC.foot,h);
  const ring=1.73+.06*Math.sin(G.t*3);
  FX.add.push(h.x,h.y+.032,h.z,ring,ring,0,0,ink[0],ink[1],ink[2],.81,4,0,.19,1);
  if(h.walking) {
    const y=heroWalkHeight(G.B,h.goal.x,h.goal.z);
    FX.add.push(h.goal.x,y+.055,h.goal.z,1.18,1.18,0,0,ink[0],ink[1],ink[2],.76,4,0,.14,1);
  }
  G.hbars.push({x:h.x,y:h.y+2.34,z:h.z,f:h.hp/h.maxHp,boss:false,man:true,hero:true});
}
