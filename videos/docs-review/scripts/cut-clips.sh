#!/usr/bin/env bash
# Cut the demo into one clip per scene (times in scripts/chapters.tsv, same as chapters.json).
#
#   scripts/cut-clips.sh [video]    # default: docs-review.mp4
#
# Writes clips/<id>.mp4. Needs ffmpeg.
set -euo pipefail
cd "$(dirname "$0")/.."

VIDEO="${1:-docs-review.mp4}"
mkdir -p clips
while IFS=$'\t' read -r id start end title; do
  len="$(awk -v a="$start" -v b="$end" 'BEGIN { printf "%.2f", b - a }')"
  out="$(awk -v l="$len" 'BEGIN { printf "%.2f", l - 0.4 }')"
  ffmpeg -nostdin -v error -y -ss "$start" -i "$VIDEO" -t "$len" \
    -vf "fade=t=in:d=0.25,fade=t=out:st=${out}:d=0.4" \
    -af "afade=t=in:d=0.25,afade=t=out:st=${out}:d=0.4" \
    -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart \
    "clips/${id}.mp4"
  echo "clips/${id}.mp4  ${len}s  ${title}"
done < scripts/chapters.tsv
