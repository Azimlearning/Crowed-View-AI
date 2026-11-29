"""
Build the public demo assets from the private source recording.

    python scripts/build_demo_assets.py demo-video/CrowedView-Demo-vid.mp4

Produces, under frontend/public/demo/:
    venue.mp4        stabilised footage, faces blurred, audio removed
    poster.jpg       first frame
    detections.json  YOLOv8-Nano person boxes, sampled every 0.5 s

The recording shows real people, so only the face-blurred output is ever committed.
Check every second of venue.mp4 by eye before publishing it.

Requires ffmpeg on PATH. Model weights download on first run.
"""
import argparse
import json
import subprocess
from pathlib import Path

import cv2
import numpy as np
from ultralytics import YOLO

WORK_W, WORK_H = 1280, 628
LEFT, TOP = 24, 12                   # crop that hides the stabilisation borders;
OUT_W, OUT_H = 1100, 566             # the camera drifts mostly right and down
SAMPLE_SECONDS = 0.5
CONFIDENCE = 0.3                     # matches data/config.json
SPREAD = 10                          # output frames either side that share a head blur
OUT_FPS = 30


def frames(path, stride):
    cap = cv2.VideoCapture(str(path))
    index = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        if index % stride == 0:
            yield cv2.resize(frame, (WORK_W, WORK_H), interpolation=cv2.INTER_AREA)
        index += 1
    cap.release()


class Stabiliser:
    """Aligns every frame to the first one, so seat boxes stay on the chairs."""

    def __init__(self, reference):
        self.orb = cv2.ORB_create(3000)
        self.matcher = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)
        self.ref_kp, self.ref_des = self.orb.detectAndCompute(self._gray(reference), None)
        self.last = np.eye(3)

    @staticmethod
    def _gray(img):
        return cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    def matrix(self, frame):
        kp, des = self.orb.detectAndCompute(self._gray(frame), None)
        matches = sorted(self.matcher.match(des, self.ref_des), key=lambda m: m.distance)[:600]
        if len(matches) >= 12:
            src = np.float32([kp[m.queryIdx].pt for m in matches])
            dst = np.float32([self.ref_kp[m.trainIdx].pt for m in matches])
            h, _ = cv2.findHomography(src, dst, cv2.RANSAC, 3.0)
            if h is not None:
                self.last = h
        return self.last


def warp(frame, matrix):
    out = cv2.warpPerspective(frame, matrix, (WORK_W, WORK_H), borderMode=cv2.BORDER_REPLICATE)
    return out[TOP:TOP + OUT_H, LEFT:LEFT + OUT_W]


def head_circles(pose, detector, img):
    """(cx, cy, r) for every head: pose keypoints first, person boxes as a safety net.

    Over-blurring is harmless here and missing a face is not, so both are generous.
    """
    circles = []
    result = pose(img, imgsz=1280, conf=0.08, verbose=False)[0]
    if result.boxes is not None and result.keypoints is not None:
        for box, kps in zip(result.boxes.xyxy.cpu().numpy(), result.keypoints.data.cpu().numpy()):
            x1, y1, x2, y2 = box
            width = x2 - x1
            head = [(x, y) for x, y, c in kps[:5] if c > 0.35]       # nose, eyes, ears
            shoulders = [(x, y) for x, y, c in kps[5:7] if c > 0.35]
            if head:
                cx, cy = np.mean(head, axis=0)
            elif shoulders:
                cx, cy = np.mean(shoulders, axis=0) - (0, width * 0.25)
            else:
                cx, cy = (x1 + x2) / 2, y1 + min(width, y2 - y1) * 0.22
            circles.append((int(cx), int(cy), int(np.clip(width * 0.36, 34, 48))))

    people = detector(img, imgsz=1280, conf=0.2, classes=[0], verbose=False)[0]
    for x1, y1, x2, y2 in people.boxes.xyxy.cpu().numpy():
        covered = any(x1 <= cx <= x2 and y1 - 20 <= cy <= y1 + (y2 - y1) * 0.45 for cx, cy, _ in circles)
        if not covered:
            width = x2 - x1
            circles.append((int((x1 + x2) / 2), int(y1 + min(width, y2 - y1) * 0.22), int(np.clip(width * 0.4, 34, 55))))
    return circles


