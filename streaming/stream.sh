#!/usr/bin/env bash
# 24/7 YouTube live μιας σελίδας του site (π.χ. greece_energy.html).
# Χρειάζεται: STREAM_KEY (από το YouTube Studio).
# Προαιρετικά: PAGE_URL, WIDTH/HEIGHT (προεπιλογή 1280x720), FPS (15), BITRATE (2500k), PRESET (superfast).
# Τρέχει σε Linux (VPS, Raspberry Pi 5, παλιό PC) με Docker – δες README.md.
set -euo pipefail
: "${STREAM_KEY:?Βάλε το STREAM_KEY (YouTube Studio → Go live → Stream key)}"
PAGE_URL="${PAGE_URL:-https://www.apolloproject.tech/greece_energy.html?tv=720}"
WIDTH="${WIDTH:-1280}"
HEIGHT="${HEIGHT:-720}"
FPS="${FPS:-15}"
BITRATE="${BITRATE:-2500k}"
PRESET="${PRESET:-superfast}"
DISP="${DISP:-99}"
RTMP="rtmps://a.rtmps.youtube.com/live2/${STREAM_KEY}"

export DISPLAY=":${DISP}"
Xvfb ":${DISP}" -screen 0 "${WIDTH}x${HEIGHT}x24" -nolisten tcp &
sleep 2

while true; do
  # Chromium σε πλήρη οθόνη 1920x1080, χωρίς μπάρες
  chromium --no-sandbox --kiosk --disable-infobars --noerrdialogs --disable-session-crashed-bubble \
    --autoplay-policy=no-user-gesture-required --window-position=0,0 --window-size="${WIDTH},${HEIGHT}" --force-device-scale-factor=1 \
    --user-data-dir=/tmp/chrome "$PAGE_URL" >/dev/null 2>&1 &
  CHROME=$!
  sleep 15   # να φορτώσουν τα δεδομένα πριν ξεκινήσει η μετάδοση

  # Εικόνα από την οθόνη + σιωπηλός ήχος (το YouTube θέλει κανάλι ήχου)
  ffmpeg -hide_banner -loglevel warning \
    -f x11grab -video_size "${WIDTH}x${HEIGHT}" -framerate "$FPS" -draw_mouse 0 -i ":${DISP}" \
    -f lavfi -i anullsrc=channel_layout=stereo:sample_rate=44100 \
    -c:v libx264 -preset "$PRESET" -tune zerolatency -pix_fmt yuv420p \
    -b:v "$BITRATE" -maxrate "$BITRATE" -bufsize "$BITRATE" -g $((FPS*2)) -keyint_min $((FPS*2)) \
    -c:a aac -b:a 128k -ar 44100 \
    -f flv "$RTMP" || true

  # αν κοπεί η σύνδεση: κλείνει ο browser και ξεκινούν όλα από την αρχή σε 10 δευτ.
  kill "$CHROME" 2>/dev/null || true
  sleep 10
done
