#!/bin/sh
# Builds two opaque test pictures and one transparent one. No project files are read.
set -eu
dir=${1:-/tmp/herdr-image-fixtures}
mkdir -p "$dir"
magick -size 360x220 xc:'#1f4fa8' \
  -fill '#ef7d1a' -draw 'rectangle 0,0 180,110' \
  -fill white -pointsize 96 -gravity center -annotate 0 'A' "$dir/a.png"
magick -size 360x220 xc:'#176b3a' \
  -fill '#e8b71a' -draw 'rectangle 180,110 359,219' \
  -fill white -pointsize 96 -gravity center -annotate 0 'B' "$dir/b.png"
magick -size 240x160 xc:none \
  -fill '#d94f8a' -draw 'circle 120,80 120,24' "$dir/alpha.png"
printf '%s\n' "$dir/a.png" "$dir/b.png" "$dir/alpha.png"
