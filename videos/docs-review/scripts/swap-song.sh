#!/usr/bin/env bash
# Put a different song under the demo, then re-cut the scene clips.
#
#   scripts/swap-song.sh path/to/song.mp3            # song starts at its beginning
#   scripts/swap-song.sh path/to/song.mp3 32.5       # start 32.5 seconds into the song
#
# Writes docs-review.mp4 and clips/*.mp4. Needs ffmpeg.
set -euo pipefail
cd "$(dirname "$0")/.."

SONG="${1:?Usage: scripts/swap-song.sh <song file> [seconds into the song to start from]}"
OFFSET="${2:-0}"
MASTER="master/docs-review-silent.mp4"
FADE_IN=0.6
FADE_OUT=2.5   # the last 2.6 s are the end card; the song fades out across it

DUR="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$MASTER")"
FADE_START="$(awk -v d="$DUR" -v f="$FADE_OUT" 'BEGIN { printf "%.2f", d - f }')"

ffmpeg -nostdin -v error -y -i "$MASTER" -ss "$OFFSET" -i "$SONG" \
  -filter_complex "[1:a]apad,atrim=0:${DUR},asetpts=PTS-STARTPTS,afade=t=in:d=${FADE_IN},afade=t=out:st=${FADE_START}:d=${FADE_OUT},loudnorm=I=-18:TP=-2:LRA=11,aresample=48000[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -t "$DUR" -movflags +faststart docs-review.mp4

echo "Wrote docs-review.mp4 with $(basename "$SONG")"
scripts/cut-clips.sh docs-review.mp4
