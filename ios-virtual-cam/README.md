# iOS / iPadOS / macOS 開發測試影像模組 (`/ios-virtual-cam`)

本模組使用蘋果官方 **`CoreMediaIO` Camera Extension** 與 **`AVFoundation`** 測試影像產生器，建立合法的開發測試用虛擬攝影機輸出源，並內附一個可拖曳的 **應用程式內懸浮控制面板（In-App Floating Widget）**，方便開發者在測試掃描流程時即時切換車牌參數。

## 模組內容

- `QrPixelBufferGenerator.swift`：
  - 自動將車牌轉大寫並過濾空白，拼接為 `https://www.kmb.hk/?action=vc&vid={大寫車牌}`。
  - 使用 `CoreImage` (`CIQRCodeGenerator`, `inputCorrectionLevel = "H"`) 以最近鄰插值（無反鋸齒模糊）繪製白底黑碼，強制保留 **15% Quiet Zone**，輸出 `CVPixelBuffer` (`kCVPixelFormatType_32BGRA`) 與 `CMSampleBuffer`。
- `QrCameraExtensionProvider.swift`：
  - 實作蘋果官方 `CMIOExtensionProviderSource`、`CMIOExtensionDeviceSource` 與 `CMIOExtensionStreamSource`，以 30fps 輸出標準虛擬攝影機視訊流，並透過 App Group `UserDefaults` (`group.hk.kmb.qrvirtualcam`) 即時讀取最新車牌。
- `QrAVFoundationTestSource.swift`：
  - 基於 `AVFoundation` (`AVSampleBufferDisplayLayer` / `CMSampleBuffer`) 的測試影像源，適用於 iOS Simulator 與實機掃描器單元測試。
- `QrFloatingControlWidget.swift`：
  - SwiftUI 可拖曳懸浮面板（In-App Floating Widget），支援一鍵切換常用車牌、即時輸入大寫車牌與 16:9 / 4:3 / 1:1 比例切換。

## Xcode 整合方式

1. 在 Xcode 專案中選擇 **File → Add Package Dependencies → Add Local...**，選取 `/ios-virtual-cam`。
2. 若需啟用系統級虛擬鏡頭（macOS / iPadOS），新增 **Camera Extension** Target 並套用 `CameraExtensionInfo.plist` 與相同 App Group（`group.hk.kmb.qrvirtualcam`）。
3. 在測試畫面中疊加 `QrFloatingControlWidget(source: testSource)` 即可即時切換車牌參數。
