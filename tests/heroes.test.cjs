const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
let THREE;
test.before(async () => {
  const source = fs.readFileSync(path.join(root, 'vendor', 'three.module.min.js'));
  THREE = await import('data:text/javascript;base64,' + source.toString('base64'));
});

function game() {
  const hits = [], shots = [], sounds = [], cuts = [];
  const G = { match: { state:'combat', elapsed:0 }, phase:'play', mons:[], men:[], towers:[], hbars:[], t:0 };
  const UI = {manual:true}, document={hidden:false};
  const world = vm.createContext({
    THREE,G,UI,document, _ap:{}, R: {scene:new THREE.Scene()}, FX: {add:{push(){}}, segs:{push(){}}, shake:0}, CAM:{yaw:.3,elev:.6}, COMBAT_AMBER:[2,1,.4],
    fxBolt(){}, fxDust(){}, fxTimed(){}, fxSparks(){}, sfx(name){sounds.push(name);},
    hitMonster(m,dmg,kind) { if (m.hp<=0) return; hits.push({m,dmg,kind}); m.hp-=dmg; },
    shootArrow(x,y,z,m,dmg,tower) { shots.push({m,dmg,tower}); }
  });
  for(const file of ['00-util','10-gfx','29-biome','30-layout','31-terrain','32-props','33-flora','50-rig','51-bestiary','65-heroes','66-hero-art']) {
    const name=path.join(root,'src',file+'.js');
    vm.runInContext(fs.readFileSync(name,'utf8'),world,{filename:name});
  }
  const gameAPI=vm.runInContext(`for (const key of ['world','water','dark','caster','fall','inst']) MAT[key]=new THREE.MeshBasicMaterial();
    ({selectHero,commandHero,commandHeroScreen,updateHero,damageHero,drawHero,initHeroArt,initKits,beginParts,endParts,heroWalkHeight,heroRoute,heroGrid,buildBoard,pathAt,disposeBoard,castHeroUltimate,isHeroUltimateReady})`,world);
  const n=101, lane=Float32Array.from({length:n},(_,i)=>i*.3-15);
  G.B={L:30,n,px:lane,pz:new Float32Array(n),py:new Float32Array(n),
    tx:new Float32Array(n).fill(1),tz:new Float32Array(n),pads:[],ponds:[],
    dRoadAt:(x,z)=>Math.abs(z),heightAt:()=>0,topAt:()=>0,dStrAt:()=>100,
    cave:{x:-15,z:0,s:0},cross:{x:0,z:0},kx:0,mirrored:false};
  return {...gameAPI,G,UI,document,hits,shots,sounds,cuts,R:world.R,scene:world.R.scene,
    deployHero:gameAPI.selectHero,
    selectHero(kind) {
      // Existing short-range fixtures place both sides at the gate.
      const ok=gameAPI.selectHero(kind);
      if (G.hero) gameAPI.commandHero(G.hero.x,G.hero.z);
      return ok;
    },
    observeUltimate(){
      world.heroUltimateFX=()=>{};
      world.heroDuelCutFX=(hero,m,index)=>cuts.push({m,index});
      world.slowMonster=(m,fraction,duration)=>{m.slowF=fraction;m.slowT=duration;};
    },
    useEnemyStrikes(){
      const name=path.join(root,'src','61-monsters.js');
      vm.runInContext(fs.readFileSync(name,'utf8'),world,{filename:name});
      return vm.runInContext('strike',world);
    },
    tick(n=1){for(let i=0;i<n;i++){if(!G.paused && !UI.guide && G.phase==='play') G.match.elapsed+=1/60; gameAPI.updateHero(1/60);}},
    enemy(dx,dz,extra={}) {
      const h=G.hero;
      const m={x:h.x+dx,y:h.y,z:h.z+dz,vis:true,dead:false,rad:.25,hp:90,hitH:.6,def:{},...extra};
      G.mons.push(m); return m;
    }
  };
}

