# One image for every stage: Lightsail, ECS Fargate or Kubernetes.

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Background worker: same code, run directly by Node (it understands TypeScript).
# Build with: docker build --target worker .
FROM node:22-alpine AS worker
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
# Migrations and the key generator run from this image too:
#   node src/db/migrate.ts      node scripts/vapid-keys.ts
COPY --chown=node:node drizzle ./drizzle
COPY --chown=node:node scripts ./scripts
LABEL org.opencontainers.image.source="https://github.com/jnprogrammer/chow-run"
USER node
CMD ["node", "src/worker/index.ts"]

# The web app (default target).
FROM node:22-alpine AS run
LABEL org.opencontainers.image.source="https://github.com/jnprogrammer/chow-run"
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:3000/api/healthz || exit 1
CMD ["node", "server.js"]
