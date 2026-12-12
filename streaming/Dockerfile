FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      chromium xvfb ffmpeg fonts-noto-core fonts-noto-color-emoji ca-certificates tzdata \
    && rm -rf /var/lib/apt/lists/*
ENV TZ=Europe/Athens
COPY stream.sh /stream.sh
RUN chmod +x /stream.sh
CMD ["/stream.sh"]
