#!/usr/bin/env bash
# 24/7 YouTube live των dashboards του site (Raspberry Pi 4/5, VPS ή παλιό PC με Docker – δες README.md).
#
# Χρειάζεται: STREAM_KEY (YouTube Studio → Go live → Stream key). Ποτέ σε αρχείο του repo.
# Προαιρετικά:
#   PAGE_URL   σελίδα που μεταδίδεται (προεπιλογή: stream.html = όλα τα dashboards εναλλάξ)
#   PROFILE    auto (προεπιλογή: μετράει το μηχάνημα και κρατά το καλύτερο που αντέχει) ή π.χ. 1920x1080@30
#   WIDTH/HEIGHT/FPS  αντί για PROFILE, σταθερές τιμές
#   BITRATE    π.χ. 6000k (αλλιώς ανάλογα με την ανάλυση)
#   ENCODER    auto | libx264 | h264_v4l2m2m (hardware του Pi 2/3/4) | h264_vaapi
#   OUT_SIZE   μέγεθος εικόνας προς το YouTube, π.χ. 1280x720 (μεγέθυνση της οθόνης PROFILE· φθηνό με hardware encoder)
#   RTMP_URL   προεπιλογή rtmps://a.rtmps.youtube.com/live2 (αν αποτύχει, πέφτει μόνο του σε rtmp://)
#   OUT_FPS    fps προς το YouTube (προεπιλογή: ίδιο με FPS, ή 30 αν FPS < 24 – τα καρέ επαναλαμβάνονται)
#   REFRESH_H  κάθε πόσες ώρες ξαναξεκινούν browser και ffmpeg (0 = ποτέ· στο Pi 2B π.χ. 3)
#   PRESET     για libx264 (προεπιλογή: veryfast αν περισσεύει CPU, αλλιώς ultrafast)
#   MODE=bench μόνο μέτρηση, χωρίς μετάδοση (δεν χρειάζεται STREAM_KEY)
set -uo pipefail

PAGE_URL="${PAGE_URL:-https://www.apolloproject.tech/stream.html?p=greece_energy,greece_numbers,greece_sun,europe_grid,europe_energy&min=4}"
MODE="${MODE:-stream}"
PROFILE="${PROFILE:-auto}"
ENCODER="${ENCODER:-auto}"
DISP="${DISP:-99}"
export DISPLAY=":${DISP}"
log() { echo "[$(date '+%F %T')] $*"; }
encname() { [ "$ENCODER" = libx264 ] && echo "libx264 ${1:-}" || echo "$ENCODER"; }

# ---------- μηχάνημα ----------
MODEL="$(tr -d '\0' 2>/dev/null </proc/device-tree/model || true)"
CORES="$(nproc)"
RAM_MB=$(( $(awk '/MemTotal/{print $2}' /proc/meminfo) / 1024 ))
LOWMEM=(); [ "$RAM_MB" -lt 2000 ] && LOWMEM=(--renderer-process-limit=1 --disable-gpu --js-flags=--max-old-space-size=256)
log "Μηχάνημα: ${MODEL:-$(uname -m)} · ${CORES} πυρήνες · ${RAM_MB} MB RAM"

if [ "$ENCODER" = auto ]; then
  ENCODER=libx264
  if [[ "$MODEL" == *"Raspberry Pi 4"* || "$MODEL" == *"Raspberry Pi 3"* || "$MODEL" == *"Raspberry Pi 2"* ]] && [ -e /dev/video11 ] \
     && ffmpeg -hide_banner -encoders 2>/dev/null | grep -q h264_v4l2m2m; then
    ENCODER=h264_v4l2m2m          # το Pi 4 έχει hardware H.264 έως 1080p30 (το Pi 5 δεν έχει)
  elif [ -e /dev/dri/renderD128 ] && ffmpeg -hide_banner -encoders 2>/dev/null | grep -q h264_vaapi \
     && [[ "$MODEL" != *"Raspberry"* ]]; then
    ENCODER=h264_vaapi            # Intel/AMD PC
  fi
fi
log "Encoder: $ENCODER"

rate_for() { # bitrate κατά YouTube για ανάλυση/fps
  local h=$1 f=$2
  if   [ "$h" -ge 1080 ]; then [ "$f" -gt 30 ] && echo 9000k || echo 6000k
  elif [ "$h" -ge 720  ]; then [ "$f" -gt 30 ] && echo 4500k || echo 3000k
  else echo 2000k; fi
}

