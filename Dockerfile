# ── Stage 1: Build ──────────────────────────────────
FROM oven/bun:1.5.0 AS builder

WORKDIR /app

COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache bun install --frozen-lockfile

COPY . .

ARG VITE_BACK_END_API=/api
ENV VITE_BACK_END_API=$VITE_BACK_END_API
ARG VITE_DEMO_MODE=true
ENV VITE_DEMO_MODE=$VITE_DEMO_MODE
ARG VITE_PAYPAL_CLIENT_ID=
ENV VITE_PAYPAL_CLIENT_ID=$VITE_PAYPAL_CLIENT_ID
ARG VITE_DEFAULT_PFP=/assets/main.jpg
ENV VITE_DEFAULT_PFP=$VITE_DEFAULT_PFP
ARG VITE_SITE_URL=https://shop.unnamed.codes
ENV VITE_SITE_URL=$VITE_SITE_URL

RUN bun run build

# ── Stage 2: Serve ──────────────────────────────────
FROM nginx:alpine AS production

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
