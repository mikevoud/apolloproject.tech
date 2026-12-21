#!/bin/bash
# Μία φορά στο pi-server:   cd ~/apolloproject.tech && git pull && bash streaming/install-agent.sh
# Ζητά το stream key (δεν φαίνεται όσο το γράφεις), το κρατά στο ~/.apollo-stream.env (μόνο για τον χρήστη)
# και βάζει τον agent να τρέχει κάθε λεπτό (systemd). Μετά οι αλλαγές του stream γίνονται από το GitHub.
set -e
U=$(id -un); REPO="$HOME/apolloproject.tech"
if [ ! -s "$HOME/.apollo-stream.env" ]; then
  read -r -s -p "Stream key του YouTube: " KEY; echo
  umask 077; printf 'STREAM_KEY=%q\n' "$KEY" > "$HOME/.apollo-stream.env"
fi
chmod 600 "$HOME/.apollo-stream.env"; chmod +x "$REPO/streaming/agent.sh"
sudo tee /etc/systemd/system/apollo-agent.service >/dev/null <<UNIT
[Unit]
Description=apolloproject.tech stream agent
After=network-online.target docker.service
Wants=network-online.target
[Service]
Type=oneshot
User=$U
ExecStart=/bin/bash $REPO/streaming/agent.sh
TimeoutStartSec=45min
UNIT
sudo tee /etc/systemd/system/apollo-agent.timer >/dev/null <<UNIT
[Unit]
Description=apolloproject.tech stream agent, κάθε λεπτό
[Timer]
OnBootSec=1min
OnUnitActiveSec=1min
[Install]
WantedBy=timers.target
UNIT
# ο agent μπορεί να κάνει επανεκκίνηση του Pi μόνο με την εντολή reboot (χωρίς κωδικό)
echo "$U ALL=(root) NOPASSWD: /sbin/reboot" | sudo tee /etc/sudoers.d/apollo-agent >/dev/null
sudo chmod 440 /etc/sudoers.d/apollo-agent
sudo systemctl daemon-reload
sudo systemctl enable --now apollo-agent.timer
sudo systemctl start apollo-agent.service || true
echo "Έτοιμο. Κατάσταση: systemctl status apollo-agent.timer · log: journalctl -u apollo-agent -n 30"
