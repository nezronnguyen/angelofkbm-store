import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Discord from "next-auth/providers/discord";
import { PrismaAdapter } from "@auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { isDiscordOAuthConfigured } from "@/lib/discord/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
      role: "USER" | "MODERATOR" | "ADMIN";
      discordId?: string | null;
      discordUsername?: string | null;
      discordAvatar?: string | null;
    };
  }
}

const providers: NextAuthConfig["providers"] = [
  Credentials({
    name: "Email & Password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials) {
      if (!isDatabaseConfigured()) return null;

      const email =
        typeof credentials?.email === "string"
          ? credentials.email.trim().toLowerCase()
          : "";
      const password =
        typeof credentials?.password === "string" ? credentials.password : "";

      if (!email || !password) return null;

      try {
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || !user.passwordHash || user.suspended) return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        };
      } catch (err) {
        console.error("[Auth] Credentials authorize failed:", err);
        return null;
      }
    },
  }),
];

if (isDiscordOAuthConfigured()) {
  providers.push(
    Discord({
      clientId: process.env.DISCORD_CLIENT_ID!,
      clientSecret: process.env.DISCORD_CLIENT_SECRET!,
      // Discord now sends RFC 9207 `iss=https://discord.com` on OAuth2 callbacks;
      // without setting `issuer`, Auth.js v5 beta defaults to "https://authjs.dev" and rejects the callback.
      issuer: "https://discord.com",
      allowDangerousEmailAccountLinking: true,
      authorization: { params: { scope: "identify email" } },
      profile(profile) {
        let imageUrl: string;
        if (!profile.avatar) {
          const defaultAvatarNumber =
            profile.discriminator === "0"
              ? Number(BigInt(profile.id) >> BigInt(22)) % 6
              : parseInt(profile.discriminator || "0", 10) % 5;
          imageUrl = `https://cdn.discordapp.com/embed/avatars/${defaultAvatarNumber}.png`;
        } else {
          const format = profile.avatar.startsWith("a_") ? "gif" : "png";
          imageUrl = `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.${format}`;
        }

        const verifiedEmail =
          profile.email && profile.verified !== false
            ? profile.email.trim().toLowerCase()
            : null;

        return {
          id: profile.id,
          name: profile.global_name ?? profile.username,
          email: verifiedEmail || `${profile.id}@discord.angelofbkm.local`,
          image: imageUrl,
        };
      },
    })
  );
}

