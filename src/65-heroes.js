// Heroes share the combat clock and the monster damage pipeline. Keeping them
// outside G.men lets barracks replace their own footmen independently.
const HERO_CLASSES = {
  vanguard: { hp: 260, damage: 30, range: 1.45, period: 1.08, speed: 4.3, roam: 5.2, energy: 11, ultimate: 'Aegis Break', melee: true, color: [2.4,.57,.22] },
  mage: { hp: 104, damage: 36, range: 6.1, period: 1.82, speed: 4.15, roam: 3.4, energy: 17, ultimate: 'Starfall', color: [.28,1.85,2.6] },
  ranger: { hp: 136, damage: 22, range: 7.4, period: .94, speed: 4.9, roam: 4, energy: 9, ultimate: 'Gale Volley', color: [.52,2.04,.79] },
  duelist: { hp: 158, damage: 16, finisher: 36, range: 1.32, period: .64, speed: 5.25, roam: 6, energy: 7, ultimate: 'Crimson Waltz', melee: true, color: [2.9,.32,1.14] }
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
    respawn:0,respawnAt:0,route:[],walking:false,ph:0,mv:0,flash:0,intent:'hold',
    scanIn:0,rejoinIn:0,readyTime:0,guardTime:0,ultAnim:0,ultTarget:null,dance:null,
    flinch:0,atk:-1,cd:.25,target:null,landed:false,foes:0,combo:0,comboTime:0,swing:0});
}
function selectHero(kind) {
  if (kind!=='none' && !Object.hasOwn(HERO_CLASSES,kind)) return false;
  if (G.hero) for (const m of G.mons) if (m.foe===G.hero) m.foe=null;
  G.hero=null;
  if (kind!=='none') {
    const hero=G.hero={kind, maxHp:HERO_CLASSES[kind].hp, rad:.35, scale:1.37, deaths:0, charge:0};
    heroHome(hero);
    const bridge=pathNear(G.B,G.B.cross.x,G.B.cross.z,G.B.L/2,G.B.n);
    // Some bridges sit behind the entire first tower line. Cap the first
    // post at the forward approach so even a well-defended road sees action.
    const firstPost=Math.min(bridge.s+1.5,G.B.cave.s+(HERO_CLASSES[kind].melee?7.2:9.2));
    hero.goal={x:hero.x,z:hero.z};
    const posts=[0,1.2,-1.2,2.5,-2.5,4].map(offset=>
      pathAt(G.B,clamp(firstPost+offset,G.B.cave.s+2.8,G.B.L-2.25),{}));
    // Archers and casters start clear of the marching column when there
    // is a reachable shoulder. Keep the paved route for the long journey.
    const hasFlank=!HERO_CLASSES[kind].melee && posts.some(post=>{
      for (const side of [2.35,-2.35,1.75,-1.75]) {
        const x=post.x-post.tz*side, z=post.z+post.tx*side;
        if (!heroClearSegment(G.B,post.x,post.z,x,z)) continue;
        if (!setHeroPost(hero,post.x,post.z)) return false;
        hero.goal={x,z}; hero.route.push(hero.goal); return true;
      }
      return false;
    });
    if (!hasFlank) posts.some(post=>setHeroPost(hero,post.x,post.z));
  }
  return true;
}
function setHeroPost(h,x,z) {
  const route=heroRoute(G.B,h,x,z);
  if (!route) return false;
  h.route=route; h.goal={x,z}; h.walking=true; h.intent='command'; h.target=null; h.atk=-1;
  h.combo=0; h.comboTime=0; h.scanIn=0; h.rejoinIn=0; h.dance=null;
  for (const m of G.mons) if (m.foe===h) m.foe=null;
  return true;
}
function commandHero(x,z) {
  const h=G.hero;
  return !!h && !h.dead && G.phase==='play' && !heroControlsPaused() && setHeroPost(h,x,z);
}
function heroControlsPaused() {
  return G.paused || UI.guide || UI.intro || (typeof document!=='undefined' && document.hidden);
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
  if (!h || h.dead || G.phase!=='play' || G.match.state!=='combat' || amount<=0 || heroControlsPaused()) return;
  if (h.guardTime>0) amount*=.5;
  h.charge=Math.min(100,h.charge+Math.min(7,Math.min(h.hp,amount)*.22));
  h.hp=Math.max(0,h.hp-amount); h.flash=1; h.flinch=.7;
  if (h.hp>0) return;
  h.dead=true; h.deaths++; h.respawn=10; h.respawnAt=G.match.elapsed+10;
  h.route=[]; h.walking=false; h.target=null; h.atk=-1; h.combo=0; h.comboTime=0;
  h.ultAnim=0; h.guardTime=0; h.dance=null;
  for (const m of G.mons) if (m.foe===h) m.foe=null;
  fxDust(h.x,h.y+.2,h.z,6,.8); sfx('footmanDie',h.x,h.z,.8);
}
function heroFoeEligible(h,m) {
  if (!m || m.dead || m.hp<=0 || (!m.vis && !m.fly) || m.dying) return false;
  return !(m.fly && h.kind!=='ranger' || m.eth && h.kind!=='mage');
}
function heroCanHit(h,m) {
  if (!heroFoeEligible(h,m)) return false;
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
  h.charge=Math.min(100,h.charge+def.energy);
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
function moveHero(h,dt) {
  let budget=HERO_CLASSES[h.kind].speed*dt, moved=0;
  while (h.route.length && budget>0) {
    const p=h.route[0], dx=p.x-h.x, dz=p.z-h.z, distance=Math.hypot(dx,dz);
    if (distance<.001) {h.route.shift(); continue;}
    const step=Math.min(budget,distance);
    const nextX=h.x+dx*step/distance, nextZ=h.z+dz*step/distance;
    const height=heroWalkHeight(G.B,nextX,nextZ);
    if (!Number.isFinite(height) || Math.abs(height-h.y)>.09+step*.85) {
      h.route=[]; break;
    }
    h.yaw=angDamp(h.yaw,Math.atan2(dx,dz),15,dt);
    h.x=nextX; h.z=nextZ; h.y=height; moved+=step; budget-=step;
    if (step>=distance) h.route.shift();
  }
  h.walking=h.route.length>0; h.ph+=moved*5; h.mv=damp(h.mv,moved>0?1:0,14,dt);
  if (!h.walking) h.intent='hold';
}

function atAttackPosition(h,m) {
  if (!heroCanHit(h,m)) return false;
  if (!HERO_CLASSES[h.kind].melee || m.def.slip || m.def.ghost) return true;
  const contact=m.rad+h.rad+(h.kind==='vanguard'?.43:.16);
  return dist2(h.x,h.z,m.x,m.z)<=contact*contact;
}

function pursuitRoute(h,m) {
  const def=HERO_CLASSES[h.kind], dx=h.x-m.x, dz=h.z-m.z, distance=Math.hypot(dx,dz)||1;
  // Aim for melee contact or a firing position on the near side. Try side
  // approaches when the direct position is water, a parapet or a tower pad.
  const stand=def.melee ? Math.max(.24,m.rad+h.rad-.03) : Math.min(distance,def.range*.8);
  for (const angle of [0,.7,-.7,1.45,-1.45,Math.PI]) {
    let x=m.x+stand*(dx*Math.cos(angle)-dz*Math.sin(angle))/distance;
    let z=m.z+stand*(dx*Math.sin(angle)+dz*Math.cos(angle))/distance;
    const offset=Math.hypot(x-h.goal.x,z-h.goal.z);
    if (offset>def.roam) {
      x=h.goal.x+(x-h.goal.x)*def.roam/offset;
      z=h.goal.z+(z-h.goal.z)*def.roam/offset;
    }
    const y=heroWalkHeight(G.B,x,z);
    if (!Number.isFinite(y) || dist2(x,z,m.x,m.z)>(def.range+m.rad)**2 ||
        (h.kind!=='ranger' && Math.abs(y-m.y)>(def.melee?1.25:4.5))) continue;
    const route=heroRoute(G.B,h,x,z);
    if (route && route.every(p=>dist2(p.x,p.z,h.goal.x,h.goal.z)<=(def.roam+.04)**2)) return route;
  }
  return null;
}

function returnHeroToPost(h) {
  if (h.intent==='return' || dist2(h.x,h.z,h.goal.x,h.goal.z)<.02**2) return;
  const route=heroRoute(G.B,h,h.goal.x,h.goal.z);
  if (route) { h.route=route; h.intent='return'; h.walking=true; }
}

function chooseHeroTarget(h) {
  const def=HERO_CLASSES[h.kind];
  const candidates=G.mons.filter(m=>heroFoeEligible(h,m) &&
    dist2(h.goal.x,h.goal.z,m.x,m.z)<=(def.roam+def.range+m.rad)**2);
  const distance=m=>dist2(h.x,h.z,m.x,m.z);
  candidates.sort((a,b)=>distance(a)-distance(b));
  for (const m of candidates) {
    if (!heroCanHit(h,m)) continue;
    // Keep striking from the edge of the weapon's reach if the enemy is on
    // the far side of an obstacle, even when no closer contact is walkable.
    h.target=m;
    if (atAttackPosition(h,m)) { h.route=[]; h.intent='hold'; }
    else {
      const route=pursuitRoute(h,m);
      h.route=route||[]; h.intent=route?'pursue':'hold';
    }
    return;
  }
  for (const m of candidates.slice(0,4)) {
    const route=pursuitRoute(h,m);
    if (route) { h.target=m; h.route=route; h.intent='pursue'; return; }
  }
  h.target=null;
  if (h.intent==='pursue') { h.route=[]; h.intent='hold'; }
  returnHeroToPost(h);
}

function isHeroUltimateReady() {
  const h=G.hero;
  return !!h && !h.dead && h.charge>=100 && G.phase==='play' &&
    G.match?.state==='combat' && !heroControlsPaused();
}

function ultimateTargets(h) {
  const radius={vanguard:3.2,mage:7.3,ranger:9,duelist:2.9}[h.kind];
  const distance=m=>dist2(h.x,h.z,m.x,m.z);
  const inRange=G.mons.filter(m=>heroFoeEligible(h,m) && distance(m)<=(radius+m.rad)**2 &&
    (h.kind==='ranger' || Math.abs(h.y-m.y)<(h.kind==='mage'?5:1.8)));
  if (!inRange.length) return [];
  inRange.sort((a,b)=>distance(a)-distance(b));
  if (h.kind==='mage') {
    const ground=G.mons.filter(m=>heroFoeEligible(h,m));
    const nearby=(a,b)=>Math.abs(a.y-b.y)<2 && dist2(a.x,a.z,b.x,b.z)<=2.8**2;
    let center=inRange[0], best=0;
    for (const m of inRange) {
      let count=0;
      for (const other of ground) if (nearby(m,other)) count++;
      if (count>best) { center=m; best=count; }
    }
    return [center,...ground.filter(m=>m!==center && nearby(center,m))
      .sort((a,b)=>dist2(center.x,center.z,a.x,a.z)-dist2(center.x,center.z,b.x,b.z)).slice(0,5)];
  }
  if (h.kind==='duelist') return [inRange.find(m=>m.def.boss)||inRange[0]];
  if (h.kind==='ranger') {
    inRange.sort((a,b)=>(b.prog||0)-(a.prog||0));
    return inRange.slice(0,5);
  }
  return inRange.slice(0,6);
}

function danceCut(h) {
  const dance=h.dance, m=ultimateTargets(h)[0];
  if (!m) { h.dance=null; return; }
  h.ultTarget={x:m.x,y:m.y,z:m.z};
  h.yaw=Math.atan2(m.x-h.x,m.z-h.z);
  const cut=dance.cut++;
  if (cut===2) h.dance=null;
  else dance.next=.22;
  heroDuelCutFX(h,m,cut);
  hitMonster(m,cut===2?56:34,'sword',0,0,null);
}

function castHeroUltimate(auto=false) {
  if (!isHeroUltimateReady()) return false;
  const h=G.hero, targets=ultimateTargets(h);
  if (!targets.length) return false;
  const first=targets[0];
  if (auto && h.readyTime<3.5 && targets.length<3 && h.hp>h.maxHp*.45 &&
      !targets.some(m=>m.def.boss || m.prog>.85) &&
      !(h.kind==='duelist' && first.hp>=110)) return false;
  h.charge=0; h.readyTime=0; h.ultAnim=1; h.ultTarget={x:first.x,y:first.y,z:first.z};
  h.yaw=Math.atan2(first.x-h.x,first.z-h.z);
  h.atk=-1; h.cd=Math.max(.48,h.cd);
  sfx('ult-'+h.kind,h.x,h.z,1);
  heroUltimateFX(h,targets);
  if (h.kind==='duelist') {
    h.dance={cut:0,next:0}; danceCut(h);
  } else {
    if (h.kind==='vanguard') h.guardTime=3;
    for (const m of targets) {
      if (h.dead || G.phase!=='play' || G.match.state!=='combat') break;
      if (!heroFoeEligible(h,m)) continue;
      if (h.kind==='vanguard') {
        slowMonster(m,.5,1.8);
        hitMonster(m,50,'blast',0,0,null);
      } else if (h.kind==='mage') hitMonster(m,m===first?100:72,'magic',0,0,null);
      else hitMonster(m,52,'arrow',0,0,null);
    }
  }
  return true;
}

function updateHero(dt) {
  const h=G.hero;
  if (!h || G.phase!=='play' || heroControlsPaused() || dt<=0) return;
  if (h.dead) {
    h.respawn=Math.max(0,h.respawnAt-G.match.elapsed);
    if (h.respawn<=1e-8) {
      heroHome(h); h.rejoinIn=.55;
      fxTimed(4,h.x,h.y+.07,h.z,2.8,2.8,.6,1.7,2.5,.9,.55,{ground:true});
    }
    return;
  }
  if (h.rejoinIn>0) {
    h.rejoinIn=Math.max(0,h.rejoinIn-dt);
    if (h.rejoinIn===0) setHeroPost(h,h.goal.x,h.goal.z);
    else return;
  }
  const def=HERO_CLASSES[h.kind], combat=G.match.state==='combat';
  h.readyTime=combat && h.charge>=100 ? h.readyTime+dt : 0;
  h.flash=Math.max(0,h.flash-dt*6); h.flinch=Math.max(0,h.flinch-dt*5);
  h.ultAnim=Math.max(0,h.ultAnim-dt/.9); h.guardTime=Math.max(0,h.guardTime-dt);
  h.cd=Math.max(0,h.cd-dt); h.scanIn=Math.max(0,h.scanIn-dt);
  h.comboTime=Math.max(0,h.comboTime-dt);
  if (h.comboTime<1e-8) h.combo=0;
  if (h.dance && combat) {
    h.dance.next-=dt;
    if (h.dance.next<=1e-8) danceCut(h);
    return;
  }
  if (!combat) {
    if (h.intent==='pursue') { h.route=[]; h.intent='hold'; }
    if (h.intent==='hold') returnHeroToPost(h);
    h.target=null; h.atk=-1; h.combo=0; h.comboTime=0; h.dance=null; h.guardTime=0;
    moveHero(h,dt);
    return;
  }
  if (h.intent!=='command') {
    if (h.intent==='pursue' && atAttackPosition(h,h.target)) {
      h.route=[]; h.intent='hold';
    }
    // Path planning is independent of the 60 Hz movement and strike loop.
    if (h.scanIn<=0 && h.atk<0) {
      h.scanIn=.42;
      if (h.intent!=='hold' || !atAttackPosition(h,h.target)) chooseHeroTarget(h);
      if (UI.manual===false && isHeroUltimateReady()) castHeroUltimate(true);
      if (G.phase!=='play' || G.match.state!=='combat' || h.dead || h.dance) return;
    }
  }
  moveHero(h,dt);
  engageHero(h);
  if (h.walking) return;
  if (!heroCanHit(h,h.target)) {
    h.target=null; h.atk=-1;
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
