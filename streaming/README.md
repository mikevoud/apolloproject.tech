# 24/7 YouTube live των dashboards (Raspberry Pi / pi-server)

Ένας «αόρατος» browser (Chromium + Xvfb) ανοίγει τη σελίδα `stream.html`. Αυτή δείχνει εναλλάξ, με ομαλή μετάβαση, τα τρία dashboards ενέργειας:
**Ενέργεια της Ελλάδας → Το ρεύμα της Ελλάδας σε αριθμούς → Ο ήλιος της Ελλάδας → Ενέργεια στην Ευρώπη → Η Ελλάδα στην Ευρώπη**, 4 λεπτά το καθένα (κύκλος 20 λεπτά). Τα dashboards του δικού μου συστήματος (live, κέρδη) δεν μπαίνουν στο stream.
Το ffmpeg στέλνει την εικόνα στο YouTube.

**Ανάλυση και fps:** με το `PROFILE=auto` (προεπιλογή) το script μετράει πρώτα το μηχάνημα. Μετά κρατά το καλύτερο προφίλ που αντέχει, από **1920×1080 @ 30 fps** και κάτω.

| Μηχάνημα | Τι να περιμένεις |
|---|---|
| Oracle Cloud Always Free (Ampere, 4 OCPU / 24 GB, δωρεάν) | 1080p30 άνετα, ακόμα και 2–3 streams |
| Raspberry Pi 5 (4–8 GB) | περίπου 1080p25–30, θέλει ανεμιστήρα (δεν έχει hardware encoder) |
| Raspberry Pi 4 (4 GB) | 720p25–30, hardware encoder `h264_v4l2m2m` |
| Raspberry Pi 2B / 3 (1 GB) | δοκιμασμένο σε 2B: **768×432**, λήψη 6 fps, έξοδος 24 fps (`PROFILE=768x432@6`, `OUT_FPS=24`, `REFRESH_H=3`, `RTMP_URL=rtmp://a.rtmp.youtube.com/live2`, hardware encoder). Οι κινήσεις είναι αραιές αλλά το YouTube παίζει ομαλά |

**Το stream key δεν μπαίνει ποτέ σε αρχείο του repo.** Δίνεται μόνο στην εντολή `docker run`.

## 1. Stream key στο YouTube
YouTube Studio → Create → Go live → Stream → **Stream key** → Create new stream key (π.χ. «Ενέργεια Ελλάδας»).
Ρυθμίσεις του live: **Auto-start** ενεργό (για να ξεκινά μόνο του), **Allow embedding** ενεργό, latency **Normal**.

## Εναλλακτικά: server στο Oracle Cloud (δωρεάν, προτείνεται αντί για Pi 2B)
1. Λογαριασμός στο <https://cloud.oracle.com/free> (θέλει κάρτα για επιβεβαίωση· τα Always Free δεν χρεώνονται). Home region: Frankfurt, Amsterdam ή Milan.
2. Compute → Instances → Create instance: Image **Ubuntu 24.04 (aarch64)**, Shape **Ampere VM.Standard.A1.Flex, 4 OCPU / 24 GB**, «Generate a key pair» → κατέβασε το private key.
3. Σύνδεση: `ssh -i oracle.key ubuntu@<PUBLIC_IP>` και μετά τα βήματα 2–4 όπως για το Pi (χωρίς `--device /dev/video11`).

## 2. Docker στο Pi (μία φορά)
Pi 4/5: Raspberry Pi OS **64-bit** (`uname -m` = `aarch64`). Pi 2B: μόνο 32-bit (`armv7l`), δουλεύει αλλά αργά. Εκεί βάλε `--shm-size=256m` αντί για `1g`.
```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER && newgrp docker
git clone https://github.com/mikevoud/apolloproject.tech
cd apolloproject.tech/streaming
docker build -t apollo-stream .
```

## 3. Μέτρηση: τι αντέχει το Pi (προαιρετικό, ~1–8 λεπτά)
```bash
docker run --rm --shm-size=1g --device /dev/video11 -e MODE=bench apollo-stream
```
Στο τέλος γράφει π.χ. `PROFILE=1920x1080@30  PRESET=superfast …`.
- Στο Pi 5 βγάλε το `--device /dev/video11`.
- Αν δεν θες να γίνεται η μέτρηση σε κάθε εκκίνηση, βάλε αυτή την τιμή ως `-e PROFILE=...` στο βήμα 4.