test('gate deployment, stationary guard, replacement orders and exact ten-second revival during prep', () => {
  const g=game();
  g.selectHero('vanguard');
  const h=g.G.hero, gate={x:h.x,z:h.z};
  assert.equal(h.hp,260);
  assert.ok(g.commandHero(h.x-3,h.z));
  g.tick(10);
  assert.ok(h.x<gate.x && h.x>gate.x-3);
  assert.ok(g.commandHero(gate.x-1,gate.z));
  g.tick(120);
  assert.ok(Math.abs(h.x-(gate.x-1))<.001);
  const raider=g.enemy(.5,0);
  g.tick(48);
  assert.equal(raider.foe,h);
  assert.equal(g.hits.length,1);
  assert.equal(g.hits[0].kind,'sword');
  g.damageHero(1000);
  assert.equal(raider.foe,null);
  assert.equal(h.dead,true);
  assert.equal(g.commandHero(0,0),false);
  g.G.match.state='prep';
  g.G.paused=true;g.tick(180);g.G.paused=false;
  g.UI.guide=true;g.tick(180);g.UI.guide=false;
  assert.equal(h.respawn,10);
  g.tick(599);
  assert.equal(h.dead,true);
  g.tick();
  assert.equal(h.dead,false);
  assert.equal(h.hp,h.maxHp);
  assert.ok(Math.abs(h.x-gate.x)<.001);
  assert.equal(h.walking,false);
  g.selectHero('none');
  assert.equal(g.G.hero,null);
});

test('ranged classes respect their targets, splash ownership and terminal state', () => {
  const g=game();
  g.selectHero('mage');
  const a=g.enemy(-3,0), b=g.enemy(-3,.9), far=g.enemy(-3,2.1), air=g.enemy(-3,.5,{fly:true,y:2});
  g.tick(57);
  assert.deepEqual(g.hits.map(v=>v.m),[a,b]);
  assert.ok(b.hp>a.hp && far.hp===90 && air.hp===90);
  g.G.mons=[];
  g.selectHero('ranger');
  const flyer=g.enemy(-3,0,{fly:true,y:3});
  g.tick(56);
  assert.equal(g.shots.length,1);
  assert.equal(g.shots[0].m,flyer);
  assert.equal(g.shots[0].tower,null);
  g.G.phase='clear';g.tick(240);
  assert.equal(g.shots.length,1);
});

test('actual enemy melee and boss swings damage the hero exactly once and release it on death', () => {
  const g=game(), strike=g.useEnemyStrikes();
  g.selectHero('vanguard');
  const h=g.G.hero, melee=g.enemy(.45,0);
  g.tick();
  assert.equal(melee.foe,h);
  strike(melee,h,20,false);
  assert.equal(h.hp,h.maxHp-20);
  const boss=g.enemy(.45,0,{def:{boss:true}});
  strike(boss,h,42,false);
  assert.equal(h.hp,h.maxHp-62);
  strike(boss,h,200,false);
  assert.equal(h.dead,true);
  assert.equal(h.deaths,1);
  assert.equal(melee.foe,null);
});

test('duelist alternates grounded strikes, blocks one and lands a real third-hit finisher', () => {
  const g=game();g.useEnemyStrikes();
  g.selectHero('duelist');
  const hero=g.G.hero;
  assert.equal(hero.maxHp,158);
  const first=g.enemy(.45,0,{maxHp:500,hp:500,s:20,ks:0,kl:0,mass:2,flinch:0});
  const second=g.enemy(.6,0), flyer=g.enemy(.1,0,{fly:true});
  let last=first.hp;
  const strikes=[];
  for (let i=0;i<180;i++) {
    g.tick();
    if (first.hp!==last) {
      strikes.push([hero.swing,last-first.hp]);
      last=first.hp;
    }
  }
  assert.deepEqual(strikes.slice(0,4),[[0,16],[1,16],[2,36],[0,16]]);
  assert.equal(first.foe,hero);
  assert.notEqual(second.foe,hero);
  assert.equal(second.hp,90);
  assert.equal(flyer.hp,90);
  assert.ok(Number.isFinite(first.ks) && first.ks>0, 'real melee damage applies knockback');
  assert.ok(g.commandHero(hero.x-1,hero.z));
  assert.equal(hero.combo,0);
  assert.equal(first.foe,null);
});

