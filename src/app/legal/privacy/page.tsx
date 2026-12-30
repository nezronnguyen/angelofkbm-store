import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How ANGELOFKBM STORE handles user accounts, Discord OAuth2 profiles, and order records.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-white/[0.08] bg-[#11131B] p-8 sm:p-10">
        <h1 className="font-display text-3xl font-bold text-white">
          Privacy Policy
        </h1>
        <p className="mt-2 text-xs text-[#9295A5]">
          Effective Date: December 2026 • ANGELOFKBM STORE
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#B4B7C7]">
          <section>
            <h2 className="font-display text-lg font-bold text-white">
              1. Information We Collect
            </h2>
            <p className="mt-2">
              We collect only the account, order, and support information needed
              to fulfill purchases and verify entitlements: email address,
              display name, optional Discord OAuth2 profile ID/username/avatar,
              order history, and support ticket messages.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-white">
              2. Security &amp; Credentials
            </h2>
            <p className="mt-2">
              Passwords are salted and hashed using bcrypt before storage. We
              never store raw credit card numbers, and we strictly prohibit
              collecting or storing third-party gaming credentials such as
              Roblox passwords or authentication cookies.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-white">
              3. Discord Integration
            </h2>
            <p className="mt-2">
              When you link Discord via OAuth2, we request only{" "}
              <code>identify</code> and <code>email</code> scopes to display
              your username/avatar and synchronize verified Customer Roles in
              our community server.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
