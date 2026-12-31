"use client";

import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface StudioTiltCardProps {
  children: React.ReactNode;
  className?: string;
  glowIntensity?: "subtle" | "strong";
}

/**
 * Interactive 3D perspective card with cursor-tracking crimson studio spotlight sheen.
 * GPU-accelerated and lightweight for Hero artwork, VIP Ticket pass, and featured highlights.
 */
export function StudioTiltCard({
  children,
  className,
  glowIntensity = "strong",
}: StudioTiltCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState("perspective(1000px) rotateX(0deg) rotateY(0deg)");
  const [spot, setSpot] = useState({ x: 50, y: 50, active: false });

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotY = (px - 0.5) * 9;
    const rotX = (0.5 - py) * 7;
    setTransform(`perspective(1000px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale3d(1.015, 1.015, 1.015)`);
    setSpot({ x: px * 100, y: py * 100, active: true });
  }

  function handleMouseLeave() {
    setTransform("perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)");
    setSpot((s) => ({ ...s, active: false }));
  }

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform,
        transition: spot.active
          ? "transform 110ms cubic-bezier(0.22, 1, 0.36, 1)"
          : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      className={cn(
        "relative overflow-hidden rounded-2xl border border-[#E11D48]/35 bg-[#141118] shadow-[0_22px_60px_-20px_rgba(225,29,72,0.45)]",
        className
      )}
    >
      {/* Dynamic Cursor-Following Crimson Light Sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-300"
        style={{
          opacity: spot.active ? 1 : 0,
          background:
            glowIntensity === "strong"
              ? `radial-gradient(360px circle at ${spot.x}% ${spot.y}%, rgba(255, 30, 66, 0.24), transparent 60%)`
              : `radial-gradient(280px circle at ${spot.x}% ${spot.y}%, rgba(255, 30, 66, 0.14), transparent 60%)`,
        }}
      />
      {children}
    </div>
  );
}

interface RevealInProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

/**
 * Smooth scroll-triggered entrance animation for homepage sections and feature blocks.
 */
export function RevealIn({
  children,
  className,
  delay = 0,
  y = 20,
}: RevealInProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Floating ambient crimson-smoke aurora orbs matching AngelOfBKM STUDIO branding.
 */
export function CrimsonAmbientBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="crimson-orb-float absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[#E11D48]/22 blur-[110px]" />
      <div className="crimson-orb-float-delayed absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-[#DC2626]/18 blur-[120px]" />
    </div>
  );
}