test('duelist chain expires after two active seconds without a contact', () => {
  const g=game();g.selectHero('duelist');const hero=g.G.hero;
  const foe=g.enemy(.45,0);
  for (let i=0;i<60 && !g.hits.length;i++) g.tick();
  assert.equal(hero.combo,1);
  foe.dead=true;
  g.tick(119);
  assert.equal(hero.combo,1);
  g.tick();
  assert.equal(hero.combo,0);
});

test('a new hero marches to the forward post, pursues nearby enemies, and returns after a fight or revival', () => {
  const g=game(); g.G.match.state='prep'; g.deployHero('vanguard');
  const h=g.G.hero, gate=h.x, initial=h.goal.x;
  assert.ok(gate-initial>7);
  g.tick(420); assert.ok(Math.abs(h.x-initial)<.01);
  const anchor={x:h.x,z:h.z};
  g.G.match.state='combat';
  const enemy=g.enemy(-3.8,0,{hp:110}), ignored=g.enemy(-9,0);
  let maxDistance=0;
  for(let i=0;i<340;i++) {
    g.tick(); maxDistance=Math.max(maxDistance,Math.hypot(h.x-anchor.x,h.z-anchor.z));
  }
  assert.ok(maxDistance>2 && maxDistance<=5.24);
  assert.ok(enemy.hp<=0); assert.equal(ignored.hp,90);
  g.tick(140); assert.ok(Math.abs(h.x-anchor.x)<.02);
  const second=g.enemy(-4.4,0,{hp:600});
  g.tick(25);
  assert.equal(g.commandHero(anchor.x+2,anchor.z),true);
  for (let i=0;i<120 && h.intent==='command';i++) {
    const previous=h.x;
    g.tick();
    assert.ok(h.x>=previous,'the nearby enemy cannot interrupt a player-issued move');
  }
  assert.ok(Math.abs(h.x-(anchor.x+2))<.08,'a new player destination takes priority over pursuit');
  second.dead=true;
  g.damageHero(1000); g.G.match.state='prep'; g.tick(600);
  assert.equal(h.dead,false); assert.equal(h.x,gate);
  assert.equal(h.goal.x,anchor.x+2);
  g.tick(360); assert.ok(Math.abs(h.x-(anchor.x+2))<.02);
});

test('real combat builds charge; casts require an active game, a full meter and eligible targets', () => {
  const g=game();g.selectHero('vanguard');g.observeUltimate();
  const h=g.G.hero, m=g.enemy(-.5,0,{hp:2000});
  assert.equal(h.charge,0);
  assert.equal(g.castHeroUltimate(),false);
  g.tick(690); assert.equal(h.charge,100); assert.equal(g.isHeroUltimateReady(),true);
  m.dead=true;g.enemy(0,0,{fly:true});
  assert.equal(g.castHeroUltimate(),false); assert.equal(h.charge,100);
  m.dead=false;
  for (const [obj,key,val] of [[g.G,'paused',true],[g.UI,'guide',true],[g.UI,'intro',true],
    [g.document,'hidden',true],[g.G.match,'state','prep'],[g.G,'phase','clear'],[h,'dead',true]]) {
    const before=obj[key]; obj[key]=val;
    assert.equal(g.castHeroUltimate(),false); assert.equal(h.charge,100);
    obj[key]=before;
  }
  const hp=m.hp;
  assert.equal(g.castHeroUltimate(),true);assert.equal(h.charge,0);assert.equal(m.hp,hp-50);assert.equal(m.slowF,.5);
  assert.equal(g.castHeroUltimate(),false);
  assert.equal(g.sounds.filter(name=>name==='ult-vanguard').length,1);
  const life=h.hp;g.damageHero(40);assert.equal(h.hp,life-20);assert.ok(h.charge>0);
});

