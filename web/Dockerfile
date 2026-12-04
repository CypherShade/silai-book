# Web image: dev stage + standalone production stage [A]
#
#   dev     used by docker-compose.yml (target: dev). Source is bind-mounted,
#           so the image only has to provide node_modules.
#   runner  the default (last) stage: `next build` with output: 'standalone',
#           run as the unprivileged "node" user. This is what CI builds and
#           what Render / Railway run.
#
# No secrets are baked in: every env var is supplied at runtime.

ARG NODE_VERSION=24

# ---------------------------------------------------------------------------
FROM node:${NODE_VERSION}-alpine AS base
# libc6-compat: some native binaries (e.g. Next's SWC) expect glibc symbols.
RUN apk add --no-cache libc6-compat
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# ---------------------------------------------------------------------------
# All dependencies (dev ones too: TypeScript, Tailwind and node-pg-migrate are
# needed to build, migrate and seed). Cached until package*.json changes.
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---------------------------------------------------------------------------
FROM base AS dev
ENV NODE_ENV=development
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN mkdir -p logs .next
EXPOSE 3000
CMD ["npm", "run", "dev"]

# ---------------------------------------------------------------------------
FROM base AS builder
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# public/ is optional in the repo but copied by the runner stage.
RUN mkdir -p public && npm run build

# ---------------------------------------------------------------------------
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    LOG_DIR=/app/logs

COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
RUN mkdir -p /app/logs && chown node:node /app/logs

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://localhost:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]
