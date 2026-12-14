FROM node:22-alpine
WORKDIR /app

RUN apk add --no-cache libc6-compat cairo pango jpeg giflib librsvg curl tar && \
    curl -fsSL https://github.com/rajkksns/kalaiscope/releases/download/v1.6.3/kalaiscope-standalone-alpine.tar.gz | tar -xz -C /app && \
    mkdir -p /app/data && \
    chown -R node:node /app

COPY --chown=node:node openmaic.render.yml /app/openmaic.yml

USER node
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=10000 \
    OPENMAIC_CONFIG=/app/openmaic.yml \
    TRUST_PROXY_HEADERS=true

EXPOSE 10000
CMD ["node", "--experimental-async-context-frame", "--max-old-space-size=384", "server.js"]
