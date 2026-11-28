const I18N = (() => {
  let lang = 'zh';
  try { const saved = localStorage.getItem('cinderwatch.lang'); if (saved === 'en' || saved === 'zh') lang = saved; } catch (e) {}
  const zh = {
    'Victory':'勝利', 'Defeat':'戰敗', 'Fortify the pass':'整備防線', 'Prepare':'整備', 'Mid boss':'中型首領', 'Final boss':'最終首領', 'Drum guard':'戰鼓護衛',
    'Defend the beacon':'守住烽火', '3 stages · up to 90s each':'共三個階段，每階段限時 90 秒',
    'Choose a pad and build a tower. Hold the beacon in stage one, then beat each boss before time runs out.':'點選空地建塔。第一階段守住烽火，後兩階段在限時內擊敗首領。', 'Take command':'親自防守', 'Watch AI':'觀看 AI',
    'Wood':'木', 'Fire':'火', 'Earth':'土', 'Metal':'金', 'Water':'水',
    'Wood: poison':'木：中毒', 'Fire: burn':'火：灼燒', 'Earth: slow':'土：緩速', 'Metal: bonus damage':'金：增加傷害', 'Water: slow':'水：緩速',
    'Wood > Fire: Burn':'木 > 火：燃蔓', 'Fire > Earth: Ash':'火 > 土：灰燼', 'Earth > Metal: Shatter':'土 > 金：碎甲', 'Metal > Water: Chain':'金 > 水：導流', 'Water > Wood: Bind':'水 > 木：纏繞',
    'Field guide':'戰場指南', 'Field guide (H)':'戰場指南 (H)', 'Close guide':'關閉指南',
    'Tap a tower to change its rune for free.':'點選防禦塔，可免費更換符文。', 'Wood: poison · Fire: burn':'木：中毒 · 火：灼燒', 'Earth: slow · Metal: bonus damage':'土：緩速 · 金：增加傷害',
    'Water: slow · enemy colors show elements':'水：緩速 · 敵人色標代表屬性', 'Reaction order:':'相生連攜順序：',
    'Hit the same enemy in order for a reaction:':'同一敵人依序受擊，可觸發相生連攜：', 'Counters deal 15% more damage:':'相剋時傷害增加 15%：',
    'Hit the same enemy in order within 3s:':'3 秒內依序命中同一敵人即可連攜：',
    'Stage 1: hold for 90s or clear all waves early.':'第一階段守住烽火 90 秒，提前消滅整支部隊也能過關。', 'Stages 2-3: defeat the boss after its vanguard.':'第二、三階段：首領在前鋒部隊之後登場，須在限時內擊敗。',
    'When the boss falls, its escorts retreat.':'首領倒下後，護衛會撤退。', 'Use the 15s breaks to build or upgrade.':'利用兩次 15 秒的整備時間建塔或升級。',
    'Drummers within 4.5 units cut direct boss damage by 25%.':'戰鼓兵在首領 4.5 格內時，首領受到的直接傷害減少 25%。', 'Use splash on the drummer or a counter rune on the boss.':'用範圍攻擊清掉戰鼓兵，或用相剋符文穿透護衛。',
    'Support targeting picks drummers, then necromancers.':'防禦塔瞄準支援兵時，會優先攻擊戰鼓兵，其次是死靈法師。', 'Target: front':'瞄準：前鋒', 'Target: support':'瞄準：支援兵',
    'H opens the field guide':'按 H 開啟戰場指南',
    'Burning Vines':'燃蔓', 'Ash Field':'灰燼', 'Shatter Armor':'碎甲', 'Conduction':'導流', 'Overgrowth':'滋長',
    'The beacon fell':'烽火已熄', 'A boss escaped':'首領突破防線', 'Time up: the boss survived':'時間到，首領仍然存活',
    'Wood > Fire > Earth > Metal > Water > Wood':'木 > 火 > 土 > 金 > 水 > 木', 'Counters deal 15% more damage.':'相剋時傷害增加 15%。',
    'Wood > Earth > Water > Fire > Metal > Wood':'木 > 土 > 水 > 火 > 金 > 木', 'Bosses resist slowing effects.':'首領受到的緩速效果較弱。',
    'Play again':'再玩一次',
    'AI commander':'AI 指揮官','You command':'由你指揮','Tap for the AI':'點此交給 AI','Tap a pad to play':'點空地接手','Click here for the AI':'點此交給 AI','Click a pad to take over':'點空地接手指揮',
    'The fire has died':'火焰已熄滅','Boss defeated':'首領已擊敗','A new pass awaits':'前往下一戰場','The pass holds':'成功守住關隘','The beacon is out':'烽火已熄滅',
    'Resume (P)':'繼續 (P)','Pause (P)':'暫停 (P)','Speed (Tab)':'速度 (Tab)','Sound is off (M)':'音效已關 (M)','Sound is on (M)':'音效已開 (M)','Sound':'音效','Tap for sound':'點擊開啟音效','Click for sound':'點擊開啟音效','HD quality (Q)':'高清畫質 (Q)','Classic quality (Q)':'標準畫質 (Q)','Full screen':'全螢幕','Zoom in (+)':'放大 (+)','Zoom out (-)':'縮小 (-)','Follow the fight':'跟隨戰況','Paused':'暫停',
    'Tap a pad to build':'點選空地建塔','Drag to look around':'拖曳移動畫面','Pinch or double-tap to zoom':'雙指或連點縮放','Click a pad to build':'點選空地建塔','1-6 pick a tower':'按 1–6 選擇塔種','Space calls the next wave':'空白鍵提前出兵','Wheel zooms, drag moves the view':'滾輪縮放，拖曳移動',
    'Choose a tower':'選擇防禦塔','Tap one to see what it does,':'點選查看能力，','then tap it again to build.':'再次點選即可建造。','Hover to inspect a tower.':'移動滑鼠查看塔的能力。','Press 1-6 or click to build.':'點選或按 1–6 建塔。','Tap again to build':'再次點選建造','Not enough gold yet':'金幣不足','Build here':'在此建塔','Max level':'已達最高等級',
    'Briar Lodge':'荊棘塔','Briar':'荊棘','Prism Lance':'稜光塔','Prism':'稜光','Roots a patch of ground.':'荊棘會纏住範圍內的地面敵人。','Bosses break free sooner.':'首領能更快掙脫。','Pierces foes in a line.':'光束可貫穿直線上的敵人。','Archer tower':'弓箭塔','Bombard':'火炮塔','Storm spire':'雷電塔','Guard post':'守衛營','Fast flaming arrows.':'快速射出火箭。','Can hit flyers.':'可攻擊飛行敵人。','Slow shells that burst.':'發射緩慢的爆裂炮彈。','Ground targets only.':'僅攻擊地面敵人。','Chain lightning that slows.':'連鎖閃電使敵人緩速。','Footmen who block':'步兵可攔截','and duel on the road.':'並在道路上迎戰。',
    'Ashen Pass':'灰燼山道','Frostfall':'霜雪之境','Mirefen':'泥沼濕地','Emberscar':'熔岩裂谷','Duskmesa':'暮色沙漠',
    'The commander plays':'指揮官自動作戰','until you take over.':'直到你接手。','The commander plays until you take over.':'指揮官自動作戰，直到你接手。',
    'Skeleton':'骷髏兵','Giant rat':'巨鼠','Slime':'史萊姆','Slimelet':'小史萊姆','Skeleton knight':'骷髏騎士','Bat':'蝙蝠','Ghoul':'食屍鬼','Cave spider':'洞穴蜘蛛','Scarab':'聖甲蟲','Dire wolf':'恐狼','Sapper':'爆破兵','Wraith':'幽魂','Bog toad':'沼澤蟾蜍','Wisp':'鬼火','War drummer':'戰鼓兵','Gargoyle':'石像鬼','Necromancer':'死靈法師','Mummy':'木乃伊','Troll':'巨魔','Golem':'石巨人','Brood mother':'蜘蛛母體','Bone Giant':'骸骨巨人','Ogre':'食人魔','Frost Jotun':'寒霜巨人','Brood Queen':'蜘蛛女王','Magma Colossus':'熔岩巨像','The Buried King':'埋葬之王',
    'Fast and frail. Comes in packs.':'速度快但脆弱，成群出現。','Splits in two when it dies.':'死亡時分裂成兩隻。','Its armor turns most arrows.':'護甲可抵擋大部分箭矢。','Flies over the road. Archers, spires and prisms reach it.':'飛越道路。弓箭塔、雷電塔與稜光塔都能對空。','Runs faster the more it is hurt.':'受傷越重，跑得越快。','Slips past your footmen.':'能繞過守衛步兵。','Fast, and it bites hard.':'速度快，攻擊力強。','Its powder keg blows up friend and foe.':'火藥桶爆炸時敵我皆傷。','Arrows and swords miss while it fades.':'隱形時可避開箭矢和刀劍。','Covers ground in long hops.':'以大幅跳躍前進。','A fast flyer. Easy to kill, hard to catch.':'飛行迅速，脆弱但難以擊中。','Hastens troops and shields a nearby boss.':'讓附近小兵加速，並保護身旁的首領。','A flyer that shrugs off arrows.':'能抵抗箭矢的飛行敵人。','Raises skeletons as it walks.':'行進時召喚骷髏兵。','Bursts into scarabs when it falls.':'死亡時分裂出聖甲蟲。','Heals unless you keep hitting it.':'若沒有持續受擊就會恢復生命。','Shrugs off arrows and is hard to slow.':'抵抗箭矢且不易被緩速。','Bursts into spiders when it falls.':'死亡時分裂出蜘蛛。','Slow and enormous. Hit it with everything.':'行動緩慢而巨大，集中火力攻擊。','Smashes footmen aside.':'可擊退守衛步兵。','Its stomp freezes nearby towers.':'踩踏會凍結附近防禦塔。','Keeps hatching spiders.':'持續孵化蜘蛛。','Speeds up when it is nearly dead.':'生命垂危時速度加快。','Summons mummies to walk with him.':'召喚木乃伊同行。'
  };
  function tr(value) {
    const s = String(value); if (lang !== 'zh') return s;
    if (Object.prototype.hasOwnProperty.call(zh, s)) return zh[s];
    let m;
    if ((m = /^Wave (\d+)(?: · (.+))?$/.exec(s))) return '第 ' + m[1] + ' 波' + (m[2] ? ' · ' + tr(m[2]) : '');
    if ((m = /^Stage (\d+\/\d+)$/.exec(s))) return '階段 ' + m[1];
    if ((m = /^Stage (\d+)$/.exec(s))) return '第 ' + m[1] + ' 階段';
    if ((m = /^Build for stage (\d+)$/.exec(s))) return '為第 ' + m[1] + ' 階段布防';
    if ((m = /^(\d+) escorts?$/.exec(s))) return '護衛 ' + m[1];
    if ((m = /^(Mid boss|Final boss): (.+)$/.exec(s))) return (m[1] === 'Mid boss' ? '中型首領：' : '最終首領：') + tr(m[2]);
    if ((m = /^Damage dealt: (\d+)$/.exec(s))) return '累積傷害：' + m[1];
    if ((m = /^Enemies defeated: (\d+)$/.exec(s))) return '擊敗敵人：' + m[1];
    if ((m = /^Element reactions: (\d+)$/.exec(s))) return '五行連攜：' + m[1];
    if ((m = /^Reaction damage: (\d+)$/.exec(s))) return '元素加成傷害：' + m[1];
    if ((m = /^Next wave in (\d+)$/.exec(s))) return m[1] + ' 秒後下一波';
    if ((m = /^(?:Tap to call|Call now) · \+(\d+)$/.exec(s))) return '提前出兵 · +' + m[1];
    if ((m = /^(\d+) on the road$/.exec(s))) return '路上還有 ' + m[1] + ' 敵人';
    if ((m = /^(Boss|New): (.+)$/.exec(s))) return (m[1] === 'Boss' ? '首領：' : '新敵人：') + tr(m[2]);
    if ((m = /^(Upgrade|Confirm|Sell) \+?(\d+)$/.exec(s))) return ({Upgrade:'升級 ',Confirm:'確認 +',Sell:'出售 +'})[m[1]] + m[2];
    if ((m = /^(\d+) footmen · (\d+) health$/.exec(s))) return '步兵 ' + m[1] + ' · 生命 ' + m[2];
    if ((m = /^Range ([\d.]+) · Damage (\d+)$/.exec(s))) return '射程 ' + m[1] + ' · 傷害 ' + m[2];
    if ((m = /^Next: (\d+) footmen · (\d+) health$/.exec(s))) return '下級：步兵 ' + m[1] + ' · 生命 ' + m[2];
    if ((m = /^Next: range ([\d.]+) · damage (\d+)$/.exec(s))) return '下級：射程 ' + m[1] + ' · 傷害 ' + m[2];
    if ((m = /^Next: (.+)$/.exec(s))) return '下波：' + tr(m[1]);
    if ((m = /^(\d+) kills$/.exec(s))) return '擊殺 ' + m[1];
    if ((m = /^Best run: wave (\d+)$/.exec(s))) return '最佳紀錄：第 ' + m[1] + ' 波';
    if ((m = /^(.+): click a pad$/.exec(s))) return tr(m[1]) + '：點選空地';
    if (s.includes(' · ')) return s.split(' · ').map(tr).join(' · ');
    return s;
  }
  return { tr, get lang() { return lang; }, toggle() { lang = lang === 'zh' ? 'en' : 'zh'; document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en'; try { localStorage.setItem('cinderwatch.lang', lang); } catch (e) {} } };
})();
