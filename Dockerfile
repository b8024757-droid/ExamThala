# =============================================================================
# ExamThala Frontend — Production Multi-Stage Dockerfile
# Builds the React 19 + Vite bundle strictly targeting the real Spring Boot
# backend (same-origin /api/ proxy by default, or VITE_API_BASE_URL at build).
# Zero AI Studio mock API code is included in the image.
# =============================================================================

# --- Stage 1: Build static SPA bundle ----------------------------------------
FROM node:22-bookworm-slim AS build

WORKDIR /app

# Optional override for cross-origin API deployments; leave empty for same-origin /api proxy
ARG VITE_API_BASE_URL=""
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html tsconfig.json vite.config.ts ./
COPY src/ src/

RUN npm run lint && npm run build \
    && test ! -d dist/backend \
    && test ! -d dist/references

# --- Stage 2: Unprivileged Nginx static host + /api reverse proxy ------------
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

COPY --chown=nginx:nginx docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build --chown=nginx:nginx /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]