# ---------- browser ----------
XVFB=""; CHROME=""
start_screen() { # $1=WxH
  [ -n "$XVFB" ] && kill "$XVFB" 2>/dev/null && sleep 1
  # μετά από «docker restart» μένει το lock της προηγούμενης οθόνης και το Xvfb δεν ξεκινά
  rm -f "/tmp/.X${DISP}-lock" "/tmp/.X11-unix/X${DISP}"
  Xvfb "$DISPLAY" -screen 0 "${1}x24" -nolisten tcp -ac >/dev/null 2>&1 & XVFB=$!
  sleep 2
}
start_browser() { # $1=W $2=H
  [ -n "$CHROME" ] && kill "$CHROME" 2>/dev/null && sleep 1
  rm -rf /tmp/chrome
  # χαμηλή προτεραιότητα στον browser: σε αδύναμο μηχάνημα το ffmpeg παίρνει πρώτο CPU, άρα σταθερή ροή καρέ προς το YouTube
  nice -n 15 chromium --no-sandbox --kiosk --no-first-run --disable-infobars --noerrdialogs --disable-session-crashed-bubble \
    --disable-translate --disable-features=Translate,MediaRouter --lang=el --accept-lang=el,en --disable-dev-shm-usage \
    --autoplay-policy=no-user-gesture-required --hide-scrollbars "${LOWMEM[@]}" \
    --window-position=0,0 --window-size="$1,$2" --force-device-scale-factor=1 \
    --user-data-dir=/tmp/chrome "$PAGE_URL" >/dev/null 2>&1 &
  CHROME=$!
}
cleanup() { kill "$CHROME" "$XVFB" 2>/dev/null; exit 0; }
trap cleanup INT TERM

# ffmpeg: εικόνα της οθόνης + σιωπηλός ήχος (το YouTube θέλει κανάλι ήχου)
ffmpeg_cmd() { # $1=W $2=H $3=FPS $4=BITRATE $5=PRESET $6=output…
  local W=$1 H=$2 F=$3 B=$4 P=$5; shift 5
  # Το YouTube θέλει ≥ 24 fps: σε αδύναμο μηχάνημα η οθόνη «φωτογραφίζεται» με F fps
  # και τα καρέ διπλασιάζονται φθηνά σε 30 (OUT_FPS) μετά τη μετατροπή χρώματος.
  local O=${OUT_FPS:-$F}; [ -z "${OUT_FPS:-}" ] && [ "$F" -lt 24 ] && O=30
  local V=()
  # OUT_SIZE (π.χ. 1280x720): η εικόνα μεγαλώνει πριν την κωδικοποίηση, ώστε το YouTube να τη δείχνει σε όλο το player
  local SC=""; [ -n "${OUT_SIZE:-}" ] && SC="scale=${OUT_SIZE/x/:}:flags=bilinear,"
  case "$ENCODER" in
    # ο hardware encoder του Pi δεν γράφει τα στοιχεία της εικόνας (SPS) στην αρχή της ροής FLV: το YouTube έβλεπε τετράγωνο 720x720.
    # Γι' αυτό η ροή του περνά από δεύτερο ffmpeg (send(), -c copy), που τα διαβάζει και τα γράφει σωστά.
    h264_v4l2m2m) V=(-vf "${SC}format=yuv420p,setsar=1,fps=$O" -c:v h264_v4l2m2m -b:v "$B") ;;
    h264_vaapi)   V=(-vaapi_device /dev/dri/renderD128 -vf "fps=$O,format=nv12,hwupload" -c:v h264_vaapi -b:v "$B" -maxrate "$B") ;;
    *)            V=(-vf "${SC}format=yuv420p,fps=$O" -c:v libx264 -preset "$P" -tune zerolatency -b:v "$B" -maxrate "$B" -bufsize "$((${B%k}*2))k") ;;
  esac
  ffmpeg -hide_banner -loglevel error -nostats -progress /tmp/ff.prog \
    -thread_queue_size 512 -f x11grab -video_size "${W}x${H}" -framerate "$F" -draw_mouse 0 -i "$DISPLAY" \
    -f lavfi -i anullsrc=channel_layout=stereo:sample_rate=44100 \
    "${V[@]}" -g $((O*2)) -keyint_min $((O*2)) -sc_threshold 0 \
    -c:a aac -b:a 128k -ar 44100 "$@"
}

