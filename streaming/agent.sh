#!/bin/bash
# Agent του pi-server: τρέχει κάθε λεπτό (systemd timer, streaming/install-agent.sh).
#  1. Φέρνει την τελευταία έκδοση από το GitHub (main).
#  2. Αν άλλαξαν οι ρυθμίσεις (streaming/pi.env) ή το stream.sh, ή αν λείπει το container, ξαναφτιάχνει το energy-live.
#  3. Εκτελεί μία φορά την εντολή του streaming/pi-cmd (γραμμή 1: αριθμός, γραμμή 2: restart | recreate | rebuild | reboot | none).
#  4. Στέλνει την κατάσταση (container, log, CPU, θερμοκρασία) στο https://www.apolloproject.tech/api/pi-status.
# Το stream key διαβάζεται από το ~/.apollo-stream.env και δεν φεύγει ποτέ από το Pi (ούτε στο log, ούτε στην κατάσταση).
set -u
REPO="$HOME/apolloproject.tech"; STATE="$HOME/.apollo-agent"; NAME=energy-live
mkdir -p "$STATE"
# shellcheck disable=SC1091
. "$HOME/.apollo-stream.env"
cd "$REPO" || exit 1
git fetch -q origin main 2>/dev/null && git reset -q --hard origin/main
COMMIT=$(git rev-parse --short HEAD)
MSG=""

recreate() {
  docker rm -f "$NAME" >/dev/null 2>&1
  local args=() line
  while IFS= read -r line; do
    [[ "$line" =~ ^[A-Z_]+=.+ ]] && args+=(-e "$line")
  done < streaming/pi.env
  local dev=(); [ -e /dev/video11 ] && dev=(--device /dev/video11)
  docker run -d --restart unless-stopped --name "$NAME" --shm-size=256m "${dev[@]}" \
    -v "$REPO/streaming/stream.sh:/stream.sh:ro" "${args[@]}" -e STREAM_KEY="$STREAM_KEY" apollo-stream >/dev/null \
    && MSG="$MSG ξαναφτιάχτηκε το container;" || MSG="$MSG ΑΠΟΤΥΧΙΑ docker run;"
}

H=$(cat streaming/pi.env streaming/stream.sh | sha256sum | cut -c1-16)
if ! docker image inspect apollo-stream >/dev/null 2>&1; then
  (cd streaming && docker build -q -t apollo-stream . >/dev/null) && MSG="$MSG build OK;" || MSG="$MSG ΑΠΟΤΥΧΙΑ build;"
fi
if [ "$H" != "$(cat "$STATE/hash" 2>/dev/null)" ] || ! docker ps -a --format '{{.Names}}' | grep -qx "$NAME"; then
  recreate; echo "$H" > "$STATE/hash"
fi

if [ -f streaming/pi-cmd ]; then
  ID=$(sed -n 1p streaming/pi-cmd); ACT=$(sed -n 2p streaming/pi-cmd)
  if [ -n "$ID" ] && [ "$ID" != "$(cat "$STATE/cmd" 2>/dev/null)" ]; then
    echo "$ID" > "$STATE/cmd"
    case "$ACT" in
      restart)  docker restart "$NAME" >/dev/null && MSG="$MSG εντολή $ID: restart;" ;;
      recreate) recreate; MSG="$MSG εντολή $ID: recreate;" ;;
      rebuild)  (cd streaming && docker build -q -t apollo-stream . >/dev/null) && recreate; MSG="$MSG εντολή $ID: rebuild;" ;;
      reboot)   MSG="$MSG εντολή $ID: reboot;"; sudo -n /sbin/reboot ;;
    esac
  fi
fi

# κατάσταση → site (χωρίς το key)
LOG=$(docker logs --tail 40 "$NAME" 2>&1 | sed "s/${STREAM_KEY}/****/g")
STATS=$(docker stats --no-stream --format '{{.CPUPerc}} {{.MemUsage}} {{.NetIO}}' "$NAME" 2>/dev/null)
STATUS=$(docker inspect -f '{{.State.Status}} since {{.State.StartedAt}}' "$NAME" 2>/dev/null)
TEMP=$(vcgencmd measure_temp 2>/dev/null | tr -dc '0-9.')
# ρυθμός του ffmpeg (fps, bitrate, speed): αν speed < 1, το Pi δεν προλαβαίνει και το YouTube «κολλάει»
PROG=$(docker exec "$NAME" sh -c 'tail -n 14 /tmp/ff.prog 2>/dev/null' | grep -E '^(frame|fps|bitrate|total_size|drop_frames|dup_frames|speed)=' | tr '\n' ' ')
export LOG STATS STATUS TEMP COMMIT MSG PROG
python3 - <<'PY' | curl -s -m 20 -X POST -H 'Content-Type: application/json' --data @- https://www.apolloproject.tech/api/pi-status >/dev/null
import json, os, time
up = float(open('/proc/uptime').read().split()[0])
mem = {l.split(':')[0]: int(l.split()[1]) for l in open('/proc/meminfo') if l.split(':')[0] in ('MemTotal', 'MemAvailable')}
print(json.dumps({'host': os.uname().nodename, 'at': int(time.time() * 1000), 'commit': os.environ['COMMIT'], 'msg': os.environ['MSG'].strip(),
  'container': os.environ['STATUS'], 'ffmpeg': os.environ['PROG'], 'stats': os.environ['STATS'], 'temp': os.environ['TEMP'], 'load': open('/proc/loadavg').read().split()[:3],
  'uptimeH': round(up / 3600, 1), 'memMB': {k: v // 1024 for k, v in mem.items()}, 'log': os.environ['LOG'].splitlines()[-40:]}))
PY
