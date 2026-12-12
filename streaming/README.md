# 24/7 YouTube live για τις δύο οθόνες

Κάθε οθόνη ανοίγει σε έναν «αόρατο» browser (Chromium + Xvfb) και η εικόνα στέλνεται στο YouTube με ffmpeg.
Προεπιλογή: **1280×720, 15 fps, 2500 kbps**, ώστε να χωράνε **δύο streams** στο δωρεάν Oracle Cloud (2 OCPU / 12 GB).
Το `?tv=720` στο URL μεγαλώνει τα μικρά κείμενα για να διαβάζονται σε 720p.

**Το stream key δεν μπαίνει ποτέ σε αρχείο του repo.** Δίνεται μόνο στην εντολή `docker run`.

## 1. Δύο stream keys στο YouTube
Κάθε οθόνη θέλει δικό της key. YouTube Studio → Create → Go live → Stream → «Stream key» → **Create new stream key**
(π.χ. «Ελλάδα» και «apolloproject live»). Για να ξεκινούν μόνα τους: στις ρυθμίσεις του live ενεργό το **Auto-start**,
και στο κάθε live **Allow embedding**.

## 2. Server στο Oracle Cloud (Always Free)
1. Λογαριασμός στο <https://cloud.oracle.com/free> (θέλει κάρτα για επιβεβαίωση· τα Always Free δεν χρεώνονται).
   Home region: Frankfurt, Amsterdam ή Milan (ό,τι έχει διαθέσιμο Arm).
2. **Compute → Instances → Create instance**
   - Image: **Canonical Ubuntu 24.04** (aarch64)
   - Shape: **Ampere → VM.Standard.A1.Flex**, **2 OCPU, 12 GB** (όχι περισσότερα: πάνω από το όριο απενεργοποιείται)
   - SSH keys: **Generate a key pair for me** → κατέβασε το **private key** (π.χ. `oracle.key`)
   - Create. Αν βγει «Out of capacity», δοκίμασε άλλο availability domain ή ξανά αργότερα.
3. Σημείωσε το **Public IP** του instance.

## 3. Σύνδεση από τον υπολογιστή (Windows: PowerShell)
```powershell
ssh -i C:\Users\<όνομα>\Downloads\oracle.key ubuntu@<PUBLIC_IP>
```
(Αν παραπονεθεί για δικαιώματα του key: δεξί κλικ στο αρχείο → Ιδιότητες → Ασφάλεια → να έχει πρόσβαση μόνο ο χρήστης σου.)

## 4. Εγκατάσταση (μία φορά)
```bash
sudo apt update && sudo apt -y upgrade
sudo apt -y install docker.io git
sudo usermod -aG docker ubuntu && newgrp docker
git clone https://github.com/mikevoud/apolloproject.tech
cd apolloproject.tech/streaming
docker build -t apollo-stream .
```

## 5. Εκκίνηση των δύο streams
```bash
docker run -d --restart unless-stopped --name greece-live --shm-size=1g \
  -e STREAM_KEY='KEY-ΕΛΛΑΔΑ' \
  -e PAGE_URL='https://www.apolloproject.tech/greece_energy.html?tv=720' \
  apollo-stream

docker run -d --restart unless-stopped --name apollo-live --shm-size=1g \
  -e STREAM_KEY='KEY-APOLLO' \
  -e PAGE_URL='https://www.apolloproject.tech/apollo_live.html?tv=720' \
  apollo-stream
```
Ξεκινούν ξανά μόνα τους αν πέσει η σύνδεση ή γίνει επανεκκίνηση του server.

## 6. Έλεγχος
```bash
docker ps                      # να είναι και τα δύο "Up"
docker logs --tail 30 greece-live
top                            # η CPU (%Cpu us) να μένει κάτω από ~85%
```
Αν η CPU δεν φτάνει: `-e FPS=12` ή `-e PRESET=ultrafast -e BITRATE=3000k`.
Αν περισσεύει: `-e FPS=20` ή `-e WIDTH=1920 -e HEIGHT=1080 -e BITRATE=4500k` (και χωρίς `?tv=720`).

## Αλλαγές / σταμάτημα
```bash
docker rm -f greece-live                         # σταματά το stream
cd ~/apolloproject.tech && git pull && cd streaming && docker build -t apollo-stream .   # νέα έκδοση του kit
```
Οι αλλαγές στις σελίδες του site φαίνονται αυτόματα (ο browser ξαναφορτώνει τη σελίδα όταν ξεκινά ξανά το stream).
