# ---- Stage 1: Install dependencies ----
FROM node:22-alpine AS deps
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

# ---- Stage 2: Build the application ----
FROM node:22-alpine AS build
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# NEXT_PUBLIC_ vars must be set at build time to be inlined into client JS
ARG NEXT_PUBLIC_ENABLE_AUDIO_MODE=false
ARG NEXT_PUBLIC_ENABLE_VIDEO_MODE=false
ARG NEXT_PUBLIC_TTS_PROVIDER=stub
ARG NEXT_PUBLIC_TTS_VOICE=coral
ARG NEXT_PUBLIC_AVATAR_PROVIDER=stub
ARG APP_VERSION=development
ENV NEXT_PUBLIC_ENABLE_AUDIO_MODE=$NEXT_PUBLIC_ENABLE_AUDIO_MODE
ENV NEXT_PUBLIC_ENABLE_VIDEO_MODE=$NEXT_PUBLIC_ENABLE_VIDEO_MODE
ENV NEXT_PUBLIC_TTS_PROVIDER=$NEXT_PUBLIC_TTS_PROVIDER
ENV NEXT_PUBLIC_TTS_VOICE=$NEXT_PUBLIC_TTS_VOICE
ENV NEXT_PUBLIC_AVATAR_PROVIDER=$NEXT_PUBLIC_AVATAR_PROVIDER
ENV APP_VERSION=$APP_VERSION

RUN npx prisma generate
RUN npm run build

# ---- Stage 3: Production runner ----
FROM node:22-alpine AS runner
WORKDIR /app

ARG NEXT_PUBLIC_ENABLE_AUDIO_MODE=false
ARG NEXT_PUBLIC_ENABLE_VIDEO_MODE=false
ARG NEXT_PUBLIC_TTS_PROVIDER=stub
ARG NEXT_PUBLIC_TTS_VOICE=coral
ARG NEXT_PUBLIC_AVATAR_PROVIDER=stub
ARG APP_VERSION=development
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
ENV NEXT_PUBLIC_ENABLE_AUDIO_MODE=$NEXT_PUBLIC_ENABLE_AUDIO_MODE
ENV NEXT_PUBLIC_ENABLE_VIDEO_MODE=$NEXT_PUBLIC_ENABLE_VIDEO_MODE
ENV NEXT_PUBLIC_TTS_PROVIDER=$NEXT_PUBLIC_TTS_PROVIDER
ENV NEXT_PUBLIC_TTS_VOICE=$NEXT_PUBLIC_TTS_VOICE
ENV NEXT_PUBLIC_AVATAR_PROVIDER=$NEXT_PUBLIC_AVATAR_PROVIDER
ENV APP_VERSION=$APP_VERSION

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy standalone server
COPY --from=build /app/.next/standalone ./
# Copy static assets
COPY --from=build /app/.next/static ./.next/static
# Copy public directory
COPY --from=build /app/public ./public

# Copy Prisma schema + migrations (needed for prisma migrate deploy)
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/prisma.config.ts ./prisma.config.ts
# Copy generated Prisma client (needed at runtime)
COPY --from=build /app/src/generated ./src/generated
COPY scripts/container-entrypoint.sh /app/container-entrypoint.sh
RUN chmod 755 /app/container-entrypoint.sh

USER nextjs

EXPOSE 3000

ENTRYPOINT ["/app/container-entrypoint.sh"]
CMD ["node", "server.js"]