test('four class finishers have distinct targeting, caps and timing', () => {
  const mage=game();mage.selectHero('mage');mage.observeUltimate();
  const isolated=mage.enemy(-1,0);
  const cluster=Array.from({length:8},(_,i)=>mage.enemy(-5,(i-3)*.17,{hp:300}));
  const spirit=mage.enemy(-5,.4,{fly:true});
  mage.G.hero.charge=100;
  assert.equal(mage.castHeroUltimate(),true);
  assert.equal(mage.hits.length,6); assert.ok(mage.hits.every(hit=>cluster.includes(hit.m)));
  assert.equal(mage.hits[0].dmg,100);assert.equal(mage.hits[5].dmg,72);
  assert.equal(isolated.hp,90);assert.equal(spirit.hp,90);
  const ranger=game();ranger.selectHero('ranger');ranger.observeUltimate();
  const flock=Array.from({length:7},(_,i)=>ranger.enemy(-6,0,{fly:i%2===0,prog:i/10}));
  ranger.G.hero.charge=100;assert.equal(ranger.castHeroUltimate(),true);
  assert.deepEqual(ranger.hits.map(hit=>hit.m),flock.slice(2).reverse());
  const duel=game();duel.selectHero('duelist');duel.observeUltimate();
  const mob=duel.enemy(-.8,0,{hp:300}), boss=duel.enemy(-1,0,{hp:300,def:{boss:true}});
  duel.G.hero.charge=100;
  assert.equal(duel.castHeroUltimate(),true);assert.deepEqual(duel.hits.map(hit=>hit.dmg),[34]);
  assert.equal(duel.hits[0].m,boss);
  duel.UI.guide=true;duel.tick(60);duel.UI.guide=false;
  assert.equal(duel.hits.length,1);
  boss.dead=true;duel.tick(30);
  assert.deepEqual(duel.hits.map(hit=>hit.dmg),[34,34,56]);assert.equal(duel.hits[2].m,mob);
  assert.deepEqual(duel.cuts.map(c=>c.index),[0,1,2]);assert.equal(duel.G.hero.charge,0);
});

test('AI saves its charge for a group; a stage ending mid-dance stops the remaining hits', () => {
  const g=game();g.selectHero('mage');g.observeUltimate();
  g.G.hero.charge=100;g.UI.manual=false;g.tick(90);
  assert.equal(g.G.hero.charge,100);
  g.enemy(-4,0);g.tick(25);
  assert.equal(g.G.hero.charge,100);
  g.enemy(-3.5,0);g.enemy(-4.2,0);g.tick(50);
  assert.equal(g.sounds.filter(e=>e==='ult-mage').length,1);
  const duel=game();duel.selectHero('duelist');duel.observeUltimate();
  duel.G.hero.charge=100;duel.enemy(-1,0);
  duel.castHeroUltimate();duel.G.match.state='prep';duel.tick(60);
  assert.equal(duel.cuts.length,1);assert.equal(duel.G.hero.dance,null);
});

test('four distinct hero kits emit finite world geometry, equipped weapons and an individual health bar', () => {
  const g=game();g.initKits();g.initHeroArt();
  const heads=new Set();
  for (const kind of ['vanguard','mage','ranger','duelist']) {
    g.selectHero(kind);g.beginParts();g.G.hbars=[];g.drawHero();g.endParts();
    assert.equal(g.G.hbars[0].hero,true);
    const visible=g.scene.children.filter(m=>m.visible && m.count);
    assert.ok(visible.length>0);
    for(const mesh of visible){
      assert.ok(mesh.instanceMatrix.array.slice(0,mesh.count*16).every(Number.isFinite));
      assert.ok(mesh.geometry.getAttribute('position').array.every(Number.isFinite));
    }
    const own=visible.filter(m=>m.instanceMatrix.count===1);
    assert.ok(own.length>=2);
    heads.add(own[0].geometry.uuid);
    const h=g.G.hero, idle=Array.from(own[0].instanceMatrix.array);
    h.ultTarget={x:h.x+1,y:h.y,z:h.z}; h.ultAnim=.78;
    h.guardTime=kind==='vanguard'?1:0;
    if (kind==='ranger') h.volleyMarks=[h.ultTarget];
    g.beginParts();g.drawHero();g.endParts();
    assert.notDeepEqual(Array.from(own[0].instanceMatrix.array),idle,kind+' has an animated cast');
    for(const mesh of own) assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
    h.ultAnim=0;g.beginParts();g.drawHero();g.endParts();
    assert.equal(h.volleyMarks,null);
    if (kind==='duelist') {
      assert.equal(g.G.hero.offhand,g.G.hero.weapon);
      const blades=g.G.hero.weapon.mesh;
      assert.equal(blades.count,2);
      const pose=[];
      for (const swing of [0,1,2]) {
        g.G.hero.swing=swing; g.G.hero.atk=.47;g.beginParts();g.drawHero();g.endParts();
        const both=Array.from(blades.instanceMatrix.array);
        assert.notDeepEqual(both.slice(0,16),both.slice(16));
        pose.push(both);
      }
      assert.notDeepEqual(pose[0],pose[1]);assert.notDeepEqual(pose[1],pose[2]);
    }
  }
  assert.equal(heads.size,4);
});

