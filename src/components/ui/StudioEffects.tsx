"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { ArrowUp, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface StudioTiltCardProps {
  children: React.ReactNode;
  className?: string;
  glowIntensity?: "subtle" | "strong";
}

/**
 * Interactive 3D perspective card with cursor-tracking crimson studio spotlight sheen.
 */
export function StudioTiltCard({
  children,
  className,
  glowIntensity = "strong",
}: StudioTiltCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState(
    "perspective(1000px) rotateX(0deg) rotateY(0deg)"
  );
  const [spot, setSpot] = useState({ x: 50, y: 50, active: false });

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotY = (px - 0.5) * 9;
    const rotX = (0.5 - py) * 7;
    setTransform(
      `perspective(1000px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale3d(1.015, 1.015, 1.015)`
    );
    setSpot({ x: px * 100, y: py * 100, active: true });
  }

  function handleMouseLeave() {
    setTransform(
      "perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)"
    );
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
  direction?: "up" | "down" | "left" | "right";
  once?: boolean;
}

/**
 * Bidirectional GPU-accelerated scroll reveal — smoothly glides in when scrolling down AND back up.
 */
export function RevealIn({
  children,
  className,
  delay = 0,
  y = 28,
  direction = "up",
  once = false,
}: RevealInProps) {
  const initialOffset =
    direction === "up"
      ? { y, x: 0 }
      : direction === "down"
        ? { y: -y, x: 0 }
        : direction === "left"
          ? { x: 32, y: 0 }
          : { x: -32, y: 0 };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.975, ...initialOffset }}
      whileInView={{ opacity: 1, scale: 1, x: 0, y: 0 }}
      viewport={{ once, amount: 0.08, margin: "0px 0px -36px 0px" }}
      transition={{
        duration: 0.55,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={cn("will-change-transform", className)}
    >
      {children}
    </motion.div>
  );
}

interface ScrollParallaxProps {
  children: React.ReactNode;
  className?: string;
  offset?: number;
}

/**
 * Continuous scroll-linked vertical parallax (responds fluidly to every scroll up & down).
 */
export function ScrollParallax({
  children,
  className,
  offset = 34,
}: ScrollParallaxProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    mass: 0.4,
  });
  const y = useTransform(smoothProgress, [0, 1], [offset, -offset]);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <motion.div style={{ y }} className="will-change-transform">
        {children}
      </motion.div>
    </div>
  );
}

interface ScrollScaleCardProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Continuous scroll-linked depth & scale showcase for hero frames, VIP banners, and featured panels.
 */
export function ScrollScaleCard({
  children,
  className,
}: ScrollScaleCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const smooth = useSpring(scrollYProgress, {
    stiffness: 130,
    damping: 28,
    mass: 0.35,
  });
  const scale = useTransform(smooth, [0, 0.45, 1], [0.955, 1.01, 0.975]);
  const y = useTransform(smooth, [0, 0.5, 1], [26, 0, -22]);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <motion.div
        style={{ scale, y }}
        className="will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Top neon crimson laser scroll-progress bar pinned at the very top of the viewport.
 */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="pointer-events-none fixed left-0 right-0 top-0 z-50 h-[2.5px] origin-left bg-gradient-to-r from-[#BE123C] via-[#FF1E42] to-[#FDA4AF] shadow-[0_0_14px_rgba(255,30,66,0.9)]"
    />
  );
}

/**
 * Floating obsidian glass Back-To-Top button with live circular crimson progress ring.
 */
