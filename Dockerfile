FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node server.mjs guest-service.mjs state.mjs sample.mjs ./
COPY --chown=node:node public/ ./public/
ENV WEDDING_INGRESS=1 PORT=8099 WEDDING_GUEST_PORT=8100 WEDDING_DATA_DIR=/data
CMD ["node", "server.mjs"]
