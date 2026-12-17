# Image bersama untuk service API dan worker BullMQ.
FROM node:24-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates openssl \
  && rm -rf /var/lib/apt/lists/* \
  && npm install -g pnpm@12.26.0

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json

RUN pnpm install --frozen-lockfile --filter api...

COPY apps/api apps/api

# Prisma config membutuhkan DATABASE_URL saat generate; nilai ini tidak dipakai
# untuk koneksi karena generate hanya menghasilkan client.
ENV DATABASE_URL="postgresql://kainflow:kainflow@db:5432/kainflow?schema=public"

RUN pnpm --filter api db:generate \
  && pnpm --filter api build

WORKDIR /app/apps/api

EXPOSE 3001

CMD ["node", "dist/main"]
