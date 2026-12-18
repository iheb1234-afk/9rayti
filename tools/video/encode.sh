#!/bin/bash
# Assemble les images capturées (chacune dure jusqu'à la suivante) en une vidéo H.264 à 30 i/s.
# Usage : ./encode.sh [dossier de la prise] [fichier de sortie]
set -e
cd "$(dirname "$0")"
PRISE="${1:-sortie/prise}"
SORTIE="${2:-sortie/9rayti-demo.mp4}"
ffmpeg -v error -y -f concat -safe 0 -i "$PRISE/frames.ffconcat" -vf "fps=30,format=yuv420p" \
  -c:v libx264 -preset veryfast -crf 21 -tune stillimage -movflags +faststart "$SORTIE.tmp.mp4"
mv "$SORTIE.tmp.mp4" "$SORTIE"
ffmpeg -v error -y -ss 70 -i "$SORTIE" -frames:v 1 -vf scale=1280:720 -q:v 3 "$(dirname "$SORTIE")/poster.jpg"
echo "$SORTIE : $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$SORTIE") s"
