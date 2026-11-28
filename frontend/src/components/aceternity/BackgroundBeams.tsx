"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";

const BEAM_PATHS = [
  "M-380 -189C-380 -189 -312 216 152 343C616 470 684 875 684 875",
  "M-320 -220C-320 -220 -252 185 212 312C676 439 744 844 744 844",
  "M-260 -250C-260 -250 -192 155 272 282C736 409 804 814 804 814",
  "M-200 -280C-200 -280 -132 125 332 252C796 379 864 784 864 784",
  "M-140 -310C-140 -310 -72 95 392 222C856 349 924 754 924 754",
];

export function BackgroundBeams({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden",
        className,
      )}
    >
      <svg
        className="h-full w-full"
        viewBox="0 0 696 316"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <radialGradient id="beam-glow" cx="50%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#09090B" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="696" height="316" fill="url(#beam-glow)" />
        {BEAM_PATHS.map((d, idx) => (
          <motion.path
            key={idx}
            d={d}
            stroke={idx % 2 === 0 ? "#2563EB" : "#60A5FA"}
            strokeOpacity={0.28 + idx * 0.06}
            strokeWidth={1.1}
            initial={{ pathLength: 0.25, pathOffset: 0 }}
            animate={{ pathOffset: [0, 1] }}
            transition={{
              duration: 7 + idx * 1.4,
              repeat: Infinity,
              ease: "linear",
            }}
          />
        ))}
      </svg>
    </div>
  );
}
