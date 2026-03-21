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
ENV NEXT_PUBLIC_ENABLE_AUDIO_MODE=$NEXT_PUBLIC_ENABLE_AUDIO_MODE
ENV NEXT_PUBLIC_ENABLE_VIDEO_MODE=$NEXT_PUBLIC_ENABLE_VIDEO_MODE

RUN npx prisma generate
RUN npm run build

# ---- Stage 3: Production runner ----
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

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
# Copy generated Prisma client (needed at runtime)
COPY --from=build /app/src/generated ./src/generated
# Copy node_modules for Prisma CLI (migrate deploy)
COPY --from=build /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=build /app/node_modules/prisma ./node_modules/prisma

USER nextjs

EXPOSE 3000

CMD ["node", "server.js"]
