#!/usr/bin/env bash
# 24/7 YouTube live μιας σελίδας του site (π.χ. greece_energy.html).
# Χρειάζεται: STREAM_KEY (από το YouTube Studio). Προαιρετικά: PAGE_URL, FPS, BITRATE.
# Τρέχει σε Linux (VPS, Raspberry Pi 5, παλιό PC) με Docker – δες README.md.
set -euo pipefail
: "${STREAM_KEY:?Βάλε το STREAM_KEY (YouTube Studio → Go live → Stream key)}"
PAGE_URL="${PAGE_URL:-https://www.apolloproject.tech/greece_energy.html}"
FPS="${FPS:-30}"
BITRATE="${BITRATE:-4500k}"
RTMP="rtmps://a.rtmps.youtube.com/live2/${STREAM_KEY}"

export DISPLAY=:99
Xvfb :99 -screen 0 1920x1080x24 -nolisten tcp &
sleep 2

while true; do
  # Chromium σε πλήρη οθόνη 1920x1080, χωρίς μπάρες
  chromium --no-sandbox --kiosk --disable-infobars --noerrdialogs --disable-session-crashed-bubble \
    --autoplay-policy=no-user-gesture-required --window-position=0,0 --window-size=1920,1080 \
    --user-data-dir=/tmp/chrome "$PAGE_URL" >/dev/null 2>&1 &
  CHROME=$!
  sleep 15   # να φορτώσουν τα δεδομένα πριν ξεκινήσει η μετάδοση

  # Εικόνα από την οθόνη + σιωπηλός ήχος (το YouTube θέλει κανάλι ήχου)
  ffmpeg -hide_banner -loglevel warning \
    -f x11grab -video_size 1920x1080 -framerate "$FPS" -draw_mouse 0 -i :99 \
    -f lavfi -i anullsrc=channel_layout=stereo:sample_rate=44100 \
    -c:v libx264 -preset veryfast -tune zerolatency -pix_fmt yuv420p \
    -b:v "$BITRATE" -maxrate "$BITRATE" -bufsize 9000k -g $((FPS*2)) -keyint_min $((FPS*2)) \
    -c:a aac -b:a 128k -ar 44100 \
    -f flv "$RTMP" || true

  # αν κοπεί η σύνδεση: κλείνει ο browser και ξεκινούν όλα από την αρχή σε 10 δευτ.
  kill "$CHROME" 2>/dev/null || true
  sleep 10
done
