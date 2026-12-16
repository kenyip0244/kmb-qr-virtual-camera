# Android 開發測試虛擬鏡頭輸出模組 (`/android-virtual-cam`)

本模組實作基於 Android 標準 **`MediaProjection` / `VirtualDisplay` + `ImageReader`** 的開發測試虛擬視訊輸出服務，並附帶主機端 `v4l2loopback` 與 **OBS Virtual Camera** 接收橋接腳本，讓開發者將高對比度 Level-H QR Code 畫面輸出為標準虛擬攝影機來源，用於測試自家 App 的 QR 掃描流程。

## 元件架構

- `QrFrameGenerator.kt`：原生 Level-H 高容錯 QR Code 生成器，強制保留 **15% Quiet Zone** 白邊，並自動拼接 `https://www.kmb.hk/?action=vc&vid={大寫車牌}`。
- `VirtualDisplayQrService.kt`：標準 Android Foreground Service（`mediaProjection` 類型），擷取 `VirtualDisplay` 畫面並即時推送至本機串流伺服器。
- `VirtualCameraStreamBridge.kt`：輕量級本機 HTTP MJPEG 伺服器（Port `19800`）：
  - `GET /stream.mjpg`：虛擬攝影機即時串流。
  - `GET /plate?vid=AB1234`：在測試中透過 HTTP / `curl` 動態切換車牌。
- `host-receiver/v4l2loopback_receiver.sh`：將串流寫入 Linux `/dev/video10`（搭配 Android Emulator `-camera-back webcam0`）。
- `host-receiver/obs_virtual_cam_bridge.py`：跨平台（Windows / macOS / Linux）將串流轉發至 OBS Virtual Camera。

## 快速測試步驟

```bash
# 1. 建立 adb 埠轉發
adb forward tcp:19800 tcp:19800

# 2. (Linux + Android Emulator) 轉發至 v4l2loopback
bash host-receiver/v4l2loopback_receiver.sh 19800 /dev/video10
emulator -avd Pixel_8_API_35 -camera-back webcam0

# 3. (Windows / macOS + OBS) 轉發至 OBS Virtual Camera
python host-receiver/obs_virtual_cam_bridge.py

# 4. 測試期間動態切換車牌
curl "http://127.0.0.1:19800/plate?vid=VK8296"
```