test('generated road and bridge carry heroes on normal and mirrored boards, blocked clicks keep the current order', () => {
  const g=game();
  for (const index of [0,1]) {
    const B=g.G.B=g.buildBoard(4,index); g.selectHero('ranger');
    const entrance=g.pathAt(B,B.cave.s+3.1,{}), bridge=g.pathAt(B,B.ci0*.3,{});
    B.group.updateMatrixWorld(true);
    const camera=g.R.cam=new THREE.OrthographicCamera(-18,18,18,-18,.1,90);
    camera.position.set(0,45,0); camera.up.set(0,0,-1); camera.lookAt(0,0,0); camera.updateMatrixWorld(true);
    g.R.dw=720;g.R.dh=720;
    const screen=(x,z)=>{const p=new THREE.Vector3(x,0,z).project(camera);return [(p.x+1)*360,(1-p.y)*360];};
    assert.ok(g.commandHeroScreen(...screen(bridge.x,bridge.z)), 'bridge deck accepts a real screen ray');
    const bank=B.pads[0];
    assert.equal(g.commandHeroScreen(...screen(bank.x,bank.z)), false);
    g.tick(1800);
    assert.ok(Math.hypot(g.G.hero.x-bridge.x,g.G.hero.z-bridge.z)<.003);
    assert.ok(Math.abs(g.G.hero.y-bridge.y)<.08);
    assert.ok(g.commandHero(entrance.x,entrance.z));
    const goal=g.G.hero.goal, pad=B.pads[0];
    assert.equal(g.commandHero(pad.x,pad.z),false);
    assert.equal(g.commandHero(B.gate.x,B.gate.z),false);
    assert.equal(g.commandHero(19,19),false);
    const grid=g.heroGrid(B);
    let offRoad=null;
    for(let i=0;i<grid.edges.length && !offRoad;i++){
      const x=grid.xOf(i),z=grid.zOf(i);
      if(grid.edges[i] && B.dRoadAt(x,z)>2.2 && g.heroRoute(B,g.G.hero,x,z)) offRoad={x,z};
    }
    assert.ok(offRoad,'at least one actual clearing is connected to the bridge');
    const river=B.SP.find(([x,z])=>B.dRoadAt(x,z)>2.5 && Math.abs(x)<16 && Math.abs(z)<16);
    assert.ok(river);
    assert.equal(g.commandHero(...river),false);
    assert.equal(g.G.hero.goal,goal);
    g.tick(2400);
    assert.ok(Math.hypot(g.G.hero.x-entrance.x,g.G.hero.z-entrance.z)<.003);
    assert.ok(g.commandHero(offRoad.x,offRoad.z));
    g.tick(3600);
    assert.ok(Math.hypot(g.G.hero.x-offRoad.x,g.G.hero.z-offRoad.z)<.003);
    g.G.mons=[];
    g.deployHero('duelist');assert.ok(g.commandHero(bridge.x,bridge.z));
    g.tick(1800);
    const runner=g.pathAt(B,B.ci0*.3+3.4,{});
    const foe=g.enemy(0,0,{x:runner.x,y:runner.y+.02,z:runner.z,hp:48});
    let away=0;
    for(let t=0;t<420;t++) {
      g.tick();
      const hero=g.G.hero;
      assert.ok(Number.isFinite(g.heroWalkHeight(B,hero.x,hero.z)));
      away=Math.max(away,Math.hypot(hero.x-bridge.x,hero.z-bridge.z));
    }
    assert.ok(away>1 && away<=6.04,'the duelist pursues along the generated road inside her post radius');
    assert.ok(foe.hp<=0);
    assert.ok(Math.hypot(g.G.hero.x-bridge.x,g.G.hero.z-bridge.z)<.03);
    g.disposeBoard(B);
  }
});
