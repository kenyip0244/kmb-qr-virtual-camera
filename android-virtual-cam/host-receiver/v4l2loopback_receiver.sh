#!/usr/bin/env bash
set -euo pipefail

# Pipes the Android VirtualDisplayQrService MJPEG stream into a Linux v4l2loopback virtual camera
# for Android Emulator (-camera-back webcam0) or desktop scanner testing.
#
# Prerequisites:
#   sudo apt install v4l2loopback-dkms ffmpeg android-tools-adb
#   sudo modprobe v4l2loopback video_nr=10 card_label="KMB QR Virtual Cam" exclusive_caps=1

PORT="${1:-19800}"
VIDEO_DEV="${2:-/dev/video10}"

echo "[1/2] Forwarding Android device TCP port ${PORT} -> localhost:${PORT}..."
adb forward "tcp:${PORT}" "tcp:${PORT}"

echo "[2/2] Streaming http://127.0.0.1:${PORT}/stream.mjpg -> ${VIDEO_DEV}..."
exec ffmpeg -re \
  -f mjpeg -i "http://127.0.0.1:${PORT}/stream.mjpg" \
  -vf "format=yuv420p" \
  -f v4l2 "${VIDEO_DEV}"
