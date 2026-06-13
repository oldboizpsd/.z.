# 成為沼澤 — Becoming Swamp

一個以攝影作品為核心的互動式敘事網站。
*An interactive photographic narrative — “you don't see it while moving; the image only becomes whole once you stop.”*

> 移動時來不及看見，停止後影像才逐漸完整。

## 章節 Chapters

```
00  ENTRY｜記憶入口        手電筒揭露（游標 / 觸碰）
01  風和雨比呼吸快          快速序列、方向性模糊、海浪收尾
02  臺北恰恰好              城市紋理、停留恢復原色、廟宇水平組圖
03  空空的世界              大片留白、人物滾動淡出 / 停留回來
04  還好你們都在            人物重新靠近、雙圖對齊
05  成為沼澤                多圖疊合、混合模式、水面呼吸
尾聲                       漸黑 → 打字機獻詞 → 上卷名單
```

文字全數取自《台湾.pdf》原稿，依正式順序排入並轉為繁體。

## 本機預覽 Local preview

因為使用了 `fetch` 之外的相對資源載入，建議用本機伺服器開啟（直接雙擊 `index.html` 多數情況也可運作）：

```bash
# 任選一種
python3 -m http.server 8000
npx serve .
```

然後開啟 `http://localhost:8000`。

## 部署到 GitHub Pages

1. 建立 repo 並推送本資料夾全部內容（`index.html` 必須在你要發佈的根目錄）。
2. repo → **Settings → Pages** → Source 選 `Deploy from a branch`，分支選 `main`、資料夾選 `/ (root)`。
3. 等待數十秒，即可從 `https://<你的帳號>.github.io/<repo>/` 觀看。

已附 `.nojekyll`，避免 GitHub Pages 的 Jekyll 處理干擾資源載入。

## 結構 Structure

```
index.html            主頁（六章 + 尾聲，靜態可直接編輯）
css/system.css        設計系統：色彩 / 字體 / 間距 / 互動狀態變數
css/scenes.css        介面與各章場景
js/state.js           全站互動狀態引擎（速度 / 停留 / 章節進度 → CSS 變數）
js/audio.js           合成環境聲（Web Audio，無外部音檔）
js/scene.js           場景編排：導覽 / 揭露 / scroll-scrub / 提示 / 尾聲
images/web/*.webp      87 張照片的網頁最佳化版本（長邊 1600px）
```

> 照片僅做裁切、透明度、遮罩、黑白與原色轉換、疊合等呈現處理，**未以 AI 改動任何影像內容**。
> 此處僅收錄網頁用 WebP 版本以維持 repo 輕量；高解析原始檔請另行保存。

## Credits

- 文字 趙趙
- 攝影 趙趙
- 互動 宸宇
- 編排 宸宇
