# ==============================================================================
# ANGELOFBKM STUDIO — Unified 24/7 Website + Discord Management Bot Docker Image
# Runs Next.js 15 + Full Discord.js v14 Bot + Express SePay Webhook in ONE container.
# Compatible with Render, Railway, Koyeb, Fly.io, and any Docker VPS.
# ==============================================================================

FROM node:22-bookworm-slim

WORKDIR /app

ENV TZ=Asia/Ho_Chi_Minh
ENV PORT=3000

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# 1. Install Website dependencies (including devDependencies needed for Next.js + Prisma build)
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci

# 2. Install Discord Bot dependencies (including TypeScript + Prisma CLI for build)
COPY discord-bot/package*.json ./discord-bot/
COPY discord-bot/prisma ./discord-bot/prisma
RUN npm --prefix discord-bot install

# 3. Copy source & build BOTH Website and Discord Bot
COPY . .
RUN npx prisma generate \
  && npx next build \
  && npm --prefix discord-bot run build

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "server.mjs"]
