"""
Motion between neighbouring frames of the turn, so the site can show any position between two
photographs as one sharp picture instead of a double exposure.

  python scripts/flow.py <frames dir> <out dir> [first last]

For every pair (f, f+1) it writes f###.png: 320 x 360 grey, the horizontal motion above the vertical
one, 128 = none, scaled by the pair's own maximum (collected in max.json as a share of the frame).
The motion is defined on the picture half-way between the two frames: at time t the pixel p comes
from A(p - t F) and B(p + (1 - t) F). Where the tower uncovers what is behind it, the candidate
that makes both frames agree wins, which keeps the silhouette clean.
Needs numpy and opencv-python-headless.
"""
import json, os, sys
import cv2
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
N, W, H, FW, FH = 240, 640, 360, 320, 180
first, last = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (0, N)
os.makedirs(OUT, exist_ok=True)
cv2.setNumThreads(1)
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
gy, gx = np.mgrid[0:H, 0:W].astype(np.float32)


def read(f):
    im = cv2.imread(f'{SRC}/f{f % N:03d}.jpg')
    return cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA), cv2.cvtColor(cv2.resize(im, (W * 2, H * 2), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)


def at(img, x, y, mode=cv2.BORDER_REPLICATE):
    return cv2.remap(img, x, y, cv2.INTER_LINEAR, borderMode=mode)


def half(F):
    """a dense motion at double size, to this size"""
    return cv2.resize(F, (W, H), interpolation=cv2.INTER_AREA) / 2


peaks = {}
for f in range(first, last):
    (A, a), (B, b) = read(f), read(f + 1)
    ab, ba = half(dis.calc(a, b, None)), half(dis.calc(b, a, None))
    m1, m2 = ab.copy(), -ba.copy()
    for _ in range(4):
        m1 = at(ab, gx - m1[..., 0] / 2, gy - m1[..., 1] / 2)
        m2 = -at(ba, gx + m2[..., 0] / 2, gy + m2[..., 1] / 2)
    A32, B32 = A.astype(np.float32), B.astype(np.float32)
    best, cost = None, None
    cands = [(m1, 0.0), (m2, 0.0)]
    for m in (m1, m2):
        for ox, oy in ((18, 0), (-18, 0), (40, 0), (-40, 0), (0, 24), (0, -24)):
            cands.append((at(m, gx + ox, gy + oy), 1.6))
    for m, bias in cands:
        d = np.abs(at(A32, gx - m[..., 0] / 2, gy - m[..., 1] / 2) - at(B32, gx + m[..., 0] / 2, gy + m[..., 1] / 2)).sum(2)
        c = cv2.boxFilter(d, -1, (9, 9)) + bias * 3
        if best is None:
            best, cost = m.copy(), c
        else:
            k = c < cost
            best[k], cost[k] = m[k], c[k]
    fx, fy = [cv2.GaussianBlur(cv2.medianBlur(best[..., i].copy(), 5), (0, 0), 1.0) for i in (0, 1)]
    fx, fy = [cv2.resize(v, (FW, FH), interpolation=cv2.INTER_AREA) for v in (fx, fy)]
    F = np.vstack([fx / W, fy / H])
    peak = float(np.abs(F).max()) or 1.0
    cv2.imwrite(f'{OUT}/f{f:03d}.png', np.clip(np.round(F / peak * 127 + 128), 0, 255).astype(np.uint8))
    peaks[f] = round(peak, 6)
json.dump(peaks, open(f'{OUT}/max-{first:03d}.json', 'w'))
print('flow', first, last)
