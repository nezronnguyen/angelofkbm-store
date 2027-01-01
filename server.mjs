/**
 * ANGELOFBKM STUDIO — Unified 24/7 Production Server
 *
 * Runs BOTH services together in ONE single persistent Node.js host (Render / Railway / Koyeb / VPS):
 *   1. Next.js 15 Production Website (Storefront, Admin, Discord OAuth, Cinema Modal)
 *   2. Full AngelOfBKM Management Discord Bot (50 Slash Commands, .qr, !top, .done,
 *      Tickets, Anti-Raid, Anti-Spam, 18 Logging Channels, SePay Webhook)
 *
 * Public HTTP Port (process.env.PORT, default 3000):
 *   - /webhooks/sepay, /webhooks/sepay-ipn, /pay/*, /bot-health -> proxied to internal Bot Express (127.0.0.1:3080)
 *   - /api/system-health                                        -> unified Web + Bot health JSON (for Render & UptimeRobot)
 *   - Everything else                                           -> Next.js App Router
 */

import http from "node:http";
import path from "node:path";
import fs from "node:fs";
import { spawn } from "node:child_process";
import next from "next";

const ROOT_DIR = import.meta.dirname;
const BOT_DIR = path.join(ROOT_DIR, "discord-bot");
const BOT_ENTRY = path.join(BOT_DIR, "dist", "index.js");
const BOT_DB_PREP = path.join(BOT_DIR, "scripts", "prepare-db.mjs");

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOSTNAME || "0.0.0.0";
const BOT_INTERNAL_PORT = Number(process.env.BOT_INTERNAL_PORT || 3080);
const BOT_ENABLED = process.env.BOT_ENABLED !== "false";

const startedAt = Date.now();
let botProcess = null;
let botStatus = BOT_ENABLED ? "starting" : "disabled";
let botRestarts = 0;
let shuttingDown = false;
let restartTimer = null;

function resolveBotDbUrl() {
  const raw = (process.env.BOT_DATABASE_URL || process.env.DATABASE_URL || "").trim();
  if (!raw || !/^postgres(?:ql)?:\/\//i.test(raw)) return raw;
  try {
    const u = new URL(raw);
    if (!u.searchParams.has("schema")) u.searchParams.set("schema", "bot");
    return u.toString();
  } catch {
    return raw.includes("?") ? `${raw}&schema=bot` : `${raw}?schema=bot`;
  }
}

function buildBotEnv() {
  const publicUrl = (
    process.env.PUBLIC_BASE_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    `http://127.0.0.1:${PORT}`
  )
    .trim()
    .replace(/\/$/, "");

  const botDbUrl = resolveBotDbUrl();

  return {
    ...process.env,
    NODE_ENV: process.env.NODE_ENV || "production",
    TZ: process.env.TZ || "Asia/Ho_Chi_Minh",
    DISCORD_TOKEN: process.env.DISCORD_TOKEN || process.env.DISCORD_BOT_TOKEN || "",
    BOT_DATABASE_URL: botDbUrl,
    DATABASE_URL: botDbUrl || process.env.DATABASE_URL || "",
    WEBHOOK_ENABLED: "true",
    WEBHOOK_HOST: "127.0.0.1",
    WEBHOOK_PORT: String(BOT_INTERNAL_PORT),
    PUBLIC_BASE_URL: publicUrl,
    STORE_WEBSITE_URL:
      process.env.STORE_WEBSITE_URL ||
      process.env.NEXT_PUBLIC_SITE_URL ||
      publicUrl,
  };
}

function runBotDbPrepare(botEnv) {
  return new Promise((resolve) => {
    if (!fs.existsSync(BOT_DB_PREP)) return resolve(false);
    console.log("[Unified] Syncing Discord Bot PostgreSQL schema (schema=bot)...");
    const prep = spawn(process.execPath, [BOT_DB_PREP], {
      cwd: BOT_DIR,
      env: botEnv,
      stdio: "inherit",
    });
    prep.on("exit", (code) => {
      if (code === 0) {
        resolve(true);
      } else {
        console.warn(`[Unified] Bot DB prepare exited with code ${code}; continuing startup...`);
        resolve(false);
      }
    });
    prep.on("error", (err) => {
      console.warn("[Unified] Bot DB prepare error:", err.message);
      resolve(false);
    });
  });
}

function startDiscordBotProcess() {
  if (!BOT_ENABLED || shuttingDown) return;

  const botEnv = buildBotEnv();
  if (!botEnv.DISCORD_TOKEN) {
    botStatus = "missing_token";
    console.warn(
      "[Unified] DISCORD_TOKEN / DISCORD_BOT_TOKEN is missing — Website will run, Discord Bot skipped."
    );
    return;
  }

  if (!fs.existsSync(BOT_ENTRY)) {
    botStatus = "not_built";
    console.warn(
      `[Unified] Discord Bot build not found at ${BOT_ENTRY}. Run "npm run bot:build" first.`
    );
    return;
  }

  botStatus = "running";
  console.log(`[Unified] Launching AngelOfBKM Discord Bot (internal webhook :${BOT_INTERNAL_PORT})...`);

  const child = spawn(process.execPath, [BOT_ENTRY], {
    cwd: BOT_DIR,
    env: botEnv,
    stdio: "inherit",
  });
  botProcess = child;

  child.on("exit", (code, signal) => {
    botProcess = null;
    if (shuttingDown) {
      botStatus = "stopped";
      return;
    }
    botRestarts += 1;
    botStatus = "restarting";
    const delayMs = Math.min(30_000, 3_000 * Math.pow(2, Math.min(botRestarts - 1, 4)));
    console.error(
      `[Unified] Discord Bot exited (code=${code}, signal=${signal}). Restarting in ${delayMs / 1000}s...`
    );
    restartTimer = setTimeout(() => {
      restartTimer = null;
      startDiscordBotProcess();
    }, delayMs);
  });

  child.on("error", (err) => {
    console.error("[Unified] Failed to spawn Discord Bot process:", err);
  });
}

function isBotProxyPath(pathname) {
  return (
    pathname === "/webhooks/sepay" ||
    pathname === "/webhooks/sepay-ipn" ||
    pathname === "/bot-health" ||
    pathname.startsWith("/pay/") ||
    pathname.startsWith("/api/bot-bridge/")
  );
}

function proxyToBot(req, res, pathname, search) {
  let targetPath = pathname;
  if (pathname === "/bot-health") {
    targetPath = "/health";
  } else if (pathname.startsWith("/api/bot-bridge/")) {
    targetPath = `/api/${pathname.slice("/api/bot-bridge/".length)}`;
  }

  const proxyReq = http.request(
    {
      hostname: "127.0.0.1",
      port: BOT_INTERNAL_PORT,
      path: `${targetPath}${search}`,
      method: req.method,
      headers: {
        ...req.headers,
        host: `127.0.0.1:${BOT_INTERNAL_PORT}`,
      },
      timeout: 15_000,
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res, { end: true });
    }
  );

  proxyReq.on("error", (err) => {
    if (!res.headersSent) {
      res.writeHead(503, { "Content-Type": "application/json; charset=utf-8" });
      res.end(
        JSON.stringify({
          error: "Discord Bot webhook service is starting up.",
          botStatus,
          detail: err.message,
        })
      );
    }
  });

  req.pipe(proxyReq, { end: true });
}