cpu_idle() { # % αδρανής CPU κατά τη διάρκεια μιας εντολής
  local a b; read -r _ u n s i w _ </proc/stat; a=($u $n $s $i $w)
  "$@"
  read -r _ u n s i w _ </proc/stat; b=($u $n $s $i $w)
  local tot=0 k; for k in 0 1 2 3 4; do tot=$((tot + b[k] - a[k])); done
  echo $(( tot > 0 ? 100 * (b[3] - a[3]) / tot : 0 ))
}

# Δοκιμή ενός προφίλ: 40΄΄ κωδικοποίηση σε /dev/null με το dashboard να τρέχει.
# Περνάει αν το ffmpeg κρατά ρυθμό (speed ≥ 0.97) και μένει ≥ 15% CPU για τα κινούμενα γραφικά.
bench_one() { # $1=W $2=H $3=FPS $4=PRESET
  local W=$1 H=$2 F=$3 P=$4 B; B=$(rate_for "$H" "$F")
  start_screen "${W}x${H}"; start_browser "$W" "$H"; sleep 20
  local prog=/tmp/bench.prog idle speed
  rm -f "$prog"
  idle=$(cpu_idle ffmpeg_cmd "$W" "$H" "$F" "$B" "$P" -t 40 -progress "$prog" -f null - 2>/dev/null)
  speed=$(grep -o 'speed=[ 0-9.]*' "$prog" 2>/dev/null | tail -1 | tr -dc '0-9.')
  speed=${speed:-0}
  local ok=0
  awk -v s="$speed" 'BEGIN{exit !(s>=0.97)}' && [ "$idle" -ge 15 ] && ok=1
  log "  ${W}x${H}@${F} $(encname "$P") → speed ${speed}x, CPU ελεύθερη ${idle}% $([ $ok = 1 ] && echo ✔ || echo ✘)"
  return $((1 - ok))
}

