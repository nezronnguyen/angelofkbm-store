# ANGELOFBKM STORE

> **YOUR WORLD. YOUR GAME. YOUR EXPERIENCE.**

A production-ready, multi-category gaming marketplace inspired by the streamlined browsing experience of FiveVault and built specifically for **ANGELOFBKM STORE**—combining **FiveM Development & Resources**, **Minecraft Mods & Services**, **Zero-Password Roblox Co-Op Services**, **Digital Products**, **Discord Store**, and **Custom Gaming Development**.

---

## Key Features

- **ANGELOFBKM STUDIO Crimson-Obsidian Dark UI**: Deep `#060609` obsidian canvas, `#0E0C12` secondary panels, `#141118` glass cards, `#E11D48` / `#FF1E42` crimson neon & metallic chrome highlights, 3D tilt hover showcase cards, Lucide icons, and Framer Motion scroll reveals.
- **Complete Marketplace Pages**:
  - `/` — Homepage (Hero banner, featured categories, trending products, latest releases, popular services, Discord community banner, customer reviews).
  - `/store` — Unified catalog with sidebar filters, instant search, and sorting.
  - `/fivem` — Scripts, Maps/MLO, Vehicles, EUP/Clothing, Launchers, Anticheat, Server Files, Frameworks, Dev Tools (`ESX`, `QBCore`, `QBOX`, `OX`, `Standalone`).
  - `/minecraft` — Mods, Modpacks, Plugins, Resource Packs, Shaders, Maps, Server Setup, Custom Dev (`Forge`, `Fabric`, `NeoForge`, `Paper`, `Spigot`).
  - `/roblox` — Leveling, Quest Completion, Grinding, Game Progression, Custom Services (strictly live private-server co-op — **never requests or stores Roblox passwords or cookies**).
  - `/discord-store` — Discord-exclusive drops, promo offers, free community tools, and Discord Ticket checkout instructions.
  - `/services` — FiveM, Minecraft, Roblox, and custom engineering services with interactive quote intake.
  - `/product/[slug]` — Interactive gallery, features, compatibility, requirements, installation steps, customer reviews, related products, and Website + Discord Ticket purchase actions.
  - `/community` & `/support` — Discord hub, announcements, searchable FAQ, and ticket submission.
  - `/cart`, `/checkout`, `/orders/[orderNumber]` — Cart drawer & page, promo code validation, Manual Bank Transfer / Discord Ticket / Payment Gateway checkout, and Order Confirmation tracker.
  - `/dashboard` — User Profile, Orders, Verified Downloads, Wishlist, Discord OAuth2 Connection, Tickets, and Account Settings.
  - `/admin` — Server-side RBAC-protected Admin Console (Overview, Products, Categories, Orders & Payment Verification, Transactions, Users, Reviews, Discounts, Support Tickets, Discord Settings, and Site Config).
- **Backend, Database & Security**:
  - Next.js 15 App Router + TypeScript + Tailwind CSS v4 + Prisma ORM + PostgreSQL.
  - Auth.js v5 (`next-auth`) with Email/Password (`bcryptjs`) + Discord OAuth2.
  - Strictly server-verified pricing, discount validation, payment confirmation (never fakes paid status), RBAC admin checks, Zod input validation, sliding-window rate limiting, and S3-compatible presigned downloads/uploads.
- **Discord Architecture**:
  - Server-side Discord Webhook embeds (new orders, verified payments, deliveries, support tickets) & Discord REST API Customer Role assignment.
  - Dedicated standalone persistent Gateway Bot starter in [`discord-bot/`](./discord-bot/) meant for external persistent hosting (Railway / Fly.io / VPS) rather than Vercel serverless functions.

---

## Tech Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lucide React
- **Backend**: Next.js Route Handlers, Zod, Auth.js v5 (`next-auth`), bcryptjs
- **Database**: PostgreSQL + Prisma ORM
- **File Storage**: S3-compatible (`@aws-sdk/client-s3` + presigned URLs — AWS S3, Cloudflare R2, MinIO)
- **Deployment**: GitHub + Vercel

---

## Local Development Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and fill in your PostgreSQL connection string and optional integrations:
```bash
cp .env.example .env
```

Generate `AUTH_SECRET`:
```bash
openssl rand -base64 32
```

### 3. Push schema & seed PostgreSQL
```bash
npx prisma db push
npm run db:seed
```
> To create an initial `ADMIN` account during seeding, set `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD` (10+ characters) in `.env` before running `npm run db:seed`.

### 4. Start the development server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

> **Note on Preview Mode**: If `DATABASE_URL` is not configured yet, the public marketplace safely renders the curated read-only catalog without crashing, while Auth, Checkout persistence, Downloads, and Admin writes require a live PostgreSQL database.

---

## Deploying to Vercel

1. Connect the `angelofbkm-store` GitHub repository in the [Vercel Dashboard](https://vercel.com/).
2. Attach a managed PostgreSQL database (Neon, Supabase, or Vercel Postgres) and configure the environment variables from `.env.example`.
3. Run `npx prisma db push && npm run db:seed` against your production `DATABASE_URL`.
4. Deploy from `main` — Vercel automatically runs `prisma generate && next build` on every push.

---

## Standalone Persistent Discord Bot (`/discord-bot`)

Because persistent Discord Gateway WebSockets cannot stay open inside Vercel serverless functions, deploy `discord-bot/` on a persistent Node.js host (Railway, Fly.io, Render, or VPS):

```bash
cd discord-bot
npm install
DISCORD_BOT_TOKEN=... DISCORD_GUILD_ID=... DISCORD_BOT_API_SECRET=... STORE_API_BASE_URL=https://angelofbkm-store.vercel.app npm start
```

---

## Environment Variables Reference

See [`.env.example`](./.env.example) for the complete list of server-side and public environment variables. Never commit `.env` files or place secrets into `NEXT_PUBLIC_` variables.
