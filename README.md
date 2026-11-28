# Cinderwatch HD

[立即遊玩 / Play now](https://weilee10334.github.io/cinderwatch-hd/)

開場左右滑動英雄卡牌，選 **一般** 或 **困難**，再按 **親自防守**。點路旁的旗幟建塔，點可通行的地面調動英雄。也可以選擇純塔防，或讓 AI 指揮。

想先看首領與護衛如何進場，可以直接開啟 [中型首領・食人魔](https://weilee10334.github.io/cinderwatch-hd/#seed=4&ff=166) 或 [最終首領・骸骨巨人](https://weilee10334.github.io/cinderwatch-hd/#seed=4&ff=266) 的示範戰局。

## 關卡與援助

每階段以約 90 秒安排戰鬥節奏。戰鬥會持續到場上的目標達成或烽火失守。第一階段需要守過全部敵軍；第二、三階段要在首領走進最後一道城門前擊倒牠。

| 階段 | 敵軍 |
| --- | --- |
| 一 | 72 名普通兵，先後試探地面與空中防線。 |
| 二 | 82 名普通兵先行，兩名重甲騎士與戰鼓兵護送中型首領進場。 |
| 三 | 102 名普通兵先行，地區首領壓陣。寒霜巨人能震暈附近的塔，蜘蛛女王會孵化蜘蛛。 |

首領是最後一名排定從洞口出發的敵人，召喚物與分裂的小怪另計。首領倒下，剩餘護衛立即撤退。擊倒中型首領後進入整備，擊倒最終首領當下獲勝。普通敵人突破會扣烽火生命；烽火熄滅或活著的首領抵達城門時，戰局結束。

| 難度 | 起始資源 | 戰況 |
| --- | --- | --- |
| 一般 | 24 點烽火生命、300 金 | 敵軍較脆弱，擊殺收入較高，適合試英雄與防塔組合。 |
| 困難 | 16 點烽火生命、235 金 | 敵軍生命較高、行軍較快，建塔與升級的預算較緊。 |

選角後有 **10 秒開場布防**。先抽一份小補給，可以是金幣、防塔增傷或烽火護盾。趁敵軍還沒出現，可以造塔、移動英雄；準備好就能提早迎戰。

第一、二階段結束各有 **15 秒整備**。每次都會再抽一份較大的獎勵，烽火受損時也有機會抽到修復。畫面會顯示抽到的效果及數值。三次獎勵種類各不相同；增傷和護盾只持續一個戰鬥階段。正式遊玩時，即使重玩同一張圖，補給也會重新抽。

## 英雄

| 英雄 | 生命 | 普通攻擊與絕招 |
| --- | ---: | --- |
| 先鋒騎士 | 260 | 持劍盾攔住最多三名地面敵人。**盾震**可震傷並緩速身邊的敵軍，騎士短時間內受到的傷害也會降低。 |
| 法師 | 104 | 從遠處以法術打擊地面敵群。**星落**能轟擊聚集的敵軍，適合在守衛擋住敵人時施放。 |
| 精靈遊俠 | 136 | 用長弓攻擊地面與空中目標。**疾風箭雨**可一次瞄準最多五名敵人，適合攔截成群飛過防線的敵軍。 |
| 雙刃決鬥家 | 158 | 每第三刀交叉重斬。**緋刃圓舞**優先鎖定近處首領，連斬三次，適合趁首領和護衛交錯時集中火力。 |

英雄開場會從最後一道城門往前線布防。點可通行的地面可改派防區，英雄會追擊附近合適的目標，敵人退去後再回防。選騎士可以守住彎道擋兵，選法師可以守在炮塔側翼，精靈遊俠則能攔截飛行敵人。英雄陣亡後經過 **10 秒戰局時間**會在最後一道城門滿血復活，再趕回防區。點左上角的英雄血條可把鏡頭移到英雄身上，復活前則會帶你看城門。

普通攻擊與受傷都會累積絕招能量。蓄滿後，等敵人進入範圍，點右下角的技能鍵或按 **R** 施放。也可以把絕招留給下一批敵人或首領。觀看 AI 時由 AI 決定出招時機。四張 900 × 900 選角立繪由 ImageGen 生成，戰場角色與動作使用 Three.js 製作。[角色圖與生成提示](assets/heroes/README.md)

## 六種防塔

| 快捷鍵 | 防塔 | 適合的位置和任務 |
| --- | --- | --- |
| 1 | 弓箭塔 | 放在能多射幾輪的彎道，對付快兵和飛行敵人。升級可增加弓手。 |
| 2 | 火炮塔 | 在守衛或荊棘塔旁轟擊聚集的地面部隊，砲口附近有射擊死角。 |
| 3 | 雷電塔 | 在地面與空中敵軍交會的路段，以連鎖閃電緩速。 |
| 4 | 守衛營 | 派步兵擋住路上的敵人，讓附近防塔爭取更多射擊時間。 |
| 5 | 荊棘塔 | 纏住一片地面上的敵人，替範圍砲擊製造機會。首領有控場抗性。 |
| 6 | 稜光塔 | 沿直線射穿敵陣，可對空。三個等級每次最多命中 2、3、4 個目標。 |

戰鼓兵靠近首領時，兩者之間會出現金色連線。此時首領受到的防塔直接傷害降低 25%。點一座遠程塔，將瞄準切換到 **支援兵**，即可優先攻擊戰鼓兵，再瞄準死靈法師。也可以換上剋制首領的符文，直接穿透這層保護。

## 五行符文

點已建好的塔，可免費切換木、火、土、金、水符文。敵人血條旁的顏色代表其元素。相剋增傷 15%，受剋減傷 15%。相剋順序為木 → 土 → 水 → 火 → 金 → 木。兩座塔在 3.2 秒內按相生順序擊中同一敵人，就能觸發連攜，同一目標有 2 秒冷卻。

| 相生順序 | 效果 |
| --- | --- |
| 木 → 火 | 燃蔓波及附近敵人。 |
| 火 → 土 | 灰燼使走入區域的地面敵人緩速。 |
| 土 → 金 | 碎甲，使目標短時間受到更多傷害。 |
| 金 → 水 | 導流，把部分傷害傳給附近敵人。 |
| 水 → 木 | 滋長，纏住地面敵人。 |

## 操作

| 操作 | 功能 |
| --- | --- |
| 1～6 | 選塔 |
| R | 施放目前英雄的絕招 |
| T | 切換所選遠程塔的瞄準優先順序 |
| U / X | 升級／出售所選的塔，出售須確認兩次 |
| H / Esc | 開啟戰場指南／關閉目前選單 |
| P / C | 暫停戰局／交回 AI 指揮 |
| B / M | 只開關配樂／開關所有聲音 |
| Q / L | 切換 HD 或 SD 畫質／切換繁體中文或英文 |
| 滾輪、+、− | 縮放 |
| 拖曳、方向鍵、WASD | 移動鏡頭 |
| F 或 0 | 恢復跟隨戰況 |

## 地形配樂與音效

五首立體聲循環配樂各有 16 小節。旋律由 Magenta ImprovRNN 在本機依各地形的動機與和弦生成，再用 GeneralUser GS 樂器音色編曲。荊棘塔、稜光塔、火炮及五種首領進場提示，使用原創聲響素材、NVIDIA BigVGAN-v2 波形生成和短促的撞擊聲混音。遊戲只載入已製作的音檔，玩家裝置可離線播放。[Magenta 模型](https://github.com/magenta/magenta-js/blob/master/music/checkpoints/README.md) · [GeneralUser GS](https://www.schristiancollins.com/generaluser.php) · [BigVGAN-v2](https://huggingface.co/nvidia/bigvgan_v2_22khz_80band_256x)

| 地形 | 配樂 | 試聽 |
| --- | --- | --- |
| 灰燼山道 · Ashen Pass | 法國號與大提琴輪奏，撥弦帶著守夜隊伍前進。 | [守橋夜巡 / Ash Bridge Watch](assets/audio/music/ashen.ogg) |
| 霜雪之境 · Frostfall | 鋼片琴、長笛與豎琴在弦樂上交錯。 | [冰脊星光 / Frostline Stars](assets/audio/music/frost.ogg) |
| 泥沼濕地 · Mirefen | 豎笛與木琴錯開拍點，用低音和木質敲擊勾出腳步。 | [蘆葦下的耳語 / Beneath the Reeds](assets/audio/music/fen.ogg) |
| 熔岩裂谷 · Emberscar | 大提琴、銅管和低鼓帶出較快的行軍節奏。 | [熔爐進軍 / Furnace March](assets/audio/music/ember.ogg) |
| 暮色沙漠 · Duskmesa | 尼龍弦吉他與排笛輪流帶旋律，下方是錯拍的手鼓。 | [琥珀商道 / The Amber Caravan](assets/audio/music/dunes.ogg) |

## English

Swipe through the four hero cards, choose **Normal** or **Hard**, then click **Take command**. Classic mode lets you play with towers alone. Click flags to build. Your hero heads to the front at deployment. Click walkable ground to set a new rally point. Your hero pursues nearby enemies, returns to the rally point when the area clears, and revives at the final gate after 10 active seconds. Tap the hero's health bar to find them, or to see the gate while they await revival. Press **F** to resume following the battle.

Attacking and taking damage build charge. When a suitable enemy is in reach, press **R** or tap the ultimate button to spend a full charge. The Vanguard's **Aegis Break** slows nearby ground troops and protects the knight. The Mage's **Starfall** hits a cluster of ground enemies. The Elf Ranger's **Gale Volley** can strike up to five ground or airborne foes. The Duelist's **Crimson Waltz** prioritizes a nearby boss for three cuts. In spectator mode the AI also uses these abilities.

Three stages are paced around 90 seconds each. Hold the beacon through the first army and defeat the two bosses before they physically reach the final gate. Each boss follows its vanguard and a pair of knights with a drummer. Defeating a boss immediately withdraws the remaining escorts. The mid boss leads into preparation. Defeating the final boss wins the game.

Normal starts with 24 lives and 300 gold. Hard starts with 16 lives and 235 gold, with tougher troops and a tighter economy. During the opening 10-second preparation, you receive a small random supply, can build towers and move your hero, and can start the first assault early. Two further 15-second preparation breaks each award a larger supply. Possible rewards include gold, beacon repairs, one stage of bonus tower damage or a temporary shield against ordinary leaks. The three draws give different rewards. Starting another game rerolls the supplies.

Use **1–6** to select an Archer Tower, Bombard, Storm Spire, Guard Post, Briar Lodge or Prism Lance. Each tower has three tiers. **T** switches a selected ranged tower's priority to support troops. A drummer wards a nearby boss against 25% of direct tower damage. A counter-element rune bypasses the ward and deals 15% extra damage. Change runes on built towers for free. The reaction cycle is Wood → Fire → Earth → Metal → Water → Wood, and the counter cycle is Wood → Earth → Water → Fire → Metal → Wood.

All five regions have separate instrumental scores and boss arrival cues. Click the music note or press **B** to mute just the score. **M** controls the entire mix, **H** opens the field guide, **P** pauses and **L** switches languages.

## 建置與測試 / Build and test

```powershell
python tools/build.py
node --test
```

使用 Three.js r170 和 WebGL 2 渲染。建置後的根目錄 `index.html` 已包含引擎、遊戲程式和授權，可直接在支援 WebGL 2 的瀏覽器中開啟。GitHub Pages 從 `main` 分支根目錄發布。

The build bundles Three.js r170, game code and licenses into the root `index.html`. It runs offline in a WebGL 2 browser. GitHub Pages serves the root of `main`.

高密度觸控螢幕的繪圖倍率最高為 2 倍，並依幀率調整 3D 解析度。後製重用同一塊畫面緩衝區，次要光源使用較小的陰影貼圖。地形頂點座標保留完整精度，材質欄位使用較小的格式。

### 離線製作音訊 / Reproduce the audio

Game builds need only the checked-in audio. To regenerate the score, use Python with NumPy for the pinned 5.34 MiB ImprovRNN checkpoint, then FluidSynth (tested with 2.6.3), FFmpeg and GeneralUser GS. The renderer exports the middle of a repeated performance to preserve reverb across the loop. The SoundFont used here has SHA-256 `9575028c7a1f589f5770fccc8cff2734566af40cd26ed836944e9a5152688cfe`. [SoundFont author and usage terms](https://www.schristiancollins.com/generaluser.php) · [FluidSynth](https://www.fluidsynth.org/download/)

```powershell
uv run --with numpy python tools/audio/generate-phrases.py
uv run --script tools/audio/render-score.py --soundfont "path/to/GeneralUser-GS.sf2"
```

The eight one-shots use pinned BigVGAN-v2 weights (MIT). The generation script lists the Python dependencies and accepts a local model directory. [Sound design and rendering script](tools/audio/render_fx.py)

## 來源與授權 / Credits and license

改作自 kevintngo 的 Cinderwatch，沿用 MIT 授權。Based on Cinderwatch by kevintngo. [Original game](https://github.com/kevintngo/cinderwatch) · [Game license](LICENSE) · [Three.js license](vendor/LICENSE-three.txt)