choose_profile() {
  if [ "$PROFILE" != auto ]; then
    W=${PROFILE%x*}; H=${PROFILE#*x}; H=${H%@*}; FPS=${PROFILE#*@}; PRESET="${PRESET:-veryfast}"; return
  fi
  if [ -n "${WIDTH:-}" ] && [ -n "${HEIGHT:-}" ]; then
    W=$WIDTH; H=$HEIGHT; FPS="${FPS:-30}"; PRESET="${PRESET:-veryfast}"; return
  fi
  log "Μέτρηση: ποια ανάλυση/fps αντέχει το μηχάνημα (περίπου 1 λεπτό ανά δοκιμή)…"
  local c
  # από το καλύτερο προς τα κάτω· το πρώτο που περνά κρατιέται
  for c in "1920 1080 30 veryfast" "1920 1080 30 superfast" "1920 1080 30 ultrafast" \
           "1920 1080 25 ultrafast" "1600 900 30 ultrafast" "1280 720 30 ultrafast" \
           "1280 720 25 ultrafast" "1280 720 20 ultrafast" "960 540 15 ultrafast" "854 480 10 ultrafast"; do
    set -- $c
    [ "$ENCODER" != libx264 ] && [ "$4" != veryfast ] && continue   # hardware: η ταχύτητα δεν εξαρτάται από preset
    if bench_one "$1" "$2" "$3" "$4"; then W=$1; H=$2; FPS=$3; PRESET=${PRESET:-$4}; return; fi
  done
  W=854; H=480; FPS=10; PRESET=ultrafast
  log "Κανένα προφίλ δεν πέρασε· μένω στο χαμηλότερο 854x480@10 (το μηχάνημα είναι πολύ αργό για ομαλή εικόνα)."
}

choose_profile
BITRATE="${BITRATE:-$(rate_for "$H" "$FPS")}"
log "Επιλογή: ${W}x${H} @ ${FPS} fps · ${BITRATE} · $(encname "$PRESET")"

# στα 720p και κάτω τα μικρά κείμενα μεγαλώνουν (?tv=720)
if [ "$H" -le 900 ] && [[ "$PAGE_URL" != *tv=720* ]]; then
  [[ "$PAGE_URL" == *\?* ]] && PAGE_URL="$PAGE_URL&tv=720" || PAGE_URL="$PAGE_URL?tv=720"
fi

if [ "$MODE" = bench ]; then
  echo "PROFILE=${W}x${H}@${FPS}  PRESET=${PRESET}  ENCODER=${ENCODER}  BITRATE=${BITRATE}"
  cleanup
fi

: "${STREAM_KEY:?Βάλε το STREAM_KEY (YouTube Studio → Go live → Stream key)}"
# RTMPS (κρυπτογραφημένο)· αν αποτύχει 2 φορές στη σειρά, περνά σε απλό RTMP (π.χ. Raspberry Pi 2/3)
RTMP_URL="${RTMP_URL:-rtmps://a.rtmps.youtube.com/live2}"
FAILS=0
mask() { sed -u "s/${STREAM_KEY}/****/g"; }   # το key δεν γράφεται ποτέ στο log

start_screen "${W}x${H}"
start_browser "$W" "$H"
sleep 20   # να φορτώσουν τα δεδομένα πριν ξεκινήσει η μετάδοση
while true; do
  # ο browser μένει ανοιχτός· ξαναξεκινά μόνο αν έχει κλείσει (π.χ. έλλειψη μνήμης)
  # αν έπεσε η εικονική οθόνη, ξαναξεκινά μαζί με τον browser
  if ! kill -0 "$XVFB" 2>/dev/null; then
    log "Η εικονική οθόνη έκλεισε· ξεκινά ξανά"; start_screen "${W}x${H}"; kill "$CHROME" 2>/dev/null; CHROME=""
  fi
  if [ -z "$CHROME" ] || ! kill -0 "$CHROME" 2>/dev/null; then
    log "Ο browser έκλεισε· ξεκινά ξανά"; start_browser "$W" "$H"; sleep 20
  fi
  log "Μετάδοση: $PAGE_URL"
  T0=$(date +%s)
  # REFRESH_H: κάθε τόσες ώρες νέο ξεκίνημα browser + ffmpeg (σε αδύναμο Pi ο ρυθμός πέφτει σιγά-σιγά)
  DUR=(); [ "${REFRESH_H:-0}" -gt 0 ] && DUR=(-t $(( REFRESH_H * 3600 )))
  if [ "$ENCODER" = h264_v4l2m2m ]; then
    # hardware encoder → MPEG-TS → δεύτερο ffmpeg (αντιγραφή χωρίς κωδικοποίηση) → FLV με σωστή κεφαλίδα
    { ffmpeg_cmd "$W" "$H" "$FPS" "$BITRATE" "$PRESET" "${DUR[@]}" -f mpegts pipe:1 2>/tmp/ff1.err \
      | ffmpeg -hide_banner -loglevel error -i pipe:0 -c copy -f flv "${RTMP_URL}/${STREAM_KEY}"; } 2>&1 | mask
    tail -n 5 /tmp/ff1.err 2>/dev/null | mask
  else
    ffmpeg_cmd "$W" "$H" "$FPS" "$BITRATE" "$PRESET" "${DUR[@]}" -f flv "${RTMP_URL}/${STREAM_KEY}" 2>&1 | mask
  fi
  if [ "${REFRESH_H:-0}" -gt 0 ] && [ $(( $(date +%s) - T0 )) -ge $(( REFRESH_H * 3600 - 60 )) ]; then
    log "Προγραμματισμένη ανανέωση browser"; kill "$CHROME" 2>/dev/null; sleep 1
    continue
  fi
  if [ $(( $(date +%s) - T0 )) -lt 30 ]; then FAILS=$((FAILS + 1)); else FAILS=0; fi
  if [ "$FAILS" -ge 2 ] && [[ "$RTMP_URL" == rtmps://* ]]; then
    RTMP_URL="rtmp://a.rtmp.youtube.com/live2"; FAILS=0
    log "Το RTMPS δεν συνδέεται· περνάω σε απλό RTMP"
  fi
  # γρήγορη επανασύνδεση (2΄΄), ώστε το YouTube να συνεχίσει την ίδια μετάδοση· πιο αργά αν αποτυγχάνει συνέχεια
  W8=$(( FAILS > 0 ? 10 : 2 ))
  log "Η σύνδεση κόπηκε· νέα προσπάθεια σε ${W8}΄΄"
  sleep "$W8"
done
