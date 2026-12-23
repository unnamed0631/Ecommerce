# ── Stage 1: Build ──────────────────────────────────
FROM oven/bun:1.5.0 AS builder

WORKDIR /app

COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile --production

# ── Stage 2: Production ─────────────────────────────
FROM oven/bun:1.5.0-slim AS production

WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules
COPY . .

EXPOSE 8888

CMD ["bun", "run", "server.ts"]
