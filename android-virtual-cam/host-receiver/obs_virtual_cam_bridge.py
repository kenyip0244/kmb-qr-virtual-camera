#!/usr/bin/env python3
"""
OBS Virtual Camera / pyvirtualcam receiver for Android VirtualDisplayQrService.

Usage:
  1. Forward port from Android device:
       adb forward tcp:19800 tcp:19800
  2. Install dependencies:
       pip install opencv-python pyvirtualcam
  3. Run bridge:
       python obs_virtual_cam_bridge.py --url http://127.0.0.1:19800/stream.mjpg
"""

import argparse
import sys
import cv2
import pyvirtualcam


def main() -> int:
    parser = argparse.ArgumentParser(description="Pipe Android QR MJPEG stream into OBS Virtual Camera")
    parser.add_argument("--url", default="http://127.0.0.1:19800/stream.mjpg", help="MJPEG stream URL")
    parser.add_argument("--width", type=int, default=1280, help="Output width")
    parser.add_argument("--height", type=int, default=720, help="Output height")
    parser.add_argument("--fps", type=int, default=30, help="Target FPS")
    args = parser.parse_args()

    cap = cv2.VideoCapture(args.url)
    if not cap.isOpened():
        print(f"Error: Unable to open stream {args.url}", file=sys.stderr)
        return 1

    print(f"Connected to {args.url} -> OBS Virtual Camera ({args.width}x{args.height}@{args.fps}fps)")
    with pyvirtualcam.Camera(width=args.width, height=args.height, fps=args.fps) as cam:
        print(f"Virtual camera active: {cam.device}")
        while True:
            ok, frame = cap.read()
            if not ok:
                continue
            resized = cv2.resize(frame, (args.width, args.height), interpolation=cv2.INTER_NEAREST)
            rgb = cv2.cvtColor(resized, cv2.COLOR_BGR2RGB)
            cam.send(rgb)
            cam.sleep_until_next_frame()


if __name__ == "__main__":
    raise SystemExit(main())
