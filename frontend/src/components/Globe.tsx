'use client';

import { useEffect, useRef } from 'react';
import { Globe2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface HubPoint {
  name: string;
  lat: number;
  lon: number;
}

const HUBS: HubPoint[] = [
  { name: 'San Francisco', lat: 37.77, lon: -122.42 },
  { name: 'New York', lat: 40.71, lon: -74.01 },
  { name: 'London', lat: 51.51, lon: -0.13 },
  { name: 'Berlin', lat: 52.52, lon: 13.4 },
  { name: 'Bengaluru', lat: 12.97, lon: 77.59 },
  { name: 'Tokyo', lat: 35.68, lon: 139.77 },
  { name: 'Sydney', lat: -33.87, lon: 151.21 },
];

const ARCS: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 0],
  [2, 4],
  [4, 6],
];

function toRadians(deg: number) {
  return (deg * Math.PI) / 180;
}

function latLonToVec(lat: number, lon: number) {
  const phi = toRadians(90 - lat);
  const theta = toRadians(lon + 180);
  return {
    x: -Math.sin(phi) * Math.cos(theta),
    y: Math.cos(phi),
    z: Math.sin(phi) * Math.sin(theta),
  };
}

export interface GlobeProps {
  className?: string;
}

export function Globe({ className }: GlobeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const dots: { x: number; y: number; z: number }[] = [];
    const totalDots = 460;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < totalDots; i++) {
      const y = 1 - (i / (totalDots - 1)) * 2;
      const radiusAtY = Math.sqrt(1 - y * y);
      const theta = goldenAngle * i;
      dots.push({
        x: Math.cos(theta) * radiusAtY,
        y,
        z: Math.sin(theta) * radiusAtY,
      });
    }

    let angle = 0.4;
    let raf = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
    };

    const project = (vx: number, vy: number, vz: number, rot: number, cx: number, cy: number, r: number) => {
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);
      const rx = vx * cosR - vz * sinR;
      const rz = vx * sinR + vz * cosR;
      const tilt = 0.28;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      const ry = vy * cosT - rz * sinT;
      const fz = vy * sinT + rz * cosT;
      return {
        x: cx + rx * r,
        y: cy - ry * r,
        z: fz,
      };
    };

    const render = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(w, h) * 0.4;

      ctx.clearRect(0, 0, w, h);

      // Subtle globe halo
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(244, 244, 245, 0.75)';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(228, 228, 231, 0.9)';
      ctx.stroke();

      // Dotted sphere
      for (const d of dots) {
        const p = project(d.x, d.y, d.z, angle, cx, cy, r);
        if (p.z < -0.15) continue;
        const alpha = 0.16 + Math.max(0, p.z) * 0.45;
        ctx.fillStyle = `rgba(24, 24, 27, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.z > 0.3 ? 1.8 : 1.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Animated arcs
      const t = now * 0.001;
      ARCS.forEach(([fromIdx, toIdx], arcIdx) => {
        const a = latLonToVec(HUBS[fromIdx].lat, HUBS[fromIdx].lon);
        const b = latLonToVec(HUBS[toIdx].lat, HUBS[toIdx].lon);
        const pa = project(a.x, a.y, a.z, angle, cx, cy, r);
        const pb = project(b.x, b.y, b.z, angle, cx, cy, r);
        if (pa.z < -0.1 && pb.z < -0.1) return;

        const midX = (pa.x + pb.x) / 2;
        const midY = (pa.y + pb.y) / 2;
        const dx = midX - cx;
        const dy = midY - cy;
        const dist = Math.hypot(dx, dy) || 1;
        const ctrlX = midX + (dx / dist) * (r * 0.34);
        const ctrlY = midY + (dy / dist) * (r * 0.34) - r * 0.12;

        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.quadraticCurveTo(ctrlX, ctrlY, pb.x, pb.y);
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.32)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        const prog = ((t * 0.45 + arcIdx * 0.19) % 1 + 1) % 1;
        const inv = 1 - prog;
        const px = inv * inv * pa.x + 2 * inv * prog * ctrlX + prog * prog * pb.x;
        const py = inv * inv * pa.y + 2 * inv * prog * ctrlY + prog * prog * pb.y;
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = '#2563EB';
        ctx.fill();
      });

      // Hub markers
      for (const hub of HUBS) {
        const v = latLonToVec(hub.lat, hub.lon);
        const p = project(v.x, v.y, v.z, angle, cx, cy, r);
        if (p.z < 0) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = '#2563EB';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      if (!reduceMotion) {
        angle += 0.0035;
        raf = requestAnimationFrame(render);
      }
    };

    resize();
    raf = requestAnimationFrame(render);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      className={cn(
        'rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 md:p-10 shadow-sm overflow-hidden',
        className
      )}
    >
      <div className="grid items-center gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
            <Globe2 className="h-3.5 w-3.5" />
            Global Codebase Network
          </span>
          <h3 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            Distributed teams. Unified architectural context.
          </h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            RepoNexus syncs snapshots, call graphs, and security advisories across engineering hubs with zero-trust workspace isolation.
          </p>
          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="rounded-xl border border-border bg-zinc-50 p-3">
              <p className="font-mono text-lg font-bold text-foreground">7</p>
              <p className="text-[11px] text-muted-foreground">Edge Regions</p>
            </div>
            <div className="rounded-xl border border-border bg-zinc-50 p-3">
              <p className="font-mono text-lg font-bold text-primary">&lt;40ms</p>
              <p className="text-[11px] text-muted-foreground">Graph Sync</p>
            </div>
            <div className="rounded-xl border border-border bg-zinc-50 p-3">
              <p className="font-mono text-lg font-bold text-foreground">100%</p>
              <p className="text-[11px] text-muted-foreground">Cited RAG</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="relative h-[300px] sm:h-[340px] w-full">
            <canvas ref={canvasRef} className="h-full w-full block" aria-label="3D dotted globe with animated network arcs" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default Globe;
