# Image de production (serveur Hetzner). Non utilisée par Vercel.
# Build : docker compose build   |   voir docs/HETZNER.md
FROM node:20-bookworm-slim AS base
RUN apt-get update -y \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# --- Dépendances (aussi utilisée pour les migrations Prisma) ---
FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

# --- Migrations : applique seulement les migrations manquantes (jamais de reset) ---
FROM deps AS migrate
CMD ["npx", "prisma", "migrate", "deploy"]

# --- Build de l'application ---
FROM deps AS builder
# Les variables NEXT_PUBLIC_* sont figées dans le code au build.
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_HERO_IMAGE_URL
ARG NEXT_PUBLIC_SYSTEMPAY_PUBLIC_KEY
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_HERO_IMAGE_URL=$NEXT_PUBLIC_HERO_IMAGE_URL \
    NEXT_PUBLIC_SYSTEMPAY_PUBLIC_KEY=$NEXT_PUBLIC_SYSTEMPAY_PUBLIC_KEY \
    BUILD_STANDALONE=1 \
    NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN npm run build

# --- Image finale, minimale ---
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    NEXT_TELEMETRY_DISABLED=1
RUN groupadd --system app && useradd --system --gid app --home /app app
COPY --from=builder --chown=app:app /app/.next/standalone ./
COPY --from=builder --chown=app:app /app/.next/static ./.next/static
COPY --from=builder --chown=app:app /app/public ./public
# Moteur Prisma généré au build (au cas où le traçage ne l'aurait pas copié).
COPY --from=builder --chown=app:app /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=app:app /app/node_modules/@prisma/client ./node_modules/@prisma/client
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/robots.txt').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
