# 24/7 YouTube live για το greece_energy.html

Η σελίδα ανοίγει σε έναν «αόρατο» browser 1920×1080 και η εικόνα στέλνεται στο YouTube με ffmpeg.
Χρειάζεται ένας υπολογιστής Linux που μένει πάντα ανοιχτός: VPS (π.χ. 2 vCPU / 4 GB), Raspberry Pi 5 ή παλιό PC.

**Το stream key δεν μπαίνει ποτέ σε αρχείο του repo.** Δίνεται μόνο ως μεταβλητή περιβάλλοντος.

```bash
cd streaming
docker build -t apollo-stream .
docker run -d --restart unless-stopped --name greece-live \
  -e STREAM_KEY='ΤΟ-STREAM-KEY-ΣΟΥ' \
  -e PAGE_URL='https://www.apolloproject.tech/greece_energy.html' \
  --shm-size=1g apollo-stream
docker logs -f greece-live      # έλεγχος
```

Για το `apollo_live.html` τρέξε δεύτερο container με άλλο `--name`, άλλο `STREAM_KEY` και
`PAGE_URL='https://www.apolloproject.tech/apollo_live.html'`.

Στο YouTube Studio: Go live → Stream → «Stream latency: Normal», και ενεργό το «Enable DVR» αν θέλεις.
Αν η CPU δεν φτάνει: `-e FPS=15 -e BITRATE=2500k`.
