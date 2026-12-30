import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Digital Delivery & Refund Policy",
  description: "Digital fulfillment, download entitlements, and refund guidelines at ANGELOFKBM STORE.",
};

export default function RefundsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-white/[0.08] bg-[#11131B] p-8 sm:p-10">
        <h1 className="font-display text-3xl font-bold text-white">
          Digital Delivery &amp; Refund Policy
        </h1>
        <p className="mt-2 text-xs text-[#9295A5]">
          Effective Date: December 2026 • ANGELOFKBM STORE
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#B4B7C7]">
          <section>
            <h2 className="font-display text-lg font-bold text-white">
              1. Digital Asset Fulfillment
            </h2>
            <p className="mt-2">
              Once payment confirmation is verified, digital downloads unlock in
              your User Dashboard under Downloads with short-lived signed links.
            </p>
          </section>

          <section>
            <h2 className="font-display text-lg font-bold text-white">
              2. Refunds &amp; Technical Resolution
            </h2>
            <p className="mt-2">
              Because digital source packages and scripts cannot be revoked once
              downloaded, refunds are evaluated on a case-by-case basis if a
              product has a reproducible defect our team cannot resolve within
              72 hours of opening a support ticket, or if a live co-op service
              has not yet started.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
