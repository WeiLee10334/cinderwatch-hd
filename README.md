# Cinderwatch HD

[立即遊玩 Play now](https://weilee10334.github.io/cinderwatch-hd/)

以 [kevintngo 的 Cinderwatch](https://github.com/kevintngo/cinderwatch) 改作的瀏覽器 3D 塔防遊戲。每場戰局分成三個階段，須在 3 分鐘倒數結束前守住烽火並擊敗最終首領。第二階段有中型首領，必須在該階段顯示的時限內擊敗。第一階段結束時，尚存敵人會撤退。

階段之間有 15 秒整備時間，計入三分鐘倒數。整備時可選擇一項獎勵：金幣 +120、全塔傷害 +20%，或恢復最多 5 點生命；玩家未選擇時會自動選取。暫停遊戲、開啟五行說明或切換到背景分頁時，戰局與倒數暫停。

## 五行玩法

點選已建好的塔，可以免費切換木、火、土、金、水符文。塔的原有射程和對空能力仍然有效。敵人血條旁的顏色代表其元素；相剋造成 15% 額外傷害，受克時傷害降低 15%。連攜在同一敵人 3.2 秒內依序受到相生元素攻擊時觸發，同一目標有 2 秒連攜冷卻；首領受到的緩速效果較弱。

| 相生順序 | 連攜效果 |
| --- | --- |
| 木 → 火 | 燃蔓：增加傷害並波及附近敵人 |
| 火 → 土 | 灰燼：產生短暫緩速區 |
| 土 → 金 | 碎甲：增加傷害，並使目標短暫受到更多傷害 |
| 金 → 水 | 導流：將部分傷害傳給附近敵人 |
| 水 → 木 | 滋長：短暫纏住地面敵人 |

相生循環：木 → 火 → 土 → 金 → 水 → 木。相剋循環：木 → 土 → 水 → 火 → 金 → 木。按 **H** 或點選 **?** 可在遊戲內查看規則。

## 操作

遊戲一開始由 AI 指揮；點選空地建塔、點選防禦塔更換符文或升級，即可接手。按 **C** 可將控制權交回 AI。

| 操作 | 功能 |
| --- | --- |
| 1～4 | 選擇塔種；整備獎勵畫面中按 1～3 選獎勵 |
| U / X | 升級／出售選取的塔（出售須確認兩次） |
| H / Esc | 開啟或關閉五行說明／關閉選單 |
| P | 暫停或繼續 |
| Q | 切換 HD／SD 畫質 |
| L | 切換繁體中文／英文 |
| M | 靜音或開啟聲音 |
| 滾輪、+／− | 縮放 |
| 拖曳、方向鍵或 WASD | 移動畫面 |
| F 或 0 | 恢復跟隨戰況 |

瀏覽器會記住語言和畫質設定。遊戲使用 WebGL 2，沒有後端，也可下載後直接開啟根目錄的 `index.html`。

## 看一場首領戰

[從灰燼山道第二階段開始觀戰](https://weilee10334.github.io/cinderwatch-hd/#seed=4&ff=71)。這個連結會直接進入食人魔登場後的戰局。AI 會拉近鏡頭，滾輪可放大，按 **P** 可以停格。看青銅砲口的後座動作，再沿砲彈的弧線找到落點。五行連攜各有輪廓，土系留下裂紋，水系則擴散出兩層漣漪。

## 建置與測試

```powershell
python tools/build.py
node --test
```

修改 `src/` 後，建置程式會將 Three.js、程式與授權條款組合成 `index.html`。推送 `main` 分支後由 GitHub Pages 發布。

## English

[Play Cinderwatch HD](https://weilee10334.github.io/cinderwatch-hd/). Defend the beacon through three stages and defeat the final boss within three minutes. Two 15-second preparation breaks count toward the clock; defeat the mid boss before its stage deadline. Select one reward during each break. The match clock pauses while the game is paused, the element guide is open, or its tab is hidden.

Click a built tower to change its rune for free. Chain Wood → Fire → Earth → Metal → Water → Wood on the same enemy to trigger reactions. Enemy colors indicate their elements; countering an element adds 15% damage. Press **H** for the in-game guide, **L** to switch Traditional Chinese/English, **Q** for HD/SD, and **C** to return command to the AI.

[Jump to the Ogre encounter](https://weilee10334.github.io/cinderwatch-hd/#seed=4&ff=71). The AI camera moves closer during combat. Zoom with the wheel and press **P** to freeze a shot in flight. Follow the cannon's recoil and arcing shell to its impact. Earth reactions fracture the ground and Water sends out a double ripple.

## 來源與授權 / Credits and license

改作自 [Cinderwatch](https://github.com/kevintngo/cinderwatch)，原作者 kevintngo。原專案採 MIT 授權，見 [LICENSE](LICENSE)；Three.js 授權見 [vendor/LICENSE-three.txt](vendor/LICENSE-three.txt)。
