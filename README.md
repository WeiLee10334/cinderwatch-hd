# Cinderwatch HD

Cinderwatch HD 是以 [kevintngo 的 Cinderwatch](https://github.com/kevintngo/cinderwatch) 改作的瀏覽器 3D 塔防遊戲。遊戲載入後，AI 指揮官會自動建塔與抵禦敵人；點選空地或防禦塔即可接手指揮。原遊戲的關卡、怪物、音效及操作方式均予保留。

本版本預設採用較高的內部渲染解析度，減少畫面顆粒及色階量化，並保留自動調整畫質的機制。效能不足時，遊戲會降低內部解析度；實際解析度也會受視窗尺寸與裝置效能影響。按畫面下方的 **HD／SD** 按鈕或鍵盤 **Q** 可切換高畫質與原版風格，設定會儲存在瀏覽器中。

遊戲預設顯示繁體中文；按畫面下方的 **中／EN** 按鈕或鍵盤 **L** 可切換英文，語言設定會儲存在瀏覽器中。

本版本使用 **WebGL 2**，尚未移植至 WebGPU。提高解析度可能增加顯示卡負擔；若畫面不流暢，可切換為 SD。

## 開始遊戲

[開啟線上遊戲](https://weilee10334.github.io/cinderwatch-hd/)。也可以將專案下載到電腦，直接以支援 WebGL 2 的瀏覽器開啟根目錄的 index.html。遊戲不需要安裝套件或連線下載素材。瀏覽器通常會在第一次點擊或按鍵後才啟用聲音。

## 操作方式

| 操作 | 功能 |
| --- | --- |
| 點選空地 | 開啟建塔選單，並接手指揮 |
| 點選防禦塔 | 升級或出售；出售須確認兩次 |
| 1～4 | 選擇防禦塔種類 |
| U | 升級滑鼠指向或選取的塔 |
| X | 出售選取的塔，按兩次確認 |
| C | 在玩家與 AI 指揮官之間切換 |
| 空白鍵 | 提早開始下一波 |
| P | 暫停或繼續 |
| Tab | 切換 1、2、3 倍速 |
| Q | 切換 HD／SD 畫質 |
| L | 切換繁體中文／英文 |
| M | 靜音或開啟聲音 |
| 滑鼠滾輪、+／− | 縮放畫面 |
| 拖曳地面、方向鍵或 WASD | 移動畫面 |
| F 或 0 | 恢復跟隨戰況 |
| Esc | 關閉選單 |

觸控螢幕可點選空地或防禦塔、拖曳移動、以雙指縮放，並使用畫面上的按鈕操作。

## 修改與建置

`src/` 包含遊戲程式，`vendor/` 包含 Three.js。修改程式後，在專案目錄執行：

```powershell
python tools/build.py
```

此指令將來源檔案、Three.js 與兩份授權條款組合成根目錄的 `index.html`。建置需要 Python 3。

## 來源與授權

本作品改作自 [Cinderwatch](https://github.com/kevintngo/cinderwatch)，原作者為 kevintngo，採用 MIT 授權；原始版權與授權條款見 [LICENSE](LICENSE)。內含的 Three.js 授權見 [vendor/LICENSE-three.txt](vendor/LICENSE-three.txt)。

## English

[Play Cinderwatch HD](https://weilee10334.github.io/cinderwatch-hd/). The game starts in Traditional Chinese. Press **L** or click **中 / EN** to switch languages; your preference is saved in the browser. Press **Q** to toggle HD/SD. Click an empty pad to build and take command, or press **C** to return control to the AI.

This is a WebGL 2, single-file static game based on [Cinderwatch by kevintngo](https://github.com/kevintngo/cinderwatch). Run `python tools/build.py` to rebuild `index.html`. See LICENSE and vendor/LICENSE-three.txt for the MIT notices.