async function main() {
  console.log("[Unified] Preparing Next.js 15 Website + AngelOfBKM Discord Bot...");

  const app = next({
    dev: false,
    dir: ROOT_DIR,
    hostname: HOST,
    port: PORT,
  });
  const handle = app.getRequestHandler();

  await app.prepare();

  const server = http.createServer((req, res) => {
    const parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = parsedUrl.pathname;

    // Unified Health Check Endpoint (Render healthCheckPath + UptimeRobot 24/7 ping)
    if (pathname === "/api/system-health") {
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(
        JSON.stringify({
          status: "ok",
          service: "ANGELOFBKM STUDIO Unified Web + Discord Bot",
          website: "online",
          discordBot: botStatus,
          botRestarts,
          uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
          timestamp: new Date().toISOString(),
        })
      );
      return;
    }

    // Proxy SePay Webhooks, SePay Checkout Redirects & Bot Health to internal Bot Express server
    if (isBotProxyPath(pathname)) {
      proxyToBot(req, res, pathname, parsedUrl.search);
      return;
    }

    // Everything else -> Next.js Website
    handle(req, res).catch((err) => {
      console.error("[Unified] Next.js request error:", err);
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "text/plain" });
        res.end("Internal Server Error");
      }
    });
  });

  server.listen(PORT, HOST, () => {
    console.log(
      `[Unified] ✅ ANGELOFBKM STUDIO Website + Discord Bot LIVE on http://${HOST}:${PORT}`
    );

    // Sync Bot PostgreSQL schema (schema=bot) and launch Discord Bot immediately after port opens
    if (BOT_ENABLED) {
      botStatus = "syncing_db";
      const botEnv = buildBotEnv();
      runBotDbPrepare(botEnv).finally(() => {
        startDiscordBotProcess();
      });
    }
  });

  // Optional internal self-ping when KEEP_ALIVE_URL is set
  const keepAliveUrl = (process.env.KEEP_ALIVE_URL || "").trim();
  let keepAliveTimer = null;
  if (keepAliveUrl) {
    keepAliveTimer = setInterval(() => {
      fetch(keepAliveUrl, { signal: AbortSignal.timeout(8000) }).catch(() => {});
    }, 10 * 60 * 1000);
  }

  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Unified] Received ${signal}. Shutting down Website & Discord Bot gracefully...`);
    if (restartTimer) clearTimeout(restartTimer);
    if (keepAliveTimer) clearInterval(keepAliveTimer);

    server.close(() => {
      console.log("[Unified] HTTP server closed.");
    });

    if (botProcess && !botProcess.killed) {
      botProcess.kill("SIGTERM");
      setTimeout(() => {
        if (botProcess && !botProcess.killed) botProcess.kill("SIGKILL");
        process.exit(0);
      }, 4500);
    } else {
      process.exit(0);
    }
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((err) => {
  console.error("[Unified] Fatal startup error:", err);
  process.exit(1);
});
