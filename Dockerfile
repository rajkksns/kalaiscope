FROM node:22-alpine
WORKDIR /app

ARG RELEASE_TAG=v1.6.6
ARG TARBALL_SHA256=80100b71075731486249dadbfe08c259899e08dd4cb20c9e971fe9325575b21d
ENV KALAISCOPE_RELEASE=${RELEASE_TAG}

RUN apk add --no-cache libc6-compat cairo pango jpeg giflib librsvg ttf-dejavu fontconfig curl tar && \
    echo "Fetching KalaiScope ${RELEASE_TAG} (${TARBALL_SHA256})" && \
    curl -fsSL "https://github.com/rajkksns/kalaiscope/releases/download/${RELEASE_TAG}/kalaiscope-standalone-alpine.tar.gz" -o /tmp/bundle.tar.gz && \
    echo "${TARBALL_SHA256}  /tmp/bundle.tar.gz" | sha256sum -c - && \
    tar -xzf /tmp/bundle.tar.gz -C /app && \
    rm -f /tmp/bundle.tar.gz && \
    mkdir -p /app/data && \
    chown -R node:node /app

COPY --chown=node:node openmaic.render.yml /app/openmaic.yml

USER node
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=10000 \
    OPENMAIC_CONFIG=/app/openmaic.yml \
    TRUST_PROXY_HEADERS=true \
    KALAISCOPE_ACCESS_EPOCH=2026-12-28-v2 \
    OPENMAIC_ENABLE_PI_NATIVE_CHILD_RUNTIME=true \
    OPENMAIC_ENABLE_PI_NATIVE_CHILD_SPOTLIGHT=true \
    OPENMAIC_PBL_V3_WHITEBOARD=true \
    PARALLEL_SCENE_CONCURRENCY=2 \
    PG_POOL_MAX=4

EXPOSE 10000
CMD ["node", "--experimental-async-context-frame", "--max-old-space-size=384", "server.js"]
