const I18N = (() => {
  let lang = 'zh';
  try { const saved = localStorage.getItem('cinderwatch.lang'); if (saved === 'en' || saved === 'zh') lang = saved; } catch (e) {}
  const zh = {
    'AI commander':'AI 指揮官','You command':'由你指揮','Tap for the AI':'點此交給 AI','Tap a pad to play':'點空地接手','Click here for the AI':'點此交給 AI','Click a pad to take over':'點空地接手指揮',
    'The fire has died':'火焰已熄滅','Boss defeated':'首領已擊敗','A new pass awaits':'前往下一戰場','The pass holds':'成功守住關隘','The beacon is out':'烽火已熄滅',
    'Resume (P)':'繼續 (P)','Pause (P)':'暫停 (P)','Speed (Tab)':'速度 (Tab)','Sound is off (M)':'音效已關 (M)','Sound is on (M)':'音效已開 (M)','Sound':'音效','Tap for sound':'點擊開啟音效','Click for sound':'點擊開啟音效','HD quality (Q)':'高清畫質 (Q)','Classic quality (Q)':'標準畫質 (Q)','Full screen':'全螢幕','Zoom in (+)':'放大 (+)','Zoom out (-)':'縮小 (-)','Follow the fight':'跟隨戰況','Paused':'暫停',
    'Tap a pad to build':'點選空地建塔','Drag to look around':'拖曳移動畫面','Pinch or double-tap to zoom':'雙指或連點縮放','Click a pad to build':'點選空地建塔','1-4 pick a tower':'1-4 選擇塔種','Space calls the next wave':'空白鍵提前出兵','Wheel zooms, drag moves the view':'滾輪縮放，拖曳移動',
    'Choose a tower':'選擇防禦塔','Tap one to see what it does,':'點選查看能力，','then tap it again to build.':'再次點選即可建造。','Hover or press 1 to 4':'滑鼠移至塔種或按 1 至 4','to see what each does.':'查看各塔能力。','Tap again to build':'再次點選建造','Not enough gold yet':'金幣不足','Build here':'在此建塔','Max level':'已達最高等級',
    'Archer tower':'弓箭塔','Bombard':'火炮塔','Storm spire':'雷電塔','Guard post':'守衛營','Fast flaming arrows.':'快速射出火箭。','Can hit flyers.':'可攻擊飛行敵人。','Slow shells that burst.':'發射緩慢的爆裂炮彈。','Ground targets only.':'僅攻擊地面敵人。','Chain lightning that slows.':'連鎖閃電使敵人緩速。','Footmen who block':'步兵可攔截','and duel on the road.':'並在道路上迎戰。',
    'Ashen Pass':'灰燼山道','Frostfall':'霜雪之境','Mirefen':'泥沼濕地','Emberscar':'熔岩裂谷','Duskmesa':'暮色沙漠',
    'The commander plays':'指揮官自動作戰','until you take over.':'直到你接手。','The commander plays until you take over.':'指揮官自動作戰，直到你接手。',
    'Skeleton':'骷髏兵','Giant rat':'巨鼠','Slime':'史萊姆','Slimelet':'小史萊姆','Skeleton knight':'骷髏騎士','Bat':'蝙蝠','Ghoul':'食屍鬼','Cave spider':'洞穴蜘蛛','Scarab':'聖甲蟲','Dire wolf':'恐狼','Sapper':'爆破兵','Wraith':'幽魂','Bog toad':'沼澤蟾蜍','Wisp':'鬼火','War drummer':'戰鼓兵','Gargoyle':'石像鬼','Necromancer':'死靈法師','Mummy':'木乃伊','Troll':'巨魔','Golem':'石巨人','Brood mother':'蜘蛛母體','Bone Giant':'骸骨巨人','Ogre':'食人魔','Frost Jotun':'寒霜巨人','Brood Queen':'蜘蛛女王','Magma Colossus':'熔岩巨像','The Buried King':'埋葬之王',
    'Fast and frail. Comes in packs.':'速度快但脆弱，成群出現。','Splits in two when it dies.':'死亡時分裂成兩隻。','Its armor turns most arrows.':'護甲可抵擋大部分箭矢。','Flies over the road. Only archers and spires reach it.':'飛越道路，只有弓箭塔和雷電塔能攻擊。','Runs faster the more it is hurt.':'受傷越重，跑得越快。','Slips past your footmen.':'能繞過守衛步兵。','Fast, and it bites hard.':'速度快，攻擊力強。','Its powder keg blows up friend and foe.':'火藥桶爆炸時敵我皆傷。','Arrows and swords miss while it fades.':'隱形時可避開箭矢和刀劍。','Covers ground in long hops.':'以大幅跳躍前進。','A fast flyer. Easy to kill, hard to catch.':'飛行迅速，脆弱但難以擊中。','Speeds up everything near it.':'加快附近敵人的速度。','A flyer that shrugs off arrows.':'能抵抗箭矢的飛行敵人。','Raises skeletons as it walks.':'行進時召喚骷髏兵。','Bursts into scarabs when it falls.':'死亡時分裂出聖甲蟲。','Heals unless you keep hitting it.':'若沒有持續受擊就會恢復生命。','Shrugs off arrows and is hard to slow.':'抵抗箭矢且不易被緩速。','Bursts into spiders when it falls.':'死亡時分裂出蜘蛛。','Slow and enormous. Hit it with everything.':'行動緩慢而巨大，集中火力攻擊。','Smashes footmen aside.':'可擊退守衛步兵。','Its stomp freezes nearby towers.':'踩踏會凍結附近防禦塔。','Keeps hatching spiders.':'持續孵化蜘蛛。','Speeds up when it is nearly dead.':'生命垂危時速度加快。','Summons mummies to walk with him.':'召喚木乃伊同行。'
  };
  function tr(value) {
    const s = String(value); if (lang !== 'zh') return s;
    if (Object.prototype.hasOwnProperty.call(zh, s)) return zh[s];
    let m;
    if ((m = /^Wave (\d+)(?: · (.+))?$/.exec(s))) return '第 ' + m[1] + ' 波' + (m[2] ? ' · ' + tr(m[2]) : '');
    if ((m = /^Next wave in (\d+)$/.exec(s))) return m[1] + ' 秒後下一波';
    if ((m = /^(?:Tap to call|Call now) · \+(\d+)$/.exec(s))) return '提前出兵 · +' + m[1];
    if ((m = /^(\d+) on the road$/.exec(s))) return '路上還有 ' + m[1] + ' 敵人';
    if ((m = /^(Boss|New): (.+)$/.exec(s))) return (m[1] === 'Boss' ? '首領：' : '新敵人：') + tr(m[2]);
    if ((m = /^(Upgrade|Confirm|Sell) \+?(\d+)$/.exec(s))) return ({Upgrade:'升級 ',Confirm:'確認 +',Sell:'出售 +'})[m[1]] + m[2];
    if ((m = /^(\d+) footmen · (\d+) health$/.exec(s))) return '步兵 ' + m[1] + ' · 生命 ' + m[2];
    if ((m = /^Range ([\d.]+) · Damage (\d+)$/.exec(s))) return '射程 ' + m[1] + ' · 傷害 ' + m[2];
    if ((m = /^Next: (\d+) footmen · (\d+) health$/.exec(s))) return '下級：步兵 ' + m[1] + ' · 生命 ' + m[2];
    if ((m = /^Next: range ([\d.]+) · damage (\d+)$/.exec(s))) return '下級：射程 ' + m[1] + ' · 傷害 ' + m[2];
    if ((m = /^(\d+) kills$/.exec(s))) return '擊殺 ' + m[1];
    if ((m = /^Best run: wave (\d+)$/.exec(s))) return '最佳紀錄：第 ' + m[1] + ' 波';
    if ((m = /^(.+): click a pad$/.exec(s))) return tr(m[1]) + '：點選空地';
    if (s.includes(' · ')) return s.split(' · ').map(tr).join(' · ');
    return s;
  }
  return { tr, get lang() { return lang; }, toggle() { lang = lang === 'zh' ? 'en' : 'zh'; document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en'; try { localStorage.setItem('cinderwatch.lang', lang); } catch (e) {} } };
})();