export function ScrollToTopButton() {
  const { scrollY, scrollYProgress } = useScroll();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  useMotionValueEvent(scrollY, "change", (latest) => {
    setVisible(latest > 300);
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    setProgress(latest);
  });

  useEffect(() => {
    setVisible(window.scrollY > 300);
  }, []);

  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.min(1, Math.max(0, progress)));

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          initial={{ opacity: 0, scale: 0.75, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.75, y: 20 }}
          whileHover={{ scale: 1.08, y: -2 }}
          whileTap={{ scale: 0.94 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Lên đầu trang"
          title="Lên đầu trang"
          className="group fixed bottom-6 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#0E0C12]/90 text-white shadow-[0_10px_30px_rgba(225,29,72,0.35)] backdrop-blur-md"
        >
          <svg
            className="absolute inset-0 h-12 w-12 -rotate-90"
            viewBox="0 0 44 44"
          >
            <circle
              cx="22"
              cy="22"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="2.2"
            />
            <circle
              cx="22"
              cy="22"
              r={radius}
              fill="none"
              stroke="url(#crimsonRingGrad)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
            <defs>
              <linearGradient
                id="crimsonRingGrad"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#E11D48" />
                <stop offset="55%" stopColor="#FF1E42" />
                <stop offset="100%" stopColor="#FDA4AF" />
              </linearGradient>
            </defs>
          </svg>
          <ArrowUp className="relative h-4 w-4 text-[#FDA4AF] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:text-white" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}

/**
 * Sleek infinite kinetic ticker ribbon below the Hero section.
 */
export function StudioTickerMarquee({ items }: { items: string[] }) {
  const repeated = [...items, ...items, ...items];
  return (
    <div className="relative overflow-hidden border-y border-white/[0.06] bg-[#09070D]/90 py-3">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-20 bg-gradient-to-r from-[#060609] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-20 bg-gradient-to-l from-[#060609] to-transparent" />
      <div className="studio-marquee-track flex w-max items-center gap-8 whitespace-nowrap">
        {repeated.map((label, idx) => (
          <span
            key={`${label}-${idx}`}
            className="inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.22em] text-[#B8B4C4]"
          >
            <Sparkles className="h-3 w-3 text-[#FF1E42]" />
            <span>{label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * Floating ambient crimson-smoke aurora orbs matching AngelOfBKM STUDIO branding.
 */
export function CrimsonAmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div className="crimson-orb-float absolute -left-24 -top-24 h-80 w-80 rounded-full bg-[#E11D48]/22 blur-[110px]" />
      <div className="crimson-orb-float-delayed absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-[#DC2626]/18 blur-[120px]" />
    </div>
  );
}

const STAR_SEEDS = [
  { left: "6%", top: "14%", size: 2, delay: "0s", dur: "6s", crimson: false },
  { left: "14%", top: "68%", size: 2.5, delay: "1.2s", dur: "8s", crimson: true },
  { left: "22%", top: "32%", size: 1.5, delay: "2.4s", dur: "7s", crimson: false },
  { left: "31%", top: "82%", size: 2, delay: "0.8s", dur: "9s", crimson: false },
  { left: "41%", top: "19%", size: 2.5, delay: "3.1s", dur: "7.5s", crimson: true },
  { left: "53%", top: "54%", size: 1.5, delay: "1.8s", dur: "6.5s", crimson: false },
  { left: "64%", top: "24%", size: 2, delay: "0.4s", dur: "8.5s", crimson: false },
  { left: "73%", top: "76%", size: 2.5, delay: "2.1s", dur: "7s", crimson: true },
  { left: "82%", top: "38%", size: 1.5, delay: "1.5s", dur: "9s", crimson: false },
  { left: "91%", top: "16%", size: 2, delay: "2.9s", dur: "6.8s", crimson: true },
  { left: "94%", top: "64%", size: 2, delay: "0.9s", dur: "8.2s", crimson: false },
  { left: "18%", top: "48%", size: 1.5, delay: "3.5s", dur: "7.2s", crimson: false },
  { left: "47%", top: "88%", size: 2, delay: "2.6s", dur: "8.8s", crimson: true },
  { left: "67%", top: "11%", size: 1.5, delay: "1.1s", dur: "6.4s", crimson: false },
  { left: "86%", top: "89%", size: 2.5, delay: "0.3s", dur: "9.2s", crimson: false },
  { left: "36%", top: "42%", size: 1.5, delay: "2.0s", dur: "7.8s", crimson: true },
];

/**
 * Lightweight ambient obsidian starfield + subtle crimson ember particles across the viewport.
 */
export function StudioStarfield() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {STAR_SEEDS.map((s, idx) => (
        <span
          key={idx}
          style={{
            left: s.left,
            top: s.top,
            width: `${s.size}px`,
            height: `${s.size}px`,
            animationDelay: s.delay,
            animationDuration: s.dur,
          }}
          className={cn(
            "studio-star-twinkle absolute rounded-full",
            s.crimson
              ? "bg-[#FF1E42] shadow-[0_0_8px_rgba(255,30,66,0.9)]"
              : "bg-white/75 shadow-[0_0_6px_rgba(255,255,255,0.6)]"
          )}
        />
      ))}
    </div>
  );
}
