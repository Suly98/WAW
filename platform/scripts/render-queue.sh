#!/usr/bin/env bash
# Renders every journey shot from the /render stage (resumable: finished frames are skipped).
#   BASE_URL=http://localhost:3300 scripts/render-queue.sh
set -u
cd "$(dirname "$0")/.."
WALKS="walk-D walk-A walk-B walk-C walk-E walk-F walk-R walk-L1"
DIVES="dive-roof dive-amenity"
for l in 9 8 7 6 5 4 3 2; do for s in L R1 R2; do DIVES="$DIVES dive-$l-$s"; done; done
node scripts/render-shots.cjs $WALKS --every 2 --out media-src/frames
node scripts/render-shots.cjs $DIVES --every 2 --out media-src/frames
