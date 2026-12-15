FROM node:22-alpine
WORKDIR /app
# release-stamp: v1.6.3-free-llm-sharding-20261215c

RUN apk add --no-cache libc6-compat cairo pango jpeg giflib librsvg ttf-dejavu fontconfig curl tar && \
    curl -fsSL https://github.com/rajkksns/kalaiscope/releases/download/v1.6.3/kalaiscope-standalone-alpine.tar.gz | tar -xz -C /app && \
    mkdir -p /app/data && \
    chown -R node:node /app

COPY --chown=node:node openmaic.render.yml /app/openmaic.yml

USER node
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=10000 \
    OPENMAIC_CONFIG=/app/openmaic.yml \
    TRUST_PROXY_HEADERS=true \
    OPENMAIC_ENABLE_PI_NATIVE_CHILD_RUNTIME=true \
    OPENMAIC_ENABLE_PI_NATIVE_CHILD_SPOTLIGHT=true \
    OPENMAIC_PBL_V3_WHITEBOARD=true \
    PARALLEL_SCENE_CONCURRENCY=2

EXPOSE 10000
CMD ["node", "--experimental-async-context-frame", "--max-old-space-size=384", "server.js"]
