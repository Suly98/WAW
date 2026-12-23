"""
Depth of every room photograph, for the camera that moves through it.
  python scripts/depth.py <depth_anything_v2_vits.onnx> <out dir> <photo>...
Writes <folder>-<name>.png, 518 x 292 grey: white is near. Needs onnxruntime, opencv-python-headless, numpy.
"""
import os, sys
import cv2
import numpy as np
import onnxruntime as ort

net = ort.InferenceSession(sys.argv[1]); inp = net.get_inputs()[0].name; out = sys.argv[2]; os.makedirs(out, exist_ok=True)
for f in sys.argv[3:]:
    x = cv2.resize(cv2.imread(f), (518, 518), interpolation=cv2.INTER_AREA)[..., ::-1].astype(np.float32) / 255
    x = ((x - [.485, .456, .406]) / [.229, .224, .225]).astype(np.float32).transpose(2, 0, 1)[None]
    d = net.run(None, {inp: x})[0].squeeze()
    lo, hi = np.percentile(d, [1, 99.5]); d = np.clip((d - lo) / (hi - lo), 0, 1) ** 0.8
    d = cv2.dilate(cv2.resize(d.astype(np.float32), (518, 292)), np.ones((3, 3)))   # edges belong to the nearer thing
    d = cv2.GaussianBlur(d, (0, 0), 1.2)
    cv2.imwrite(f'{out}/{os.path.basename(os.path.dirname(f))}-{os.path.splitext(os.path.basename(f))[0]}.png', (d * 255).astype(np.uint8))
