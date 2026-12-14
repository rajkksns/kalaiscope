FROM node:22-alpine AS base
RUN apk add --no-cache libc6-compat git && \
    corepack enable && \
    corepack prepare pnpm@10.28.0 --activate
WORKDIR /app

FROM base AS deps
RUN apk add --no-cache python3 build-base g++ cairo-dev pango-dev jpeg-dev giflib-dev librsvg-dev
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/ ./packages/
COPY scripts/ ./scripts/
RUN pnpm install --frozen-lockfile --ignore-scripts

FROM base AS builder
ENV NEXT_PUBLIC_ENABLE_PPTX_IMPORT="true" \
    NEXT_PUBLIC_MAIC_EDITOR_ENABLED="true"
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages ./packages
COPY . .
RUN NODE_OPTIONS=--max-old-space-size=2048 pnpm run build:packages
RUN NODE_OPTIONS=--max-old-space-size=5120 pnpm build

FROM node:22-alpine AS bundle
WORKDIR /bundle
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