const config: NextAuthConfig = {
  adapter: isDatabaseConfigured() ? PrismaAdapter(prisma) : undefined,
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 14, // 14 days
  },
  trustHost: true,
  secret:
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    (process.env.NODE_ENV !== "production"
      ? "angelofbkm-dev-only-secret-change-in-production"
      : undefined),
  pages: {
    signIn: "/auth/signin",
    error: "/auth/signin",
  },
  providers,
  callbacks: {
    async signIn({ user, account }) {
      if (!isDatabaseConfigured()) {
        console.warn("[Auth signIn] Denied: database not configured");
        return "/auth/signin?error=DatabaseUnavailable";
      }

      try {
        // Check suspension by discordId or email
        const conditions: Array<{ email?: string; discordId?: string }> = [];
        if (user.email) {
          conditions.push({ email: user.email.trim().toLowerCase() });
        }
        if (account?.provider === "discord" && account.providerAccountId) {
          conditions.push({ discordId: account.providerAccountId });
        }

        if (conditions.length > 0) {
          const existing = await prisma.user.findFirst({
            where: { OR: conditions },
            select: { id: true, suspended: true, email: true, role: true },
          });
          if (existing?.suspended) {
            console.warn("[Auth signIn] Denied: account suspended", {
              userId: existing.id,
              provider: account?.provider,
            });
            return "/auth/signin?error=AccountSuspended";
          }
        }
      } catch (err) {
        console.error("[Auth signIn] Non-fatal DB check error:", err);
      }

      return true;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        token.sub = user.id;
      }
      if (token.sub && isDatabaseConfigured()) {
        try {
          const dbUser = await prisma.user.findUnique({
            where: { id: token.sub },
            select: {
              role: true,
              suspended: true,
              discordId: true,
              discordUsername: true,
              discordAvatar: true,
              name: true,
              image: true,
            },
          });
          if (dbUser) {
            token.role = dbUser.role;
            token.suspended = dbUser.suspended;
            token.discordId = dbUser.discordId;
            token.discordUsername = dbUser.discordUsername;
            token.discordAvatar = dbUser.discordAvatar;
            token.name = dbUser.name;
            token.picture = dbUser.image || dbUser.discordAvatar;
          }
        } catch {
          // Keep existing token values on transient error
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token.suspended) {
        return { ...session, user: undefined as unknown as typeof session.user };
      }
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.role =
          (token.role as "USER" | "MODERATOR" | "ADMIN") || "USER";
        session.user.discordId = (token.discordId as string | null) ?? null;
        session.user.discordUsername =
          (token.discordUsername as string | null) ?? null;
        session.user.discordAvatar =
          (token.discordAvatar as string | null) ?? null;
      }
      return session;
    },
  },
  events: {
    // Runs AFTER PrismaAdapter persists the user, guaranteeing first-time Discord OAuth sync never races
    async signIn({ user, account, profile }) {
      if (!isDatabaseConfigured() || account?.provider !== "discord" || !user.id) {
        return;
      }
      const discordProfile = profile as {
        id?: string;
        username?: string;
        global_name?: string;
        avatar?: string;
      } | null;

      const discordId = discordProfile?.id || account.providerAccountId;
      const discordUsername =
        discordProfile?.username || discordProfile?.global_name || user.name;
      const discordAvatar =
        discordProfile?.avatar && discordId
          ? `https://cdn.discordapp.com/avatars/${discordId}/${discordProfile.avatar}.${
              discordProfile.avatar.startsWith("a_") ? "gif" : "png"
            }`
          : user.image;

      // Auto-sync ADMIN role if the Discord member holds an Admin role in our Discord Guild
      let shouldPromoteAdmin = false;
      const botToken = process.env.DISCORD_BOT_TOKEN?.trim();
      const guildId = process.env.DISCORD_GUILD_ID?.trim();
      const adminRoleIds = new Set(
        (
          process.env.DISCORD_ADMIN_ROLE_IDS ||
          "1584906430740303969,1584906432011305146"
        )
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      );
      if (botToken && guildId && discordId && adminRoleIds.size > 0) {
        try {
          const memberRes = await fetch(
            `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(discordId)}`,
            {
              headers: { Authorization: `Bot ${botToken}` },
              signal: AbortSignal.timeout(3500),
            }
          );
          if (memberRes.ok) {
            const member = (await memberRes.json()) as { roles?: string[] };
            if (member.roles?.some((rid) => adminRoleIds.has(rid))) {
              shouldPromoteAdmin = true;
            }
          }
        } catch {
          // Non-fatal role sync check
        }
      }

      try {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            discordId,
            discordUsername,
            discordAvatar,
            image: user.image || discordAvatar,
            ...(shouldPromoteAdmin ? { role: "ADMIN" } : {}),
          },
        });
      } catch {
        // Non-fatal sync fallback
      }
    },
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth(config);

/**
 * Server-side authenticated user lookup. Always checks live DB role/suspension state.
 */
export async function getAuthenticatedUser() {
  if (!isDatabaseConfigured()) return null;

  try {
    const session = await auth();
    if (!session?.user?.id) return null;

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
        suspended: true,
        discordId: true,
        discordUsername: true,
        discordAvatar: true,
        createdAt: true,
      },
    });

    if (!user || user.suspended) return null;
    return user;
  } catch (err) {
    console.error("[Auth] Failed to query authenticated user:", err);
    return null;
  }
}

/**
 * Strict server-side Admin RBAC guard. Never trusts client headers or cookies alone.
 */
export async function requireAdminUser() {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false as const, status: 401, user: null };
  if (user.role !== "ADMIN") {
    return { ok: false as const, status: 403, user };
  }
  return { ok: true as const, status: 200, user };
}
