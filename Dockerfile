FROM node:24-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends chromium-headless-shell fonts-liberation fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*
COPY --chown=node:node server.mjs guest-service.mjs state.mjs sample.mjs pdf-export.mjs ./
COPY --chown=node:node public/ ./public/
ENV WEDDING_INGRESS=1 PORT=8099 WEDDING_GUEST_PORT=8100 WEDDING_DATA_DIR=/data
ENV WEDDING_CHROMIUM_CONTAINER=1
CMD ["node", "server.mjs"]
