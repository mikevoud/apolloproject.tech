FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      chromium xvfb ffmpeg fonts-noto-core fonts-noto-color-emoji ca-certificates tzdata \
    && rm -rf /var/lib/apt/lists/*
# χωρίς την ερώτηση «Μετάφραση με Google» πάνω δεξιά
RUN mkdir -p /etc/chromium/policies/managed \
    && echo '{"TranslateEnabled": false}' > /etc/chromium/policies/managed/no-translate.json
ENV TZ=Europe/Athens
COPY stream.sh /stream.sh
RUN chmod +x /stream.sh
CMD ["/stream.sh"]