## 4. Εκκίνηση του stream
```bash
docker run -d --restart unless-stopped --name energy-live --shm-size=1g \
  --device /dev/video11 \
  -e STREAM_KEY='ΤΟ-KEY-ΣΟΥ' \
  apollo-stream
```
- Στο Pi 5 βγάλε τη γραμμή `--device /dev/video11`.
- Το stream ξεκινά ξανά μόνο του αν πέσει η σύνδεση ή αν γίνει επανεκκίνηση του Pi.
- Με το προεπιλεγμένο `PROFILE=auto` η πρώτη εκκίνηση κάνει τη μέτρηση (1–8 λεπτά) πριν βγει στον αέρα.

Επιλογές (με `-e`):
| Μεταβλητή | Τι κάνει |
|---|---|
| `PROFILE=1920x1080@30` | σταθερή ανάλυση/fps, χωρίς μέτρηση |
| `PAGE_URL=...` | άλλη σελίδα. Για άλλη σειρά ή διάρκεια: `https://www.apolloproject.tech/stream.html?p=greece_energy,europe_energy&min=6`. Για αγγλικά πρόσθεσε `&lang=en` |
| `BITRATE=8000k` | αλλιώς 6000k στα 1080p30, 3000k στα 720p30 |
| `ENCODER=libx264` | αν ο hardware encoder του Pi 4 δείχνει πρόβλημα |
| `OUT_SIZE=1280x720` | η εικόνα μεγαλώνει πριν σταλεί, ώστε στο YouTube να γεμίζει το player (Pi 2B: με `PROFILE=768x432@6` και `ENCODER=h264_v4l2m2m`) |
| `-v ~/apolloproject.tech/streaming/stream.sh:/stream.sh:ro` | (στο `docker run`) χρησιμοποιεί το `stream.sh` του φακέλου, άρα μετά από `git pull` αρκεί νέο `docker run`, χωρίς `docker build` |

Για τρία **ξεχωριστά** streams (τρία κανάλια live), τρέξε τρία containers. Το καθένα θέλει δικό του key και `PAGE_URL`, π.χ. `.../greece_numbers.html`.
Σε Pi αυτό χωράει μόνο σε χαμηλότερη ανάλυση, π.χ. `PROFILE=1280x720@25`.

## 5. Έλεγχος
Στο Pi 2B, τα πρώτα 1–3 λεπτά μετά την εκκίνηση το YouTube μπορεί να δείχνει **λευκή εικόνα**, όσο ο browser φορτώνει την πρώτη σελίδα. Είναι φυσιολογικό. Με `-e ENCODER=h264_v4l2m2m` (hardware encoder, θέλει `/dev/video11`) η CPU πέφτει από ~350 % σε ~160–250 %.
```bash
docker logs --tail 30 energy-live   # δείχνει το προφίλ που διάλεξε και αν μεταδίδει
docker stats energy-live            # CPU / μνήμη
vcgencmd measure_temp               # θερμοκρασία Pi: να μένει κάτω από ~75 °C
```

## Αλλαγές / σταμάτημα
```bash
docker rm -f energy-live                                    # σταματά το stream
cd ~/apolloproject.tech && git pull && cd streaming && docker build -t apollo-stream .   # νέα έκδοση
```
Οι αλλαγές στις σελίδες του site φαίνονται αυτόματα, γιατί το stream φορτώνει τις σελίδες από το apolloproject.tech.

## Agent: έλεγχος του Pi από το GitHub (προτείνεται)
Μία φορά στο Pi:
```bash
cd ~/apolloproject.tech && git pull && bash streaming/install-agent.sh
```
Ζητά το stream key (μένει μόνο στο `~/.apollo-stream.env`) και βάζει τον agent (`streaming/agent.sh`) να τρέχει κάθε λεπτό:
- αλλαγή στο `streaming/pi.env` (encoder, ανάλυση, σελίδα) ή στο `stream.sh` στο GitHub → το Pi ξαναφτιάχνει μόνο του το container·
- εντολή μίας φοράς στο `streaming/pi-cmd` (γραμμή 1 νέος αριθμός, γραμμή 2 `restart` / `recreate` / `rebuild` / `reboot`)·
- κατάσταση (container, log, CPU, θερμοκρασία) στο `https://www.apolloproject.tech/api/pi-status`.
Έλεγχος στο Pi: `journalctl -u apollo-agent -n 30` · σταμάτημα: `sudo systemctl disable --now apollo-agent.timer`.
