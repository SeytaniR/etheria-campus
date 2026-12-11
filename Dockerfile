# syntax=docker/dockerfile:1
# Multi-stage Dockerfile compatível com linux/arm64 (Oracle Cloud Ampere A1) e linux/amd64.

FROM node:20-bookworm-slim AS builder

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/server/package.json apps/server/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/database/prisma packages/database/prisma

RUN npm ci

COPY packages packages
COPY apps/server apps/server

RUN npx prisma generate --schema=packages/database/prisma/schema.prisma \
  && npm run build:packages \
  && npm --workspace=@etheria/server run build

FROM node:20-bookworm-slim AS runtime

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates curl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV NODE_ENV=production \
    PORT=4000 \
    HOME=/tmp

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/package-lock.json ./package-lock.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/server/package.json ./apps/server/package.json
COPY --from=builder /app/apps/server/dist ./apps/server/dist
COPY --from=builder /app/apps/server/public ./apps/server/public

RUN mkdir -p \
    /app/apps/server/cache/mcrework \
    /app/apps/server/public/assets/maps/uploaded \
    /app/apps/server/public/play/assets/events/uploaded \
    /app/apps/server/public/play/assets/shop/uploaded \
    /app/packages/database/snapshots \
  && chmod -R a+rX /app

EXPOSE 4000

CMD ["node", "apps/server/dist/index.js"]
