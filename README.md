# KMB QR Virtual Camera — 跨平台動態 QR Code 生成與虛擬影像測試工具

支援 **Web PWA、Android 與 iOS** 的高對比度動態 QR Code 生成器與虛擬攝影機測試套件。

## 核心功能

- **車牌輸入與格式化**：自動將英文字母轉為大寫（`.toUpperCase()`）並過濾所有空白字元，支援一鍵貼上、常用車牌收藏與歷史紀錄（Web 使用 `LocalStorage`，Android / iOS 原生使用 `@capacitor/preferences`）。
- **動態網址拼接**：即時生成 `https://www.kmb.hk/?action=vc&vid={大寫車牌}`。
- **高對比度 QR Code 渲染引擎**：
  - Error Correction **Level H**（30% 容錯率）、純白底 `#FFFFFF` + 純黑碼 `#000000`、無反鋸齒整數像素繪製。
  - 四周強制保留標準 **15% Quiet Zone（靜默區白邊）**。
  - 支援 **全螢幕模擬顯示模式**、自動最高螢幕亮度（原生 `@capacitor-community/screen-brightness` + Web Screen Wake Lock）、**16:9 / 4:3 / 1:1** 置中預覽框與懸浮快切面板。
  - 支援 **自定義尺寸 PNG 匯出** 與 **30fps 虛擬視訊流（`MediaStream` / `.webm`）**。

## 專案結構

```text
kmb-qr-virtual-camera/
├── src/                        # React + TypeScript + Capacitor 跨平台主控應用 (Web PWA / Android / iOS)
├── public/                     # PWA manifest.json、Service Worker (sw.js) 與圖示
├── android-virtual-cam/        # Android MediaProjection / VirtualDisplay 虛擬鏡頭模組 + v4l2loopback / OBS 橋接
├── ios-virtual-cam/            # iOS / macOS CoreMediaIO Camera Extension + AVFoundation + SwiftUI 懸浮面板
├── .github/workflows/build.yml # GitHub Actions 雲端編譯 (Web PWA + Android APK + 無簽名 iOS IPA)
└── capacitor.config.ts         # Capacitor 原生封裝設定
```

## 本機開發與測試

```bash
npm install
npm test        # 執行 Vitest 單元測試
npm run dev     # 啟動開發伺服器
npm run build   # 編譯 TypeScript 與 Web PWA 靜態包
```

## 雲端編譯（GitHub Actions）

每次推送至 `main` 分支時，[`.github/workflows/build.yml`](.github/workflows/build.yml) 會自動執行：
1. **`ubuntu-latest`**：執行單元測試、建置 Web PWA 靜態包（`web-pwa-bundle`）與 Android Debug APK（`android-debug-apk`）。
2. **`macos-latest`**：編譯無簽名 iOS 測試包（`ios-unsigned-ipa`）並上傳至 GitHub Actions Artifacts。
