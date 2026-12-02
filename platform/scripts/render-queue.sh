#!/usr/bin/env bash
# Renders every journey shot from the /render stage, type by type (walkthrough, then the dives
# that end on it), so complete sets become available as they finish. Resumable: finished
# frames are skipped.   BASE_URL=http://localhost:3301 scripts/render-queue.sh
set -u
cd "$(dirname "$0")/.."
R="node scripts/render-shots.cjs --every 2 --out media-src/frames"
$R walk-D dive-7-R1 dive-9-R1 dive-5-R1 dive-3-R1
$R walk-A dive-6-R1 dive-8-R1 dive-4-R1 dive-2-R1
$R walk-B dive-6-R2 dive-8-R2 dive-4-R2 dive-2-R2
$R walk-C dive-6-L dive-8-L dive-4-L dive-2-L
$R walk-E dive-7-R2 dive-9-R2 dive-5-R2 dive-3-R2
$R walk-F dive-7-L dive-9-L dive-5-L dive-3-L
$R walk-R dive-roof
$R walk-L1 dive-amenity