def blur(img, circles):
    if not circles:
        return img
    mask = np.zeros(img.shape[:2], np.uint8)
    for cx, cy, r in circles:
        cv2.circle(mask, (cx, cy), r, 255, -1)
    mask = cv2.GaussianBlur(mask, (15, 15), 0)[..., None] / 255.0
    small = cv2.resize(img, (OUT_W // 14, OUT_H // 14), interpolation=cv2.INTER_AREA)
    soft = cv2.GaussianBlur(cv2.resize(small, (OUT_W, OUT_H), interpolation=cv2.INTER_LINEAR), (21, 21), 0)
    return (img * (1 - mask) + soft * mask).astype(np.uint8)


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[1])
    parser.add_argument("source", type=Path)
    parser.add_argument("--out", type=Path, default=Path(__file__).resolve().parent.parent / "frontend" / "public" / "demo")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)

    source_fps = cv2.VideoCapture(str(args.source)).get(cv2.CAP_PROP_FPS) or OUT_FPS
    stride = max(1, round(source_fps / OUT_FPS))
    fps = source_fps / stride
    detector, pose = YOLO("yolov8n.pt"), YOLO("yolov8s-pose.pt")

    # Pass 1: stabilisation matrices, head positions, person detections.
    stabiliser = None
    matrices, heads, samples = [], [], []
    next_sample = 0.0
    for i, frame in enumerate(frames(args.source, stride)):
        stabiliser = stabiliser or Stabiliser(frame)
        matrix = stabiliser.matrix(frame)
        img = warp(frame, matrix)
        matrices.append(matrix)
        heads.append(head_circles(pose, detector, img))
        if i / fps >= next_sample:
            result = detector(img, conf=CONFIDENCE, classes=[0], verbose=False)[0]
            samples.append([[*map(int, b), round(float(c), 2)]
                            for b, c in zip(result.boxes.xyxy.cpu().numpy(), result.boxes.conf.cpu().numpy())])
            next_sample += SAMPLE_SECONDS
        if i % 90 == 0:
            print(f"analysed frame {i}", flush=True)

    # Pass 2: blur and encode. Each frame also blurs its neighbours' heads,
    # which covers frames where pose estimation briefly misses someone.
    video = args.out / "venue.mp4"
    encoder = subprocess.Popen(
        ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24",
         "-s", f"{OUT_W}x{OUT_H}", "-r", str(fps), "-i", "-", "-an",
         "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-pix_fmt", "yuv420p",
         "-movflags", "+faststart", str(video)],
        stdin=subprocess.PIPE,
    )
    for i, frame in enumerate(frames(args.source, stride)):
        nearby = [c for group in heads[max(0, i - SPREAD):i + SPREAD + 1] for c in group]
        img = blur(warp(frame, matrices[i]), nearby)
        if i == 0:
            cv2.imwrite(str(args.out / "poster.jpg"), img, [cv2.IMWRITE_JPEG_QUALITY, 82])
        encoder.stdin.write(img.tobytes())
    encoder.stdin.close()
    if encoder.wait() != 0:
        raise SystemExit("ffmpeg failed")

    data = {
        "width": OUT_W,
        "height": OUT_H,
        "step": SAMPLE_SECONDS,
        "duration": round(len(matrices) / fps, 2),
        "model": "yolov8n.pt",
        "confidence": CONFIDENCE,
        "frames": samples,
    }
    (args.out / "detections.json").write_text(json.dumps(data, separators=(",", ":")))
    print(f"wrote {video} ({video.stat().st_size / 1e6:.1f} MB), {len(samples)} detection samples")


if __name__ == "__main__":
    main()
