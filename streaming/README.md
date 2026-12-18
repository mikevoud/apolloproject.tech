# 24/7 YouTube live των dashboards (Raspberry Pi / pi-server)

Ένας «αόρατος» browser (Chromium + Xvfb) ανοίγει τη σελίδα `stream.html`. Αυτή δείχνει εναλλάξ, με ομαλή μετάβαση, τα τρία dashboards ενέργειας:
**Η ενέργεια της Ελλάδας → Το ρεύμα της Ελλάδας σε αριθμούς → Η Ελλάδα στην Ευρώπη**, 4 λεπτά το καθένα.
Το ffmpeg στέλνει την εικόνα στο YouTube.

**Ανάλυση και fps:** με το `PROFILE=auto` (προεπιλογή) το script μετράει πρώτα το μηχάνημα. Μετά κρατά το καλύτερο προφίλ που αντέχει, από **1920×1080 @ 30 fps** και κάτω.
- **Raspberry Pi 4:** χρησιμοποιεί τον hardware encoder (`h264_v4l2m2m`, έως 1080p30).
- **Raspberry Pi 5:** δεν έχει hardware encoder, άρα το ffmpeg κωδικοποιεί με τον επεξεργαστή (libx264). Θέλει ψύξη (ανεμιστήρα / Active Cooler).

**Το stream key δεν μπαίνει ποτέ σε αρχείο του repo.** Δίνεται μόνο στην εντολή `docker run`.

## 1. Stream key στο YouTube
YouTube Studio → Create → Go live → Stream → **Stream key** → Create new stream key (π.χ. «Ενέργεια Ελλάδας»).
Ρυθμίσεις του live: **Auto-start** ενεργό (για να ξεκινά μόνο του), **Allow embedding** ενεργό, latency **Normal**.

## 2. Docker στο Pi (μία φορά)
Χρειάζεται Raspberry Pi OS **64-bit** (Bookworm). Ο έλεγχος γίνεται με `uname -m`, που πρέπει να δείχνει `aarch64`.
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

Για τρία **ξεχωριστά** streams (τρία κανάλια live), τρέξε τρία containers. Το καθένα θέλει δικό του key και `PAGE_URL`, π.χ. `.../greece_numbers.html`.
Σε Pi αυτό χωράει μόνο σε χαμηλότερη ανάλυση, π.χ. `PROFILE=1280x720@25`.

## 5. Έλεγχος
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
